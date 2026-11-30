import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { GenerateContentResponse } from '@google/genai';
import {
  DEFAULT_FIREBASE_PROJECT_ID,
  MAX_CONCURRENT_GEMINI_STREAMS,
  MAX_CONCURRENT_STREAMS_PER_CALLER,
  ROLE_CONFIGS,
  authorizeChatRequest,
  buildChatGenerationConfig,
  createAiClient,
  mapGeminiError,
  validateChatRequestBody,
} from './src/server/chatCore.ts';
import type { ValidatedChatInput, VerifiedChatUser } from './src/server/chatCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getNormalizedClientIp(req: Request): string {
  return ipKeyGenerator(req.ip ?? 'unknown');
}

function validateChatPayload(req: Request, res: Response, next: NextFunction): void {
  const result = validateChatRequestBody(req.body);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.locals.chatInput = result.data;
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

  const authResult = await authorizeChatRequest({
    roleId: chatInput.roleId,
    authorizationHeader: req.headers.authorization,
    firebaseProjectId: process.env.FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_PROJECT_ID,
  });

  if (!authResult.ok) {
    if (authResult.logReason) {
      console.warn(`[auth] Rejected Firebase ID token (${authResult.logReason})`);
    }
    res.status(authResult.status).json({ error: authResult.error });
    return;
  }

  if (authResult.verifiedUser) {
    res.locals.verifiedUser = authResult.verifiedUser;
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

      const ai = createAiClient(process.env.GEMINI_API_KEY, roleConfig.timeoutMs);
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

        if (clientDisconnected || streamAbortController.signal.aborted || res.destroyed) {
          return;
        }

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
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
