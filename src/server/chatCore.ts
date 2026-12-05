import { createRemoteJWKSet, jwtVerify } from 'jose';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, GenerateContentConfig, HttpRetryOptions } from '@google/genai';
import { CERTIFICATES, PRODUCTS, STORE_CONFIG } from '../products.js';

export const DEFAULT_FIREBASE_PROJECT_ID = 'sino-peptites';

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  ),
  {
    cacheMaxAge: 60 * 60 * 1000,
    cooldownDuration: 30 * 1000,
  }
);

export const MAX_JSON_BODY_BYTES = 64 * 1024;
export const MAX_MESSAGE_CHARS = 2000;
export const MAX_HISTORY_INPUT_ENTRIES = 40;
export const MAX_HISTORY_TURNS = 12;
export const MAX_HISTORY_TURN_CHARS = 2000;
export const MAX_CONCURRENT_GEMINI_STREAMS = 12;
export const MAX_CONCURRENT_STREAMS_PER_CALLER = 2;
export const FAST_STREAM_TIMEOUT_MS = 45_000;
export const VERIFIED_STREAM_TIMEOUT_MS = 90_000;

export type AssistantRoleId = 'research' | 'fast' | 'coa';

interface IncomingTurn {
  role: 'user' | 'model';
  text: string;
}

export interface VerifiedChatUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export interface ValidatedChatInput {
  rawMessage: string;
  roleId: AssistantRoleId;
  history: Content[];
}

export interface RoleConfig {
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
Shipping: $${STORE_CONFIG.shippingFee.toFixed(2)} flat rate, complimentary insured delivery over $${STORE_CONFIG.freeShippingThreshold.toFixed(0)} (24–48h tracked dispatch).
Payment Methods: Bitcoin (BTC) and Direct Bank Transfer settlement are supported at checkout (using the storefront's published Bitcoin address or admin-configured bank transfer instructions). Card payments are not accepted.
Contact Email: ${STORE_CONFIG.contact.email}
Support Hours: ${STORE_CONFIG.contact.hours}
Location: ${STORE_CONFIG.contact.address}`;

export const ROLE_CONFIGS: Record<AssistantRoleId, RoleConfig> = {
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
Provide crisp, direct answers on product availability, variant pricing, shipping rates, complimentary delivery thresholds, and Bitcoin (BTC) checkout.
Rules:
- Ground answers strictly in the storefront catalog and policies below.
- State clearly when asked about payment options that Bitcoin (BTC) and Direct Bank Transfer (per the checkout instructions) are supported at checkout, and card payments are not offered.
- Never provide medical advice or human dosing instructions; keep replies concise (2–4 clear sentences or short bullets).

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

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidRoleId(value: unknown): value is AssistantRoleId {
  return value === 'research' || value === 'fast' || value === 'coa';
}

export function containsControlNull(value: string): boolean {
  return value.includes('\u0000');
}

export function validateAndSanitizeHistory(rawHistory: unknown): {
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

export function validateChatRequestBody(
  body: unknown
): { ok: true; data: ValidatedChatInput } | { ok: false; status: number; error: string } {
  if (!isPlainObject(body)) {
    return { ok: false, status: 400, error: 'Request body must be a JSON object.' };
  }

  const rawRole = body.roleId;
  if (!isValidRoleId(rawRole)) {
    return { ok: false, status: 400, error: 'Invalid or unsupported assistant role.' };
  }

  const rawMessageValue = body.message;
  if (typeof rawMessageValue !== 'string' || containsControlNull(rawMessageValue)) {
    return { ok: false, status: 400, error: 'Message must be a valid string.' };
  }

  const rawMessage = rawMessageValue.trim();
  if (!rawMessage) {
    return { ok: false, status: 400, error: 'Please enter a message before sending.' };
  }
  if (rawMessage.length > MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      status: 400,
      error: `Message exceeds the ${MAX_MESSAGE_CHARS.toLocaleString()}-character limit.`,
    };
  }

  const historyValidation = validateAndSanitizeHistory(body.history);
  if (!historyValidation.ok) {
    return {
      ok: false,
      status: 400,
      error: historyValidation.error ?? 'Invalid conversation history.',
    };
  }

  return {
    ok: true,
    data: {
      rawMessage,
      roleId: rawRole,
      history: historyValidation.history,
    },
  };
}

export function extractBearerToken(header: string | null | undefined): string | null | 'malformed' {
  if (header === undefined || header === null) return null;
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

export async function verifyFirebaseIdToken(
  token: string,
  projectId: string = DEFAULT_FIREBASE_PROJECT_ID
): Promise<VerifiedChatUser> {
  const safeProjectId = projectId.trim() || DEFAULT_FIREBASE_PROJECT_ID;
  const issuer = `https://securetoken.google.com/${safeProjectId}`;

  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer,
    audience: safeProjectId,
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

export async function authorizeChatRequest(params: {
  roleId: AssistantRoleId;
  authorizationHeader: string | null | undefined;
  firebaseProjectId?: string;
}): Promise<
  | { ok: true; verifiedUser?: VerifiedChatUser }
  | { ok: false; status: number; error: string; logReason?: string }
> {
  const roleConfig = ROLE_CONFIGS[params.roleId];
  const bearerToken = extractBearerToken(params.authorizationHeader);

  if (bearerToken === 'malformed') {
    return { ok: false, status: 401, error: 'Malformed authorization header.' };
  }

  let verifiedUser: VerifiedChatUser | undefined;
  if (bearerToken) {
    try {
      verifiedUser = await verifyFirebaseIdToken(bearerToken, params.firebaseProjectId);
    } catch (authError) {
      const reason = authError instanceof Error ? authError.name : 'TokenVerificationError';
      return {
        ok: false,
        status: 401,
        error: 'Authentication session is invalid or expired. Please sign in again.',
        logReason: reason,
      };
    }
  }

  if (roleConfig.requiresVerifiedAuth) {
    if (!verifiedUser) {
      return {
        ok: false,
        status: 401,
        error: 'Please sign in with a verified account to access Research or COA assistants.',
      };
    }
    if (!verifiedUser.emailVerified || !verifiedUser.email) {
      return {
        ok: false,
        status: 403,
        error: 'Please verify your email address to access Research or COA assistants.',
      };
    }
  }

  return { ok: true, verifiedUser };
}

export const CHAT_RETRY_OPTIONS: HttpRetryOptions = {
  attempts: 2,
  initialDelay: 0.35,
  maxDelay: 1.0,
  expBase: 2,
  jitter: 0.2,
  httpStatusCodes: [408, 500, 502, 503, 504],
};

export function createAiClient(apiKey: string | undefined, timeoutMs: number): GoogleGenAI | null {
  const trimmedKey = apiKey?.trim();
  if (!trimmedKey) return null;
  return new GoogleGenAI({
    apiKey: trimmedKey,
    httpOptions: {
      timeout: timeoutMs,
      retryOptions: CHAT_RETRY_OPTIONS,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function buildChatGenerationConfig(roleConfig: RoleConfig): GenerateContentConfig {
  return {
    systemInstruction: roleConfig.systemInstruction,
    ...(roleConfig.thinkingLevel
      ? { thinkingConfig: { thinkingLevel: roleConfig.thinkingLevel } }
      : {}),
  };
}

const TIMEOUT_ERROR_CODES = new Set([
  'ETIMEDOUT',
  'ESOCKETTIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_BODY_TIMEOUT',
  'ABORT_ERR',
]);

const NETWORK_ERROR_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNABORTED',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
  'ERR_NETWORK',
  'UND_ERR_SOCKET',
]);

function sanitizeLogText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:key|api_key|token|access_token)=)[^&\s]+/gi, '$1[REDACTED]');
}

function toHttpStatus(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 100 && value < 600) {
    return value;
  }
  return undefined;
}

interface ParsedErrorMetadata {
  status?: number;
  apiStatus?: string;
  reasons: string[];
  codes: Set<string>;
  errorName: string;
  rawMessage: string;
  logDetail: string;
}

function extractGeminiErrorMetadata(error: unknown): ParsedErrorMetadata {
  const errorName = error instanceof Error ? error.name : 'UnknownError';
  const rawMessage = error instanceof Error ? error.message : String(error);
  const codes = new Set<string>();
  const reasons: string[] = [];

  let status: number | undefined;
  let apiStatus: string | undefined;

  let cursor: unknown = error;
  for (let depth = 0; depth < 4 && isPlainObject(cursor); depth += 1) {
    status ??=
      toHttpStatus(cursor.status) ??
      toHttpStatus(cursor.statusCode) ??
      (isPlainObject(cursor.response) ? toHttpStatus(cursor.response.status) : undefined);

    if (typeof cursor.code === 'string' && cursor.code.trim()) {
      codes.add(cursor.code.trim().toUpperCase());
    } else if (status === undefined) {
      status = toHttpStatus(cursor.code);
    }

    if (isPlainObject(cursor.error)) {
      status ??= toHttpStatus(cursor.error.code);
      if (!apiStatus && typeof cursor.error.status === 'string') {
        apiStatus = cursor.error.status.trim().toUpperCase();
      }
    }

    cursor = cursor.cause;
  }

  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart >= 0) {
    const candidate = rawMessage.slice(jsonStart);
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (isPlainObject(parsed)) {
        const inner = isPlainObject(parsed.error) ? parsed.error : parsed;
        status ??= toHttpStatus(inner.code) ?? toHttpStatus(inner.statusCode);
        if (!apiStatus && typeof inner.status === 'string') {
          apiStatus = inner.status.trim().toUpperCase();
        }
        if (Array.isArray(inner.details)) {
          for (const detail of inner.details) {
            if (isPlainObject(detail) && typeof detail.reason === 'string') {
              reasons.push(detail.reason.trim().toUpperCase());
            }
          }
        }
      }
    } catch {
      // Ignore non-JSON trailing text in upstream messages
    }
  }

  if (status === undefined) {
    const statusMatch = rawMessage.match(/\bgot status:\s*(\d{3})\b/i);
    if (statusMatch) {
      status = toHttpStatus(Number(statusMatch[1]));
    }
  }

  const sanitizedRaw = sanitizeLogText(rawMessage).slice(0, 300);
  const statusTag = status !== undefined ? ` status=${status}` : '';
  const codeTag = codes.size > 0 ? ` code=${Array.from(codes).join(',')}` : '';
  const logDetail = `${errorName}${statusTag}${codeTag}: ${sanitizedRaw}`;

  return {
    status,
    apiStatus,
    reasons,
    codes,
    errorName,
    rawMessage,
    logDetail,
  };
}

export function mapGeminiError(
  error: unknown,
  timedOut: boolean
): { status: number; message: string; logDetail: string } {
  const meta = extractGeminiErrorMetadata(error);
  const upperMsg = meta.rawMessage.toUpperCase();

  const isTimeoutCode = Array.from(meta.codes).some((c) => TIMEOUT_ERROR_CODES.has(c));
  const isNetworkCode = Array.from(meta.codes).some((c) => NETWORK_ERROR_CODES.has(c));

  const isAuthOrKeyIssue =
    meta.status === 401 ||
    meta.status === 403 ||
    meta.apiStatus === 'PERMISSION_DENIED' ||
    meta.apiStatus === 'UNAUTHENTICATED' ||
    meta.reasons.includes('API_KEY_INVALID') ||
    meta.reasons.includes('API_KEY_NOT_FOUND') ||
    upperMsg.includes('API_KEY_INVALID') ||
    upperMsg.includes('API KEY NOT VALID');

  if (isAuthOrKeyIssue) {
    return {
      status: 503,
      message: 'The research assistant is temporarily unavailable. Please try again later.',
      logDetail: meta.logDetail,
    };
  }

  const isTimeout =
    timedOut ||
    meta.errorName === 'AbortError' ||
    meta.errorName === 'TimeoutError' ||
    meta.status === 408 ||
    meta.status === 504 ||
    meta.apiStatus === 'DEADLINE_EXCEEDED' ||
    isTimeoutCode ||
    upperMsg.includes('TIMEOUT') ||
    upperMsg.includes('TIMED OUT');

  if (isTimeout) {
    return {
      status: 504,
      message: 'The assistant timed out while generating a response. Please try a shorter prompt.',
      logDetail: meta.logDetail,
    };
  }

  if (meta.status === 404 || meta.apiStatus === 'NOT_FOUND') {
    return {
      status: 503,
      message: 'The selected assistant model is temporarily unavailable.',
      logDetail: meta.logDetail,
    };
  }

  if (
    meta.status === 400 ||
    meta.apiStatus === 'INVALID_ARGUMENT' ||
    meta.apiStatus === 'FAILED_PRECONDITION'
  ) {
    return {
      status: 400,
      message:
        'The assistant could not process this request. Please simplify your message or start a new conversation.',
      logDetail: meta.logDetail,
    };
  }

  if (meta.status === 429 || meta.apiStatus === 'RESOURCE_EXHAUSTED') {
    return {
      status: 429,
      message: 'Assistant capacity is temporarily full. Please wait a moment and try again.',
      logDetail: meta.logDetail,
    };
  }

  if (meta.status === 503 || meta.apiStatus === 'UNAVAILABLE') {
    return {
      status: 503,
      message: 'The AI assistant service is temporarily overloaded. Please try again in a moment.',
      logDetail: meta.logDetail,
    };
  }

  if (
    meta.status === 500 ||
    meta.status === 502 ||
    meta.apiStatus === 'INTERNAL' ||
    meta.apiStatus === 'BAD_GATEWAY'
  ) {
    return {
      status: 502,
      message: 'The AI assistant upstream service encountered a temporary error. Please try again shortly.',
      logDetail: meta.logDetail,
    };
  }

  const isNetworkFailure =
    isNetworkCode ||
    upperMsg.includes('FETCH FAILED') ||
    upperMsg.includes('NETWORK ERROR') ||
    upperMsg.includes('NETWORKERROR') ||
    upperMsg.includes('SOCKET HANG UP') ||
    upperMsg.includes('CONNECTION RESET') ||
    upperMsg.includes('INCOMPLETE JSON SEGMENT');

  if (isNetworkFailure) {
    return {
      status: 503,
      message:
        'Unable to reach the AI assistant right now due to a temporary network issue. Please try again shortly.',
      logDetail: meta.logDetail,
    };
  }

  return {
    status: 500,
    message: 'Unable to generate a response right now. Please try again shortly.',
    logDetail: meta.logDetail,
  };
}
