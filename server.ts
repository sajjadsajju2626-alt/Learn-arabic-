import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  GEMINI_BUSY_RETRY_DELAY_MS,
  GEMINI_CANDIDATE_MODELS,
  GEMINI_FALLBACK_MODEL,
  VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML,
  buildGeminiConversationContents,
  buildTariqSystemInstruction,
  countArabicWordsServer,
  isGeminiModelNotFoundError,
  isGeminiRetryableOrBusyError,
  parseValidatedVideoCallBody,
  resolveServerGeminiApiKey,
  sanitizeGeminiVideoCallPayload,
} from './src/utils/videoCallPrompt';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Lightweight in-memory per-IP rate limiter (60 requests / 60s)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    if (rateBuckets.size > 500) {
      for (const [key, entry] of rateBuckets.entries()) {
        if (now >= entry.resetAt) rateBuckets.delete(key);
      }
    }
    return false;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    return true;
  }
  bucket.count += 1;
  return false;
}

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveServerGeminiApiKey(process.env);
  if (!apiKey) {
    return null;
  }
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function handleVideoCallReply(req: Request, res: Response): Promise<void> {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isRateLimited(clientIp)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }

  const body = parseValidatedVideoCallBody(req.body);
  if (!body) {
    res.status(400).json({ error: 'Invalid video call request payload.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(200).json({ available: false, error: 'NO_SERVER_KEY' });
    return;
  }

  const isFinalTurn = body.turnIndex + 1 >= body.totalTurns;
  const spokenWords = Math.max(1, countArabicWordsServer(body.userSpokenText));
  const expectedTurnXp = Math.min(16, Math.max(2, spokenWords * 2));

  const systemInstruction = buildTariqSystemInstruction(body, expectedTurnXp);
  const contents = buildGeminiConversationContents(body);

  const generateOnce = async (model: string) =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.75,
        ...(model === GEMINI_FALLBACK_MODEL ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replyArabic: {
              type: Type.STRING,
              description:
                'Natural Arabic response from Tariq with FULL Harakat diacritics on every word. Directly answers the user without repeating prior questions or parroting.',
            },
            replyTransliteration: {
              type: Type.STRING,
              description: 'Natural Malayalam script phonetic transliteration of replyArabic.',
            },
            replyMalayalam: {
              type: Type.STRING,
              description: 'Natural Malayalam translation of replyArabic.',
            },
            nextHints: {
              type: Type.ARRAY,
              description:
                'Up to 3 suggested vocalized Arabic replies tailored to the new follow-up question.',
              items: {
                type: Type.OBJECT,
                properties: {
                  ar: { type: Type.STRING, description: 'Vocalized Arabic reply with Harakat.' },
                  tr: { type: Type.STRING, description: 'Malayalam script transliteration.' },
                  ml: { type: Type.STRING, description: 'Malayalam meaning.' },
                },
                required: ['ar', 'tr', 'ml'],
              },
            },
            xpEarned: {
              type: Type.INTEGER,
              description: 'XP earned for this turn based on Arabic words spoken.',
            },
          },
          required: ['replyArabic', 'replyTransliteration', 'replyMalayalam', 'nextHints', 'xpEarned'],
        },
      },
    });

  const modelsToTry = GEMINI_CANDIDATE_MODELS;
  let lastError: unknown = null;
  let sawOnlyTransientBusy = false;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx += 1) {
    const activeModel = modelsToTry[mIdx];
    const maxAttempts = mIdx === 0 ? 2 : 1;
    let shouldFallbackModel = false;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await generateOnce(activeModel);
        const rawText = (response.text ?? '').trim();
        const payload = sanitizeGeminiVideoCallPayload(rawText, expectedTurnXp, isFinalTurn);
        if (!payload) {
          if (mIdx + 1 < modelsToTry.length) {
            shouldFallbackModel = true;
            break;
          }
          res.status(200).json({
            available: false,
            error: 'Gemini returned an unreadable response. Please try speaking again.',
          });
          return;
        }

        res.json({
          available: true,
          model: activeModel,
          ...payload,
        });
        return;
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const msg = err instanceof Error ? err.message : '';
        if (isGeminiModelNotFoundError(status, msg)) {
          if (mIdx + 1 < modelsToTry.length) {
            shouldFallbackModel = true;
          }
          break;
        }
        if (status === undefined || isGeminiRetryableOrBusyError(status, msg)) {
          sawOnlyTransientBusy = true;
          if (attempt + 1 < maxAttempts) {
            await sleep(GEMINI_BUSY_RETRY_DELAY_MS);
            continue;
          }
          if (mIdx + 1 < modelsToTry.length) {
            shouldFallbackModel = true;
          }
          break;
        }
        break;
      }
    }

    if (!shouldFallbackModel) {
      break;
    }
  }

  const status = (lastError as { status?: number })?.status;
  const rawMessage = lastError instanceof Error ? lastError.message : 'Gemini request failed';
  const message =
    sawOnlyTransientBusy
      ? VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML
      : typeof status === 'number' && status > 0 && !rawMessage.includes(`HTTP ${status}`)
        ? `HTTP ${status}: ${rawMessage}`
        : rawMessage;
  console.warn('[video-call-reply] Gemini API error:', rawMessage);
  res.status(200).json({ available: false, error: message });
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/video-call-reply', (req, res) => {
    void handleVideoCallReply(req, res);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
