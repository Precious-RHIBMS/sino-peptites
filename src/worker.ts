import type { GenerateContentResponse } from '@google/genai';
import {
  DEFAULT_FIREBASE_PROJECT_ID,
  MAX_CONCURRENT_GEMINI_STREAMS,
  MAX_CONCURRENT_STREAMS_PER_CALLER,
  MAX_JSON_BODY_BYTES,
  ROLE_CONFIGS,
  authorizeChatRequest,
  buildChatGenerationConfig,
  createAiClient,
  mapGeminiError,
  validateChatRequestBody,
} from './server/chatCore.ts';

export interface CloudflareAssetFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface CloudflareRateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface CloudflareEnv {
  ASSETS?: CloudflareAssetFetcher;
  GEMINI_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  GLOBAL_API_LIMITER?: CloudflareRateLimitBinding;
  ANON_FAST_LIMITER?: CloudflareRateLimitBinding;
  AUTH_CHAT_LIMITER?: CloudflareRateLimitBinding;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const GLOBAL_WINDOW_MS = 15 * 60 * 1000;
const GLOBAL_MAX_REQUESTS = 120;
const ANON_WINDOW_MS = 10 * 60 * 1000;
const ANON_MAX_REQUESTS = 10;
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const AUTH_MAX_REQUESTS = 40;

const globalIpBuckets = new Map<string, RateBucket>();
const chatCallerBuckets = new Map<string, RateBucket>();

let activeGlobalStreams = 0;
const activeCallerStreams = new Map<string, number>();

function checkFixedWindowLimit(
  store: Map<string, RateBucket>,
  key: string,
  windowMs: number,
  maxRequests: number
): boolean {
  const now = Date.now();
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    if (store.size > 5000) {
      for (const [entryKey, entryVal] of store.entries()) {
        if (entryVal.resetAt <= now) {
          store.delete(entryKey);
        }
      }
    }
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;
  return 'unknown';
}

function applySecurityHeaders(headers: Headers, requestUrl: URL): void {
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-DNS-Prefetch-Control', 'off');
  headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  headers.set('Origin-Agent-Cluster', '?1');
  headers.delete('X-Powered-By');
  if (requestUrl.protocol === 'https:') {
    headers.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
}

function jsonResponse(
  data: unknown,
  status: number,
  requestUrl: URL,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  applySecurityHeaders(headers, requestUrl);
  return new Response(JSON.stringify(data), { status, headers });
}

async function readBoundedJsonBody(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; error: string }> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: 'Request payload exceeds the 64 KB limit.' };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel('Payload exceeded 64 KB limit').catch(() => undefined);
          return { ok: false, status: 413, error: 'Request payload exceeds the 64 KB limit.' };
        }
        chunks.push(value);
      }
    }
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const rawText = new TextDecoder().decode(merged);
  if (!rawText.trim()) {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) as unknown };
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON request body.' };
  }
}

async function checkRateLimitWithBinding(
  binding: CloudflareRateLimitBinding | undefined,
  fallbackStore: Map<string, RateBucket>,
  key: string,
  windowMs: number,
  maxRequests: number
): Promise<boolean> {
  if (binding) {
    const result = await binding.limit({ key });
    return result.success;
  }
  return checkFixedWindowLimit(fallbackStore, key, windowMs, maxRequests);
}

function releaseConcurrencySlot(callerKey: string): void {
  activeGlobalStreams = Math.max(0, activeGlobalStreams - 1);
  const remaining = (activeCallerStreams.get(callerKey) ?? 1) - 1;
  if (remaining <= 0) {
    activeCallerStreams.delete(callerKey);
  } else {
    activeCallerStreams.set(callerKey, remaining);
  }
}

async function handleApiChat(
  request: Request,
  requestUrl: URL,
  env: CloudflareEnv,
  clientIp: string
): Promise<Response> {
  const parsedBody = await readBoundedJsonBody(request, MAX_JSON_BODY_BYTES);
  if (!parsedBody.ok) {
    return jsonResponse({ error: parsedBody.error }, parsedBody.status, requestUrl);
  }

  const validation = validateChatRequestBody(parsedBody.data);
  if (!validation.ok) {
    return jsonResponse({ error: validation.error }, validation.status, requestUrl);
  }

  const chatInput = validation.data;
  const roleConfig = ROLE_CONFIGS[chatInput.roleId];

  const authResult = await authorizeChatRequest({
    roleId: chatInput.roleId,
    authorizationHeader: request.headers.get('authorization'),
    firebaseProjectId: env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID,
  });
  if (!authResult.ok) {
    if (authResult.logReason) {
      console.warn(`[auth] Rejected Firebase ID token (${authResult.logReason})`);
    }
    return jsonResponse({ error: authResult.error }, authResult.status, requestUrl);
  }

  const verifiedUser = authResult.verifiedUser;
  if (verifiedUser) {
    const allowedAuth = await checkRateLimitWithBinding(
      env.AUTH_CHAT_LIMITER,
      chatCallerBuckets,
      `uid:${verifiedUser.uid}`,
      AUTH_WINDOW_MS,
      AUTH_MAX_REQUESTS
    );
    if (!allowedAuth) {
      return jsonResponse(
        { error: 'You have reached the temporary assistant rate limit. Please wait a few minutes.' },
        429,
        requestUrl
      );
    }
  } else {
    const allowedAnon = await checkRateLimitWithBinding(
      env.ANON_FAST_LIMITER,
      chatCallerBuckets,
      `anon:${clientIp}`,
      ANON_WINDOW_MS,
      ANON_MAX_REQUESTS
    );
    if (!allowedAnon) {
      return jsonResponse(
        {
          error:
            'Anonymous assistant limit reached. Please wait a few minutes or sign in with a verified account to continue.',
        },
        429,
        requestUrl
      );
    }
  }

  const ai = createAiClient(env.GEMINI_API_KEY, roleConfig.timeoutMs);
  if (!ai) {
    return jsonResponse(
      { error: 'Research assistant is temporarily unavailable.' },
      503,
      requestUrl
    );
  }

  const callerKey = verifiedUser ? `uid:${verifiedUser.uid}` : `ip:${clientIp}`;
  const currentCallerCount = activeCallerStreams.get(callerKey) ?? 0;
  if (
    activeGlobalStreams >= MAX_CONCURRENT_GEMINI_STREAMS ||
    currentCallerCount >= MAX_CONCURRENT_STREAMS_PER_CALLER
  ) {
    return jsonResponse(
      {
        error:
          'Too many simultaneous assistant responses in progress. Please wait a moment and try again.',
      },
      429,
      requestUrl
    );
  }

  activeGlobalStreams += 1;
  activeCallerStreams.set(callerKey, currentCallerCount + 1);

  let slotReleased = false;
  const safeRelease = () => {
    if (slotReleased) return;
    slotReleased = true;
    releaseConcurrencySlot(callerKey);
  };

  const streamAbortController = new AbortController();
  let timedOut = false;
  let clientAborted = false;

  const onRequestAbort = () => {
    clientAborted = true;
    streamAbortController.abort(new Error('Client disconnected'));
  };
  if (request.signal.aborted) {
    onRequestAbort();
  } else {
    request.signal.addEventListener('abort', onRequestAbort, { once: true });
  }

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    streamAbortController.abort(new Error('Upstream assistant timeout'));
  }, roleConfig.timeoutMs);

  try {
    const chatConfig = buildChatGenerationConfig(roleConfig);
    const chat = ai.chats.create({
      model: roleConfig.model,
      config: chatConfig,
      history: chatInput.history,
    });

    const streamResponse = await chat.sendMessageStream({
      message: chatInput.rawMessage,
      config: {
        ...chatConfig,
        abortSignal: streamAbortController.signal,
      },
    });

    if (clientAborted || streamAbortController.signal.aborted) {
      clearTimeout(timeoutHandle);
      request.signal.removeEventListener('abort', onRequestAbort);
      safeRelease();
      return new Response(null, { status: 499 });
    }

    const encoder = new TextEncoder();
    const sseStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of streamResponse) {
            if (clientAborted || streamAbortController.signal.aborted) {
              break;
            }
            const c = chunk as GenerateContentResponse;
            if (c.text) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'chunk', text: c.text })}\n\n`)
              );
            }
          }

          if (!clientAborted && !streamAbortController.signal.aborted) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'done', model: roleConfig.model })}\n\n`)
            );
          }
        } catch (streamError) {
          if (!clientAborted || timedOut) {
            const mapped = mapGeminiError(streamError, timedOut);
            console.error(`[api/chat] Stream error (${roleConfig.id}): ${mapped.logDetail}`);
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'error', error: mapped.message })}\n\n`)
            );
          }
        } finally {
          clearTimeout(timeoutHandle);
          request.signal.removeEventListener('abort', onRequestAbort);
          safeRelease();
          try {
            controller.close();
          } catch {
            // Stream already closed or cancelled
          }
        }
      },
      cancel() {
        clientAborted = true;
        streamAbortController.abort(new Error('Stream cancelled'));
        clearTimeout(timeoutHandle);
        request.signal.removeEventListener('abort', onRequestAbort);
        safeRelease();
      },
    });

    const sseHeaders = new Headers({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    applySecurityHeaders(sseHeaders, requestUrl);

    return new Response(sseStream, {
      status: 200,
      headers: sseHeaders,
    });
  } catch (error) {
    clearTimeout(timeoutHandle);
    request.signal.removeEventListener('abort', onRequestAbort);
    safeRelease();

    if (clientAborted && !timedOut) {
      return new Response(null, { status: 499 });
    }

    const mapped = mapGeminiError(error, timedOut);
    console.error(`[api/chat] Request error (${roleConfig.id}): ${mapped.logDetail}`);
    return jsonResponse({ error: mapped.message }, mapped.status, requestUrl);
  }
}

async function handleApiRequest(
  request: Request,
  requestUrl: URL,
  env: CloudflareEnv
): Promise<Response> {
  const clientIp = getClientIp(request);
  const allowedGlobal = await checkRateLimitWithBinding(
    env.GLOBAL_API_LIMITER,
    globalIpBuckets,
    clientIp,
    GLOBAL_WINDOW_MS,
    GLOBAL_MAX_REQUESTS
  );
  if (!allowedGlobal) {
    return jsonResponse(
      { error: 'Too many requests from this network. Please wait a few minutes and try again.' },
      429,
      requestUrl
    );
  }

  if (requestUrl.pathname === '/api/health' && request.method === 'GET') {
    return jsonResponse({ ok: true }, 200, requestUrl);
  }

  if (requestUrl.pathname === '/api/chat' && request.method === 'POST') {
    return handleApiChat(request, requestUrl, env, clientIp);
  }

  return jsonResponse({ error: 'API endpoint not found.' }, 404, requestUrl);
}

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (requestUrl.pathname === '/api' || requestUrl.pathname.startsWith('/api/')) {
      return handleApiRequest(request, requestUrl, env);
    }

    if (!env.ASSETS) {
      return jsonResponse({ error: 'Static asset binding is unavailable.' }, 500, requestUrl);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    applySecurityHeaders(headers, requestUrl);

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  },
};
