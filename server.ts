import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  GEMINI_CANDIDATE_MODELS,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_TEMPERATURE,
  VIDEO_CALL_QUOTA_FRIENDLY_ERROR_ML,
  buildGeminiConversationContents,
  buildTariqSystemInstruction,
  countArabicWordsServer,
  isGeminiModelNotFoundError,
  isGeminiQuotaExhaustedError,
  isGeminiRetryableOrBusyError,
  parseValidatedVideoCallBody,
  resolveServerGeminiApiKey,
  sanitizeGeminiVideoCallPayload,
} from './src/utils/videoCallPrompt.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Lightweight in-memory per-IP rate limiter (60 requests / 60s)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;

// Per-model cooldown map so 429/404 models are skipped immediately on subsequent turns
const modelCooldownUntil = new Map<string, number>();
const QUOTA_COOLDOWN_MS = 10 * 60_000;
const NOT_FOUND_COOLDOWN_MS = 30 * 60_000;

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
    modelCooldownUntil.clear();
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        retryOptions: { attempts: 1 },
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getOrderedActiveModels(): string[] {
  const now = Date.now();
  const available: string[] = [];
  const cooling: Array<{ model: string; until: number }> = [];

  for (const model of GEMINI_CANDIDATE_MODELS) {
    const until = modelCooldownUntil.get(model) ?? 0;
    if (until <= now) {
      available.push(model);
    } else {
      cooling.push({ model, until });
    }
  }

  if (available.length > 0) {
    return available;
  }

  // If every model is in cooldown, probe the one closest to recovery
  cooling.sort((a, b) => a.until - b.until);
  return cooling.slice(0, 1).map((c) => c.model);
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

  const TOTAL_SERVER_BUDGET_MS = 7400;
  const PRIMARY_MODEL_CAP_MS = 3800;
  const deadline = Date.now() + TOTAL_SERVER_BUDGET_MS;

  const generateOnce = async (model: string, budgetMs: number) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), Math.max(500, budgetMs));
    const isGemini4 = model.startsWith('gemini-4-');
    const isGemini25 = model.startsWith('gemini-2.5-');
    try {
      if (isGemini4) {
        // Gemini 4 models do not accept temperature/topP/topK/thinkingBudget or ThinkingLevel.MINIMAL
        return await ai.models.generateContent({
          model,
          contents,
          config: {
            abortSignal: controller.signal,
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
      }

      if (isGemini25) {
        return await ai.models.generateContent({
          model,
          contents,
          config: {
            abortSignal: controller.signal,
            systemInstruction,
            maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
            temperature: GEMINI_TEMPERATURE,
            thinkingConfig: { thinkingBudget: 0 },
          },
        });
      }

      // Gemini 3.1 Flash Lite and Gemini 3 series
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          abortSignal: controller.signal,
          systemInstruction,
          maxOutputTokens: 240,
          temperature: GEMINI_TEMPERATURE,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const modelsToTry = getOrderedActiveModels();
  let lastError: unknown = null;
  let emptyReplyError = '';
  let sawQuotaExhausted = false;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs < 400) break;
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
        modelCooldownUntil.delete(activeModel);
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
      if (isGeminiQuotaExhaustedError(status, msg)) {
        sawQuotaExhausted = true;
        modelCooldownUntil.set(activeModel, Date.now() + QUOTA_COOLDOWN_MS);
        continue;
      }
      if (isGeminiModelNotFoundError(status, msg)) {
        modelCooldownUntil.set(activeModel, Date.now() + NOT_FOUND_COOLDOWN_MS);
        continue;
      }
      if (isAbort || isGeminiRetryableOrBusyError(status, msg)) {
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
  const isQuotaError = sawQuotaExhausted || isGeminiQuotaExhaustedError(status, rawMessage);
  if (isQuotaError) {
    res.status(429).json({
      available: false,
      errorCode: 'QUOTA_EXHAUSTED',
      error: VIDEO_CALL_QUOTA_FRIENDLY_ERROR_ML,
    });
    return;
  }

  const message =
    typeof status === 'number' && status > 0 && !rawMessage.includes(`HTTP ${status}`)
      ? `HTTP ${status}: ${rawMessage}`
      : rawMessage;
  console.warn('[video-call-reply] Gemini API error:', message);
  res.status(502).json({
    available: false,
    errorCode: 'UPSTREAM_ERROR',
    error: message,
  });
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
    const appHtmlPath = path.resolve(__dirname, 'app.html');
    app.use(async (req, res, next) => {
      if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
        try {
          const template = fs.readFileSync(appHtmlPath, 'utf-8');
          const html = await vite.transformIndexHtml(req.originalUrl, template);
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
          return;
        } catch (err) {
          vite.ssrFixStacktrace(err as Error);
          next(err);
          return;
        }
      }
      next();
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
