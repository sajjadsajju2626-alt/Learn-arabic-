import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  GEMINI_CANDIDATE_MODELS,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_TEMPERATURE,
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
        apiVersion: 'v1beta',
        retryOptions: { attempts: 1 },
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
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

  const TOTAL_SERVER_BUDGET_MS = 3800;
  const PRIMARY_MODEL_CAP_MS = 2000;
  const deadline = Date.now() + TOTAL_SERVER_BUDGET_MS;

  const generateOnce = async (model: string, budgetMs: number) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), Math.max(400, budgetMs));
    const isGemini25 = model === 'gemini-2.5-flash' || model === 'gemini-2.5-flash-lite';
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          abortSignal: controller.signal,
          systemInstruction,
          maxOutputTokens: isGemini25 ? GEMINI_MAX_OUTPUT_TOKENS : 240,
          temperature: GEMINI_TEMPERATURE,
          thinkingConfig: isGemini25
            ? { thinkingBudget: 0 }
            : { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const modelsToTry = GEMINI_CANDIDATE_MODELS;
  let lastError: unknown = null;
  let emptyReplyError = '';

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < 350) break;
    const activeModel = modelsToTry[mIdx];
    const perCallBudgetMs =
      mIdx === 0 && modelsToTry.length > 1
        ? Math.min(PRIMARY_MODEL_CAP_MS, remainingMs)
        : remainingMs;
    try {
      const response = await generateOnce(activeModel, perCallBudgetMs);
      const rawText = (response.text ?? '').trim();
      const payload = sanitizeGeminiVideoCallPayload(rawText, expectedTurnXp, isFinalTurn);
      if (payload && countArabicWordsServer(payload.replyArabic) >= 2) {
        res.json({
          available: true,
          model: activeModel,
          ...payload,
        });
        return;
      }
      emptyReplyError = `Gemini API (${activeModel}) returned an empty or truncated reply.`;
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : '';
      const isAbort = err instanceof Error && (err.name === 'AbortError' || /abort/i.test(msg));
      if (isAbort || isGeminiModelNotFoundError(status, msg) || isGeminiRetryableOrBusyError(status, msg)) {
        continue;
      }
      break;
    }
  }

  const status = (lastError as { status?: number })?.status;
  const rawMessage =
    lastError instanceof Error
      ? lastError.message
      : emptyReplyError || 'Gemini API request failed.';
  const message =
    typeof status === 'number' && status > 0 && !rawMessage.includes(`HTTP ${status}`)
      ? `HTTP ${status}: ${rawMessage}`
      : rawMessage;
  console.warn('[video-call-reply] Gemini API error:', message);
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
