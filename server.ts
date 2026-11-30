import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { Content, GenerateContentResponse } from '@google/genai';
import { CERTIFICATES, PRODUCTS, STORE_CONFIG } from './src/products.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AssistantRoleId = 'research' | 'fast' | 'coa';

interface IncomingTurn {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  roleId?: unknown;
}

interface RoleConfig {
  id: AssistantRoleId;
  label: string;
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  thinkingLevel?: ThinkingLevel;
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

function createAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected or is invalid. Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit or quota reached. Please wait a moment and try again, or check your quota in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'The requested Gemini model is unavailable. Please retry with the default model.',
    };
  }
  return {
    status: 500,
    message: raw || 'Unable to generate a response from Gemini right now.',
  };
}

function sanitizeHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) return [];
  const valid: Content[] = [];
  const recent = rawHistory.slice(-24);
  for (const entry of recent) {
    if (!entry || typeof entry !== 'object') continue;
    const turn = entry as Partial<IncomingTurn>;
    if ((turn.role === 'user' || turn.role === 'model') && typeof turn.text === 'string') {
      const trimmed = turn.text.trim().slice(0, 6000);
      if (trimmed.length > 0) {
        valid.push({
          role: turn.role,
          parts: [{ text: trimmed }],
        });
      }
    }
  }
  return valid;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!rawMessage) {
      res.status(400).json({ error: 'Please enter a message before sending.' });
      return;
    }
    if (rawMessage.length > 4000) {
      res.status(400).json({ error: 'Message exceeds the 4,000-character limit.' });
      return;
    }

    const roleKey: AssistantRoleId =
      body.roleId === 'fast' || body.roleId === 'coa' ? body.roleId : 'research';
    const roleConfig = ROLE_CONFIGS[roleKey];
    const history = sanitizeHistory(body.history);

    const ai = createAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable the assistant.',
      });
      return;
    }

    try {
      const chat = ai.chats.create({
        model: roleConfig.model,
        config: {
          systemInstruction: roleConfig.systemInstruction,
          ...(roleConfig.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: roleConfig.thinkingLevel } }
            : {}),
        },
        history,
      });

      const streamResponse = await chat.sendMessageStream({
        message: rawMessage,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      for await (const chunk of streamResponse) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: c.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ type: 'done', model: roleConfig.model })}\n\n`);
      res.end();
    } catch (error) {
      const mapped = mapGeminiError(error);
      if (!res.headersSent) {
        res.status(mapped.status).json({ error: mapped.message });
      } else {
        res.write(`data: ${JSON.stringify({ type: 'error', error: mapped.message })}\n\n`);
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
