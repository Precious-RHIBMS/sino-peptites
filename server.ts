import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, GenerateContentConfig, GenerateContentResponse } from '@google/genai';
import { CERTIFICATES, PRODUCTS, STORE_CONFIG } from './src/products.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIREBASE_PROJECT_ID = 'sino-peptites';
const FIREBASE_ISSUER = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  ),
  {
    cacheMaxAge: 60 * 60 * 1000,
    cooldownDuration: 30 * 1000,
  }
);

const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_INPUT_ENTRIES = 40;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_TURN_CHARS = 2000;
const MAX_CONCURRENT_GEMINI_STREAMS = 12;
const MAX_CONCURRENT_STREAMS_PER_CALLER = 2;
const FAST_STREAM_TIMEOUT_MS = 45_000;
const VERIFIED_STREAM_TIMEOUT_MS = 90_000;

type AssistantRoleId = 'research' | 'fast' | 'coa';

interface IncomingTurn {
  role: 'user' | 'model';
  text: string;
}

interface VerifiedChatUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

interface ValidatedChatInput {
  rawMessage: string;
  roleId: AssistantRoleId;
  history: Content[];
}

interface RoleConfig {
  id: AssistantRoleId;
  label: string;
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  thinkingLevel?: ThinkingLevel;
  requiresVerifiedAuth: boolean;
  timeoutMs: number;
  systemInstruction: string;
}

const catalogDigest = PRODUCTS.map((p) => {
  const variants = p.variants
    .map((v) => `${v.label}: $${v.price.toFixed(2)} (${v.stock} in stock)`)
    .join('; ');
  return `- ${p.name} [${p.sku}] (${p.categoryName}) | ${p.purityNote} | ${p.shortDescription} | Variants: ${variants}`;
}).join('\n');

const coaDigest = CERTIFICATES.map(
  (c) => `- ${c.title} (${c.batchCode}, ${c.standard}): ${c.result} — ${c.summary}`
).join('\n');

const storeDigest = `Brand: ${STORE_CONFIG.brandName}
Tagline: ${STORE_CONFIG.tagline}
Shipping: $${STORE_CONFIG.shippingFee.toFixed(2)} flat rate, complimentary over $${STORE_CONFIG.freeShippingThreshold.toFixed(2)}
Payment Methods: Credit & Debit Cards (Visa/Mastercard), Direct Bank Transfer (ACH/Wire/SEPA), and Bitcoin (BTC) marked Coming Soon
Support Email: ${STORE_CONFIG.contact.email}
Support Hours: ${STORE_CONFIG.contact.hours}
Location: ${STORE_CONFIG.contact.address}`;

const ROLE_CONFIGS: Record<AssistantRoleId, RoleConfig> = {
  research: {
    id: 'research',
    label: 'Peptide & Formulation Specialist',
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.HIGH,
    requiresVerifiedAuth: true,
    timeoutMs: VERIFIED_STREAM_TIMEOUT_MS,
    systemInstruction: `You are the ${STORE_CONFIG.brandName} Peptide & Formulation Research Specialist.
Help laboratory researchers compare formulations, understand peptide specifications, storage conditions, reconstitution with sterile Bacteriostatic Water, and navigate the catalog.
Rules:
- Ground product facts strictly in the catalog below; never invent unstocked SKUs, lot numbers, or prices.
- All compounds are strictly for laboratory research use only. Never provide medical advice, human/clinical dosing instructions, or therapeutic claims.
- Keep responses clear, well-structured, and practical (around 80–220 words unless a detailed comparison is requested).

Store Information:
${storeDigest}

Catalog:
${catalogDigest}`,
  },
  fast: {
    id: 'fast',
    label: 'Fast Store & Order Concierge',
    model: 'gemini-3.1-flash-lite',
    requiresVerifiedAuth: false,
    timeoutMs: FAST_STREAM_TIMEOUT_MS,
    systemInstruction: `You are the fast ${STORE_CONFIG.brandName} Store & Order Concierge.
Provide crisp, direct answers on product availability, pack pricing, shipping rates, and checkout payment options.
Rules:
- Ground answers strictly in the store and catalog facts below.
- Bitcoin (BTC) is currently Coming Soon and cannot complete orders yet; recommend Card or Direct Bank Transfer for active checkout.
- Keep replies concise (2–4 clear sentences or short bullets).

Store Information:
${storeDigest}

Catalog:
${catalogDigest}`,
  },
  coa: {
    id: 'coa',
    label: 'COA & Analytical Reviewer',
    model: 'gemini-4-hydrogen',
    thinkingLevel: ThinkingLevel.HIGH,
    requiresVerifiedAuth: true,
    timeoutMs: VERIFIED_STREAM_TIMEOUT_MS,
    systemInstruction: `You are the ${STORE_CONFIG.brandName} Certificate of Analysis (COA) & Analytical Quality Reviewer.
Explain analytical testing methodologies (RP-HPLC purity, ESI-TOF LC-MS molecular identity, USP <85> LAL endotoxin screening, Karl Fischer moisture, and ICH Q1A thermal stability) and cold-chain vial handling.
Rules:
- Ground batch panel details in the COA summary and catalog below.
- Do not provide human medical or administration guidance; keep all guidance within laboratory handling and analytical verification scope.
- Keep explanations precise and easy to scan.

Certificates of Analysis Panels:
${coaDigest}

Catalog:
${catalogDigest}`,
  },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidRoleId(value: unknown): value is AssistantRoleId {
  return value === 'research' || value === 'fast' || value === 'coa';
}

function containsControlNull(value: string): boolean {
  return value.includes('\u0000');
}

function validateAndSanitizeHistory(rawHistory: unknown): {
  ok: boolean;
  history: Content[];
  error?: string;
} {
  if (rawHistory === undefined) {
    return { ok: true, history: [] };
  }
  if (!Array.isArray(rawHistory)) {
    return { ok: false, history: [], error: 'Conversation history must be an array.' };
  }
  if (rawHistory.length > MAX_HISTORY_INPUT_ENTRIES) {
    return {
      ok: false,
      history: [],
      error: `Conversation history cannot exceed ${MAX_HISTORY_INPUT_ENTRIES} entries.`,
    };
  }

  const sanitized: Content[] = [];
  for (const entry of rawHistory) {
    if (!isPlainObject(entry)) {
      return { ok: false, history: [], error: 'Invalid conversation history entry.' };
    }
    const turn = entry as Partial<IncomingTurn>;
    if (turn.role !== 'user' && turn.role !== 'model') {
      return { ok: false, history: [], error: 'Invalid conversation history role.' };
    }
    if (typeof turn.text !== 'string' || containsControlNull(turn.text)) {
      return { ok: false, history: [], error: 'Invalid conversation history message.' };
    }
    const trimmed = turn.text.trim();
    if (!trimmed) {
      return { ok: false, history: [], error: 'Conversation history entries cannot be empty.' };
    }
    if (trimmed.length > MAX_HISTORY_TURN_CHARS) {
      return {
        ok: false,
        history: [],
        error: `History messages cannot exceed ${MAX_HISTORY_TURN_CHARS.toLocaleString()} characters.`,
      };
    }
    sanitized.push({
      role: turn.role,
      parts: [{ text: trimmed }],
    });
  }

  return { ok: true, history: sanitized.slice(-MAX_HISTORY_TURNS) };
}

function extractBearerToken(req: Request): string | null | 'malformed' {
  const header = req.headers.authorization;
  if (header === undefined) return null;
  if (typeof header !== 'string') return 'malformed';

  const trimmed = header.trim();
  if (!trimmed) return 'malformed';

  const parts = trimmed.split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return 'malformed';
  }

  const token = parts[1];
  if (!token || token.length > 8192 || token.split('.').length !== 3) {
    return 'malformed';
  }
  return token;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedChatUser> {
  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: FIREBASE_ISSUER,
    audience: FIREBASE_PROJECT_ID,
    algorithms: ['RS256'],
    clockTolerance: 5,
  });

  if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) {
    throw new Error('Invalid Firebase subject claim.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof payload.auth_time !== 'number' || payload.auth_time > nowSeconds + 5) {
    throw new Error('Invalid Firebase auth_time claim.');
  }

  const firebaseClaim = isPlainObject(payload.firebase) ? payload.firebase : null;
  if (firebaseClaim?.sign_in_provider === 'anonymous') {
    throw new Error('Anonymous Firebase providers are not permitted.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' && payload.email.trim() ? payload.email.trim() : null,
    emailVerified: payload.email_verified === true,
  };
}

function createAiClient(timeoutMs: number): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(
  error: unknown,
  timedOut: boolean
): { status: number; message: string; logDetail: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  const logDetail = `${errorName}: ${raw.slice(0, 300)}`;

  if (timedOut || errorName === 'AbortError') {
    return {
      status: 504,
      message: 'The assistant timed out while generating a response. Please try a shorter prompt.',
      logDetail,
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 503,
      message: 'The research assistant is temporarily unavailable.',
      logDetail,
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Assistant capacity is temporarily full. Please wait a moment and try again.',
      logDetail,
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 503,
      message: 'The selected assistant model is temporarily unavailable.',
      logDetail,
    };
  }
  return {
    status: 500,
    message: 'Unable to generate a response right now. Please try again shortly.',
    logDetail,
  };
}

function getNormalizedClientIp(req: Request): string {
  return ipKeyGenerator(req.ip ?? 'unknown');
}

function validateChatPayload(req: Request, res: Response, next: NextFunction): void {
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Request body must be a JSON object.' });
    return;
  }

  const rawRole = req.body.roleId;
  if (!isValidRoleId(rawRole)) {
    res.status(400).json({ error: 'Invalid or unsupported assistant role.' });
    return;
  }

  const rawMessageValue = req.body.message;
  if (typeof rawMessageValue !== 'string' || containsControlNull(rawMessageValue)) {
    res.status(400).json({ error: 'Message must be a valid string.' });
    return;
  }

  const rawMessage = rawMessageValue.trim();
  if (!rawMessage) {
    res.status(400).json({ error: 'Please enter a message before sending.' });
    return;
  }
  if (rawMessage.length > MAX_MESSAGE_CHARS) {
    res.status(400).json({
      error: `Message exceeds the ${MAX_MESSAGE_CHARS.toLocaleString()}-character limit.`,
    });
    return;
  }

  const historyValidation = validateAndSanitizeHistory(req.body.history);
  if (!historyValidation.ok) {
    res.status(400).json({ error: historyValidation.error ?? 'Invalid conversation history.' });
    return;
  }

  const validated: ValidatedChatInput = {
    rawMessage,
    roleId: rawRole,
    history: historyValidation.history,
  };
  res.locals.chatInput = validated;
  next();
}

async function authenticateChatAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const chatInput = res.locals.chatInput as ValidatedChatInput | undefined;
  if (!chatInput) {
    res.status(400).json({ error: 'Invalid chat request payload.' });
    return;
  }

  const roleConfig = ROLE_CONFIGS[chatInput.roleId];
  const bearerToken = extractBearerToken(req);

  if (bearerToken === 'malformed') {
    res.status(401).json({ error: 'Malformed authorization header.' });
    return;
  }

  if (bearerToken) {
    try {
      const verifiedUser = await verifyFirebaseIdToken(bearerToken);
      res.locals.verifiedUser = verifiedUser;
    } catch (authError) {
      const reason = authError instanceof Error ? authError.name : 'TokenVerificationError';
      console.warn(`[auth] Rejected Firebase ID token (${reason})`);
      res.status(401).json({ error: 'Authentication session is invalid or expired. Please sign in again.' });
      return;
    }
  }

  const verifiedUser = res.locals.verifiedUser as VerifiedChatUser | undefined;
  if (roleConfig.requiresVerifiedAuth) {
    if (!verifiedUser) {
      res.status(401).json({
        error: 'Please sign in with a verified account to access Research or COA assistants.',
      });
      return;
    }
    if (!verifiedUser.emailVerified || !verifiedUser.email) {
      res.status(403).json({
        error: 'Please verify your email address to access Research or COA assistants.',
      });
      return;
    }
  }

  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      xPoweredBy: false,
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts:
        process.env.NODE_ENV === 'production'
          ? { maxAge: 15552000, includeSubDomains: true }
          : false,
    })
  );

  app.use(express.json({ limit: '64kb' }));

  const globalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => getNormalizedClientIp(req),
    handler: (_req, res) => {
      res.status(429).json({
        error: 'Too many requests from this network. Please wait a few minutes and try again.',
      });
    },
  });

  const anonymousFastLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (_req, res) => Boolean(res.locals.verifiedUser),
    keyGenerator: (req) => `anon:${getNormalizedClientIp(req)}`,
    handler: (_req, res) => {
      res.status(429).json({
        error:
          'Anonymous assistant limit reached. Please wait a few minutes or sign in with a verified account to continue.',
      });
    },
  });

  const authenticatedChatLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 40,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (_req, res) => !res.locals.verifiedUser,
    keyGenerator: (req, res) => {
      const user = res.locals.verifiedUser as VerifiedChatUser | undefined;
      return user ? `uid:${user.uid}` : `ip:${getNormalizedClientIp(req)}`;
    },
    handler: (_req, res) => {
      res.status(429).json({
        error: 'You have reached the temporary assistant rate limit. Please wait a few minutes.',
      });
    },
  });

  let activeGlobalStreams = 0;
  const activeCallerStreams = new Map<string, number>();

  app.use('/api', globalApiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/chat',
    validateChatPayload,
    authenticateChatAccess,
    anonymousFastLimiter,
    authenticatedChatLimiter,
    async (req: Request, res: Response) => {
      const chatInput = res.locals.chatInput as ValidatedChatInput;
      const verifiedUser = res.locals.verifiedUser as VerifiedChatUser | undefined;
      const roleConfig = ROLE_CONFIGS[chatInput.roleId];

      const ai = createAiClient(roleConfig.timeoutMs);
      if (!ai) {
        res.status(503).json({
          error: 'Research assistant is temporarily unavailable.',
        });
        return;
      }

      const callerKey = verifiedUser
        ? `uid:${verifiedUser.uid}`
        : `ip:${getNormalizedClientIp(req)}`;
      const currentCallerCount = activeCallerStreams.get(callerKey) ?? 0;

      if (
        activeGlobalStreams >= MAX_CONCURRENT_GEMINI_STREAMS ||
        currentCallerCount >= MAX_CONCURRENT_STREAMS_PER_CALLER
      ) {
        res.status(429).json({
          error:
            'Too many simultaneous assistant responses in progress. Please wait a moment and try again.',
        });
        return;
      }

      activeGlobalStreams += 1;
      activeCallerStreams.set(callerKey, currentCallerCount + 1);

      let slotReleased = false;
      const releaseConcurrencySlot = () => {
        if (slotReleased) return;
        slotReleased = true;
        activeGlobalStreams = Math.max(0, activeGlobalStreams - 1);
        const remaining = (activeCallerStreams.get(callerKey) ?? 1) - 1;
        if (remaining <= 0) {
          activeCallerStreams.delete(callerKey);
        } else {
          activeCallerStreams.set(callerKey, remaining);
        }
      };

      const streamAbortController = new AbortController();
      let clientDisconnected = false;
      let timedOut = false;

      const handleResponseClose = () => {
        if (!res.writableFinished) {
          clientDisconnected = true;
          streamAbortController.abort(new Error('Client disconnected'));
        }
      };

      res.on('close', handleResponseClose);

      const timeoutHandle = setTimeout(() => {
        timedOut = true;
        streamAbortController.abort(new Error('Upstream assistant timeout'));
      }, roleConfig.timeoutMs);

      try {
        const chatConfig: GenerateContentConfig = {
          systemInstruction: roleConfig.systemInstruction,
          ...(roleConfig.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: roleConfig.thinkingLevel } }
            : {}),
        };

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

        if (clientDisconnected || streamAbortController.signal.aborted || res.destroyed) {
          return;
        }

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        for await (const chunk of streamResponse) {
          if (
            clientDisconnected ||
            streamAbortController.signal.aborted ||
            res.writableEnded ||
            res.destroyed
          ) {
            break;
          }
          const c = chunk as GenerateContentResponse;
          if (c.text) {
            res.write(`data: ${JSON.stringify({ type: 'chunk', text: c.text })}\n\n`);
          }
        }

        if (!clientDisconnected && !streamAbortController.signal.aborted && !res.writableEnded && !res.destroyed) {
          res.write(`data: ${JSON.stringify({ type: 'done', model: roleConfig.model })}\n\n`);
          res.end();
        }
      } catch (error) {
        if (clientDisconnected && !timedOut) {
          return;
        }
        const mapped = mapGeminiError(error, timedOut);
        console.error(`[api/chat] Stream error (${roleConfig.id}): ${mapped.logDetail}`);

        if (!res.headersSent) {
          res.status(mapped.status).json({ error: mapped.message });
        } else if (!res.writableEnded && !res.destroyed) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: mapped.message })}\n\n`);
          res.end();
        }
      } finally {
        clearTimeout(timeoutHandle);
        res.off('close', handleResponseClose);
        releaseConcurrencySlot();
      }
    }
  );

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  let useViteDevMiddleware = process.env.NODE_ENV !== 'production';

  if (useViteDevMiddleware) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      useViteDevMiddleware = false;
    }
  }

  if (!useViteDevMiddleware) {
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const bodyErr = err as { type?: string; status?: number; name?: string };
    if (bodyErr?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the 64 KB limit.' });
      return;
    }
    if (typeof bodyErr?.status === 'number' && bodyErr.status >= 400 && bodyErr.status < 500) {
      res.status(bodyErr.status).json({ error: 'Invalid request.' });
      return;
    }

    const safeName = bodyErr?.name || 'InternalServerError';
    console.error(`[server] Unhandled middleware error (${safeName})`);
    if (!res.headersSent) {
      res.status(500).json({ error: 'An unexpected server error occurred.' });
    }
  });

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

void startServer();
