import type { VideoCallReplySuggestion, VideoCallScenario } from '../types/learning';
import { countSpokenArabicWords } from './learningEngine';
import {
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_BUSY_RETRY_DELAY_MS,
  GEMINI_CANDIDATE_MODELS,
  GEMINI_MODEL_STORAGE_KEY,
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_VIDEO_CALL_MODEL,
  VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML,
  buildGeminiRestEndpoint,
  buildGeminiRestRequestBody,
  buildGeminiTestPingBody,
  extractGeminiRestError,
  extractGeminiRestText,
  isGeminiModelNotFoundError,
  isGeminiRetryableOrBusyError,
  parseValidatedVideoCallBody,
  sanitizeGeminiVideoCallPayload,
  sanitizeReplyArabic,
} from './videoCallPrompt';

export interface VideoCallChatEntry {
  speaker: 'character' | 'user';
  text: string;
}

export interface DynamicVideoCallResponse {
  replyArabic: string;
  replyTransliteration: string;
  replyMalayalam: string;
  nextHints: VideoCallReplySuggestion[];
  xpEarned: number;
  isFinalTurn: boolean;
  source: 'gemini_direct' | 'gemini_server';
  model?: string;
}

export interface DynamicVideoCallRequest {
  userSpokenText: string;
  scenario: VideoCallScenario;
  turnIndex: number;
  history: VideoCallChatEntry[];
  learnerName?: string;
}

export interface DynamicVideoCallOptions {
  timeoutMs?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  apiKey?: string;
  model?: string;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  location?: { protocol?: string; hostname?: string };
  online?: boolean;
}

export type GeminiKeyTestResult =
  | { ok: true; key: string; model: string }
  | { ok: false; error: string };

export const MISSING_API_KEY_ERROR_ML =
  'AI സംഭാഷണം തുടങ്ങാൻ പ്രൊഫൈൽ ടാബിൽ (Profile) നിങ്ങളുടെ Gemini API Key നൽകി "പരിശോധിച്ച് സേവ് ചെയ്യുക" അമർത്തുക.';

const ALLOWED_MODELS = new Set<string>(GEMINI_CANDIDATE_MODELS);

/**
 * Cleanly combines accumulated speech segments across pauses and recognition restarts
 * without dropping words or duplicating whitespace.
 */
export function mergeSpeechTranscripts(
  committed: string,
  sessionFinal: string,
  sessionInterim: string
): string {
  const parts = [committed, sessionFinal, sessionInterim]
    .map((p) => String(p ?? '').trim())
    .filter(Boolean);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Strips any guillemet quote echoing («...») so Tariq never parrots raw user text.
 */
export function stripQuotedEcho(text: string): string {
  return sanitizeReplyArabic(String(text ?? ''));
}

/**
 * Reads and trims the saved Gemini API key from localStorage (`gemini_api_key`).
 */
export function getSavedGeminiApiKey(
  storage?: Pick<Storage, 'getItem'> | null
): string {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return '';
    return String(store.getItem(GEMINI_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

/**
 * Trims and persists the Gemini API key in localStorage (`gemini_api_key`).
 */
export function saveGeminiApiKey(
  rawKey: string,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null
): string {
  const cleanKey = String(rawKey ?? '').trim();
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return cleanKey;
    if (cleanKey) {
      store.setItem(GEMINI_API_KEY_STORAGE_KEY, cleanKey);
    } else {
      store.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted storage environments
  }
  return cleanKey;
}

/**
 * Reads the persisted working Gemini model from localStorage (`gemini_api_model`),
 * defaulting to `gemini-3.8-flash`.
 */
export function getSavedGeminiModel(
  storage?: Pick<Storage, 'getItem'> | null
): string {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return GEMINI_VIDEO_CALL_MODEL;
    const saved = String(store.getItem(GEMINI_MODEL_STORAGE_KEY) || '').trim();
    return ALLOWED_MODELS.has(saved) ? saved : GEMINI_VIDEO_CALL_MODEL;
  } catch {
    return GEMINI_VIDEO_CALL_MODEL;
  }
}

/**
 * Persists the working Gemini model (`gemini-3.8-flash` or `gemini-2.5-flash`) in localStorage.
 */
export function saveGeminiModel(
  model: string,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null
): string {
  const cleanModel = String(model || '').trim();
  const normalized = ALLOWED_MODELS.has(cleanModel) ? cleanModel : GEMINI_VIDEO_CALL_MODEL;
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return normalized;
    store.setItem(GEMINI_MODEL_STORAGE_KEY, normalized);
  } catch {
    // Ignore restricted storage environments
  }
  return normalized;
}

/**
 * Builds an ordered list of candidate models starting with the preferred model,
 * followed by the full fallback chain (`gemini-3.8-flash` -> `gemini-2.5-flash` -> `gemini-2.0-flash` -> `gemini-flash-latest`).
 */
export function getOrderedGeminiModels(preferredModel?: string): string[] {
  const cleanPreferred = String(preferredModel || '').trim();
  const primary = ALLOWED_MODELS.has(cleanPreferred)
    ? cleanPreferred
    : GEMINI_VIDEO_CALL_MODEL;
  return [primary, ...GEMINI_CANDIDATE_MODELS.filter((m) => m !== primary)];
}

function sleepMs(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithTimeout(
  doFetch: typeof fetch,
  url: string,
  body: unknown,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && typeof setTimeout === 'function' && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const response = await doFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller?.signal,
      body: JSON.stringify(body),
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    return { ok: response.ok, status: response.status, data };
  } finally {
    if (timer !== null && typeof clearTimeout === 'function') {
      clearTimeout(timer);
    }
  }
}

/**
 * Sends a 1-word test ping directly to Gemini REST API (`gemini-3.8-flash` first,
 * auto-retrying once after 1s on 503/429 and falling back through `gemini-2.5-flash`,
 * `gemini-2.0-flash`, and `gemini-flash-latest`), persisting the key and working model on success.
 */
export async function testAndSaveGeminiApiKey(
  rawKey: string,
  fetchImpl?: typeof fetch,
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  timeoutMs: number = GEMINI_REQUEST_TIMEOUT_MS,
  retryDelayMs: number = GEMINI_BUSY_RETRY_DELAY_MS
): Promise<GeminiKeyTestResult> {
  const cleanKey = String(rawKey ?? '').trim();
  if (!cleanKey) {
    return {
      ok: false,
      error: 'ദയവായി ഒരു സാധുവായ Gemini API Key നൽകുക (Please enter a valid Gemini API key).',
    };
  }

  const doFetch = fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) {
    return { ok: false, error: 'Fetch API is not available in this environment.' };
  }

  const modelsToTry: readonly string[] = GEMINI_CANDIDATE_MODELS;
  let lastError = 'Failed to contact Gemini API.';

  for (let idx = 0; idx < modelsToTry.length; idx += 1) {
    const model = modelsToTry[idx];
    const maxAttempts = idx === 0 ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const res = await fetchJsonWithTimeout(
          doFetch,
          buildGeminiRestEndpoint(cleanKey, model),
          buildGeminiTestPingBody(),
          timeoutMs
        );

        if (res.ok) {
          saveGeminiApiKey(cleanKey, storage);
          saveGeminiModel(model, storage);
          return { ok: true, key: cleanKey, model };
        }

        const formattedError = extractGeminiRestError(res.data, res.status, cleanKey);
        lastError = formattedError;

        if (isGeminiModelNotFoundError(res.status, formattedError)) {
          if (idx + 1 < modelsToTry.length) break;
          return { ok: false, error: formattedError };
        }

        if (isGeminiRetryableOrBusyError(res.status, formattedError)) {
          if (attempt + 1 < maxAttempts) {
            await sleepMs(retryDelayMs);
            continue;
          }
          if (idx + 1 < modelsToTry.length) break;
          return { ok: false, error: formattedError };
        }

        return { ok: false, error: formattedError };
      } catch (err) {
        const message =
          err instanceof Error
            ? err.name === 'AbortError'
              ? 'Request timed out (20s) while contacting Gemini API. Please check your internet connection and try again.'
              : err.message
            : 'Failed to contact Gemini API.';
        lastError = message;
        if (idx + 1 < modelsToTry.length) break;
        return { ok: false, error: message };
      }
    }
  }

  return { ok: false, error: lastError };
}

/**
 * Checks whether the runtime host can reach the server-side Gemini endpoint
 * (automatically skips static hosts like GitHub Pages or Android WebView file/capacitor origins).
 */
export function canUseServerGeminiEndpoint(
  loc?: { protocol?: string; hostname?: string },
  online?: boolean
): boolean {
  const isOnline =
    typeof online === 'boolean'
      ? online
      : typeof navigator === 'undefined' || navigator.onLine !== false;
  if (!isOnline) return false;
  const target =
    loc ?? (typeof window !== 'undefined' ? window.location : { protocol: '', hostname: '' });
  const proto = String(target.protocol || '').toLowerCase();
  const host = String(target.hostname || '').toLowerCase();
  if (proto !== 'http:' && proto !== 'https:') return false;
  if (!host || host.endsWith('.github.io')) return false;
  return true;
}

/**
 * Requests a natural, real-time vocalized Arabic reply from Gemini REST API:
 * 1. If a trimmed Gemini API key is saved in `localStorage.getItem('gemini_api_key')` (or passed via options),
 *    calls `gemini-3.8-flash` (or the previously saved working model) directly via `fetch()` with a 20s timeout
 *    per attempt, automatically retrying with `gemini-2.5-flash` on 404/model-not-found and persisting the working model.
 * 2. Otherwise, when hosted with the AI Studio backend, calls `/api/video-call-reply` (server-side `process.env.GEMINI_API_KEY`).
 * 3. Never uses hardcoded template replies — surfaces the exact HTTP status & Google API error if unavailable.
 */
export async function requestDynamicVideoCallReply(
  req: DynamicVideoCallRequest,
  options: DynamicVideoCallOptions = {}
): Promise<DynamicVideoCallResponse> {
  const timeoutMs = options.timeoutMs ?? GEMINI_REQUEST_TIMEOUT_MS;
  const doFetch = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!doFetch) {
    throw new Error('Network fetch is not available in this browser.');
  }

  const fullHistory = (req.history || []).slice(-30);
  const validated = parseValidatedVideoCallBody({
    userSpokenText: req.userSpokenText,
    characterKey: req.scenario.characterKey,
    characterNameEn: req.scenario.characterNameEn,
    characterNameMl: req.scenario.characterNameMl,
    characterNameAr: req.scenario.characterNameAr,
    sceneTitleMl: req.scenario.sceneTitleMl,
    sceneSettingMl: req.scenario.sceneSettingMl,
    learnerName: req.learnerName,
    unitNumber: req.scenario.unitNumber,
    turnIndex: req.turnIndex,
    totalTurns: req.scenario.turns.length,
    history: fullHistory,
    conversationHistory: fullHistory,
  });

  if (!validated) {
    throw new Error('സംസാരിച്ച അറബി വാചകം ശൂന്യമാണ്. ദയവായി വീണ്ടും സംസാരിക്കുക.');
  }

  const isFinalTurn = validated.turnIndex + 1 >= validated.totalTurns;
  const spokenWords = Math.max(1, countSpokenArabicWords(validated.userSpokenText));
  const expectedTurnXp = Math.min(16, Math.max(2, spokenWords * 2));

  const cleanApiKey =
    typeof options.apiKey === 'string'
      ? options.apiKey.trim()
      : getSavedGeminiApiKey(options.storage);

  const retryDelayMs = options.retryDelayMs ?? GEMINI_BUSY_RETRY_DELAY_MS;

  try {
    // 1. Direct REST fetch() to Gemini using saved user key:
    //    Tries primary model first, retries once after 1s on 503/429, and seamlessly falls back
    //    through gemini-2.5-flash -> gemini-2.0-flash -> gemini-flash-latest on 503/429/404.
    if (cleanApiKey) {
      const preferredModel = options.model || getSavedGeminiModel(options.storage);
      const modelsToTry = getOrderedGeminiModels(preferredModel);
      let lastError: Error | null = null;
      let sawOnlyTransientBusy = false;
      let sawPrimaryNotFound = false;

      for (let idx = 0; idx < modelsToTry.length; idx += 1) {
        const model = modelsToTry[idx];
        const restEndpoint = buildGeminiRestEndpoint(cleanApiKey, model);
        const restBody = buildGeminiRestRequestBody(validated, expectedTurnXp, model);
        const maxAttempts = idx === 0 ? 2 : 1;

        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
          let res: { ok: boolean; status: number; data: unknown };
          try {
            res = await fetchJsonWithTimeout(doFetch, restEndpoint, restBody, timeoutMs);
          } catch (fetchErr) {
            lastError =
              fetchErr instanceof Error ? fetchErr : new Error('Failed to reach Gemini API.');
            sawOnlyTransientBusy = true;
            if (attempt + 1 < maxAttempts) {
              await sleepMs(retryDelayMs);
              continue;
            }
            if (idx + 1 < modelsToTry.length) {
              break;
            }
            throw lastError;
          }

          if (!res.ok) {
            const formattedError = extractGeminiRestError(res.data, res.status, cleanApiKey);
            lastError = new Error(formattedError);

            if (isGeminiModelNotFoundError(res.status, formattedError)) {
              if (idx === 0) sawPrimaryNotFound = true;
              if (idx + 1 < modelsToTry.length) {
                break;
              }
              throw lastError;
            }

            if (isGeminiRetryableOrBusyError(res.status, formattedError)) {
              sawOnlyTransientBusy = true;
              if (attempt + 1 < maxAttempts) {
                await sleepMs(retryDelayMs);
                continue;
              }
              if (idx + 1 < modelsToTry.length) {
                break;
              }
              throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
            }

            // Non-retryable client/auth error (400 invalid key, 401, 403) -> surface exact error immediately
            throw lastError;
          }

          const rawText = extractGeminiRestText(res.data);
          const payload = sanitizeGeminiVideoCallPayload(rawText, expectedTurnXp, isFinalTurn);
          if (!payload) {
            lastError = new Error(
              `Gemini (${model}) returned an empty or unreadable Arabic response. Please try again.`
            );
            if (idx + 1 < modelsToTry.length) {
              break;
            }
            throw lastError;
          }

          // Persist working model when primary succeeded or replaced a 404 model (keep primary preference on temporary 503 spikes)
          if (idx === 0 || sawPrimaryNotFound) {
            saveGeminiModel(model, options.storage);
          }
          return {
            ...payload,
            source: 'gemini_direct',
            model,
          };
        }
      }

      if (sawOnlyTransientBusy) {
        throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
      }
      throw lastError ?? new Error('Failed to reach Gemini API.');
    }

    // 2. Server-side Gemini endpoint in AI Studio (uses process.env.GEMINI_API_KEY securely on server)
    if (canUseServerGeminiEndpoint(options.location, options.online)) {
      const res = await fetchJsonWithTimeout(
        doFetch,
        '/api/video-call-reply',
        {
          userSpokenText: validated.userSpokenText,
          characterKey: validated.characterKey,
          characterNameEn: validated.characterNameEn,
          characterNameMl: validated.characterNameMl,
          characterNameAr: validated.characterNameAr,
          sceneTitleMl: validated.sceneTitleMl,
          sceneSettingMl: validated.sceneSettingMl,
          learnerName: validated.learnerName,
          unitNumber: validated.unitNumber,
          turnIndex: validated.turnIndex,
          totalTurns: validated.totalTurns,
          history: validated.history,
          conversationHistory: validated.history,
        },
        timeoutMs
      );

      const data =
        res.data && typeof res.data === 'object' ? (res.data as Record<string, unknown>) : null;

      if (res.ok && data && data.available === true) {
        const cleanArabic = stripQuotedEcho(
          typeof data.replyArabic === 'string' ? data.replyArabic : ''
        );
        if (cleanArabic && /[\u0621-\u064A]/.test(cleanArabic)) {
          const rawHints = Array.isArray(data.nextHints) ? data.nextHints : [];
          const validHints: VideoCallReplySuggestion[] = rawHints
            .filter(
              (h): h is VideoCallReplySuggestion =>
                Boolean(h && typeof h.ar === 'string' && h.ar.trim() && typeof h.ml === 'string')
            )
            .map((h) => ({
              ar: stripQuotedEcho(h.ar),
              tr: typeof h.tr === 'string' ? h.tr.trim() : '',
              ml: h.ml.trim(),
            }))
            .slice(0, 3);

          return {
            replyArabic: cleanArabic,
            replyTransliteration:
              typeof data.replyTransliteration === 'string' ? data.replyTransliteration.trim() : '',
            replyMalayalam:
              typeof data.replyMalayalam === 'string' ? data.replyMalayalam.trim() : '',
            nextHints: isFinalTurn ? [] : validHints,
            xpEarned:
              typeof data.xpEarned === 'number' && data.xpEarned > 0
                ? Math.round(data.xpEarned)
                : expectedTurnXp,
            isFinalTurn,
            source: 'gemini_server',
            model: typeof data.model === 'string' ? data.model : undefined,
          };
        }
      }

      const serverError =
        data && typeof data.error === 'string' && data.error.trim() && data.error !== 'NO_SERVER_KEY'
          ? data.error.trim()
          : '';
      if (serverError) {
        throw new Error(serverError);
      }
    }

    throw new Error(MISSING_API_KEY_ERROR_ML);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(
        'Gemini API മറുപടി വരാൻ സമയമെടുത്തു (Request timed out after 20s). ദയവായി വീണ്ടും ശ്രമിക്കുക.'
      );
    }
    throw err instanceof Error ? err : new Error('Failed to reach Gemini API.');
  }
}
