import type { VideoCallReplySuggestion, VideoCallScenario } from '../types/learning';
import { countSpokenArabicWords } from './learningEngine';
import {
  GEMINI_VIDEO_CALL_TIMEOUT_MS,
  VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML,
  getQuickLocalArabicHints,
  parseValidatedVideoCallBody,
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
  source: 'gemini_server';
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
  fetchImpl?: typeof fetch;
  location?: { protocol?: string; hostname?: string };
  online?: boolean;
}

export const OFFLINE_ERROR_ML =
  'ഇന്റർനെറ്റ് കണക്ഷൻ ലഭ്യമല്ല — ഓൺലൈനിൽ വന്ന ശേഷം വീണ്ടും 🎤 അമർത്തി സംസാരിക്കൂ.';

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
 * Checks whether the runtime host can reach the server-side Gemini endpoint
 * (automatically works on AI Studio Share Link, Cloud Run, localhost, and WebView APKs loading the Share Link).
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
 * Sends the user's live spoken/typed Arabic text and recent conversation history
 * to our server-side `/api/video-call-reply` route (which automatically uses
 * Google AI Studio's injected `process.env.GEMINI_API_KEY` with `gemini-2.5-flash`)
 * under a strict 4-second timeout.
 */
export async function requestDynamicVideoCallReply(
  req: DynamicVideoCallRequest,
  options: DynamicVideoCallOptions = {}
): Promise<DynamicVideoCallResponse> {
  const timeoutMs = options.timeoutMs ?? GEMINI_VIDEO_CALL_TIMEOUT_MS;
  const doFetch = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);

  const fullHistory = (req.history || []).slice(-12);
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

  if (!doFetch) {
    throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
  }

  const isOffline =
    typeof options.online === 'boolean'
      ? !options.online
      : typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    throw new Error(OFFLINE_ERROR_ML);
  }

  if (!canUseServerGeminiEndpoint(options.location, options.online)) {
    throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
  }

  let res: { ok: boolean; status: number; data: unknown };
  try {
    res = await fetchJsonWithTimeout(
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
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
    }
    throw new Error(VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
  }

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
        nextHints: isFinalTurn
          ? []
          : validHints.length > 0
            ? validHints
            : getQuickLocalArabicHints(cleanArabic, isFinalTurn),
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
  throw new Error(serverError || VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML);
}
