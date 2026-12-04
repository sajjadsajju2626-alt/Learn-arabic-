import type { VideoCallReplySuggestion, VideoCallScenario } from '../types/learning';
import { countSpokenArabicWords } from '../utils/learningEngine';
import {
  OFFLINE_VIDEO_CALLS_PART_1,
  type OfflineVideoCallTemplate,
} from './offlineVideoCallPart1';
import { OFFLINE_VIDEO_CALLS_PART_2 } from './offlineVideoCallPart2';
import { OFFLINE_VIDEO_CALL_PART_3 } from './offlineVideoCallPart3';
import { OFFLINE_VIDEO_CALL_PART_4 } from './offlineVideoCallPart4';
import { OFFLINE_VIDEO_CALL_PART_5 } from './offlineVideoCallPart5';
import { OFFLINE_VIDEO_CALL_PART_6 } from './offlineVideoCallPart6';

export type { OfflineVideoCallTemplate };

export const COMPLETED_VIDEO_CALLS_STORAGE_KEY = 'completed_video_calls';

export const OFFLINE_VIDEO_CALL_SCENARIOS: OfflineVideoCallTemplate[] = [
  ...OFFLINE_VIDEO_CALLS_PART_1,
  ...OFFLINE_VIDEO_CALLS_PART_2,
  ...OFFLINE_VIDEO_CALL_PART_3,
  ...OFFLINE_VIDEO_CALL_PART_4,
  ...OFFLINE_VIDEO_CALL_PART_5,
  ...OFFLINE_VIDEO_CALL_PART_6,
];

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

const VALID_SCENARIO_IDS = new Set(OFFLINE_VIDEO_CALL_SCENARIOS.map((s) => s.id));

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function readCompletedOfflineVideoCallIds(storage?: StorageLike | null): string[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(COMPLETED_VIDEO_CALLS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_SCENARIO_IDS.has(item) && !unique.includes(item)) {
        unique.push(item);
      }
    }
    return unique;
  } catch {
    return [];
  }
}

export function markOfflineVideoCallCompleted(
  scenarioId: string | undefined,
  storage?: StorageLike | null
): string[] {
  if (!scenarioId || !VALID_SCENARIO_IDS.has(scenarioId)) {
    return readCompletedOfflineVideoCallIds(storage);
  }
  const store = resolveStorage(storage);
  const current = readCompletedOfflineVideoCallIds(store);
  const updated = current.includes(scenarioId) ? current : [...current, scenarioId];
  if (store) {
    try {
      store.setItem(COMPLETED_VIDEO_CALLS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors
    }
  }
  return updated;
}

/**
 * Selects the next uncompleted offline conversation scenario from the 50 unique
 * 5-turn scenarios tracked under `localStorage['completed_video_calls']`.
 * Once all 50 scenarios are completed, cleanly resets the rotation cycle.
 */
export function selectNextOfflineVideoCallScenario(
  baseScenario: VideoCallScenario,
  storage?: StorageLike | null
): VideoCallScenario {
  const store = resolveStorage(storage);
  let completed = readCompletedOfflineVideoCallIds(store);
  let uncompleted = OFFLINE_VIDEO_CALL_SCENARIOS.filter((sc) => !completed.includes(sc.id));

  if (uncompleted.length === 0) {
    completed = [];
    if (store) {
      try {
        store.setItem(COMPLETED_VIDEO_CALLS_STORAGE_KEY, JSON.stringify([]));
      } catch {
        // Ignore storage write failure
      }
    }
    uncompleted = OFFLINE_VIDEO_CALL_SCENARIOS;
  }

  const picked = uncompleted[0] ?? OFFLINE_VIDEO_CALL_SCENARIOS[0];
  return {
    ...baseScenario,
    offlineScenarioId: picked.id,
    characterKey: 'tariq',
    characterNameAr: 'طَارِق',
    characterNameMl: 'താരിഖ്',
    characterNameEn: 'Tariq',
    sceneTitleMl: picked.topicMl,
    sceneSettingMl: picked.sceneSettingMl,
    turns: picked.turns,
    closingAr: picked.closingAr,
    closingTr: picked.closingTr,
    closingMl: picked.closingMl,
  };
}

export function normalizeArabicForMatch(text: string): string {
  return String(text ?? '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBestMatchingReplyCard(
  userSpokenText: string,
  suggestions: VideoCallReplySuggestion[]
): VideoCallReplySuggestion | null {
  if (!suggestions.length) return null;
  const trimmed = String(userSpokenText ?? '').trim();
  const exact = suggestions.find((s) => s.ar.trim() === trimmed);
  if (exact) return exact;

  const normUser = normalizeArabicForMatch(trimmed);
  if (!normUser) return suggestions[0];

  const exactNorm = suggestions.find((s) => normalizeArabicForMatch(s.ar) === normUser);
  if (exactNorm) return exactNorm;

  const userTokens = new Set(normUser.split(' ').filter((t) => t.length >= 2));
  let bestCard: VideoCallReplySuggestion | null = null;
  let bestScore = 0;

  for (const card of suggestions) {
    const cardTokens = normalizeArabicForMatch(card.ar).split(' ').filter((t) => t.length >= 2);
    let overlap = 0;
    for (const token of cardTokens) {
      if (userTokens.has(token)) overlap += 1;
    }
    if (overlap > bestScore) {
      bestScore = overlap;
      bestCard = card;
    }
  }

  return bestCard ?? suggestions[0];
}

export interface InstantOfflineReplyResult {
  replyArabic: string;
  replyTransliteration: string;
  replyMalayalam: string;
  nextHints: VideoCallReplySuggestion[];
  xpEarned: number;
  isFinalTurn: boolean;
  source: 'offline_scenario';
}

/**
 * Produces Tariq's immediate, context-matched vocalized Arabic reply (with Harakat),
 * Malayalam translation, and 3 brand-new reply suggestion cards for the next turn —
 * with zero network calls and zero errors.
 */
export function buildInstantOfflineVideoCallReply(params: {
  userSpokenText: string;
  scenario: VideoCallScenario;
  turnIndex: number;
}): InstantOfflineReplyResult {
  const turns = params.scenario.turns || [];
  const totalTurns = Math.max(1, turns.length);
  const safeTurnIndex = Math.max(0, Math.min(totalTurns - 1, params.turnIndex));
  const currentTurn = turns[safeTurnIndex];
  const isFinalTurn = safeTurnIndex + 1 >= totalTurns;

  const spokenWords = Math.max(1, countSpokenArabicWords(params.userSpokenText));
  const xpEarned = Math.min(16, Math.max(2, spokenWords * 2));

  const matchedCard = findBestMatchingReplyCard(
    params.userSpokenText,
    currentTurn?.suggestedReplies ?? []
  );

  const reactionAr = (matchedCard?.reactionAr || currentTurn?.reactionAr || '').trim();
  const reactionMl = (matchedCard?.reactionMl || '').trim();

  if (!isFinalTurn) {
    const nextTurn = turns[safeTurnIndex + 1];
    const nextAr = (nextTurn?.characterAr || '').trim();
    const nextTr = (nextTurn?.characterTr || '').trim();
    const nextMl = (nextTurn?.characterMl || '').trim();
    const nextHints = (nextTurn?.suggestedReplies ?? []).slice(0, 3);

    return {
      replyArabic: reactionAr && nextAr ? `${reactionAr} ${nextAr}` : nextAr || reactionAr,
      replyTransliteration: nextTr,
      replyMalayalam: reactionMl && nextMl ? `${reactionMl} ${nextMl}` : nextMl || reactionMl,
      nextHints,
      xpEarned,
      isFinalTurn: false,
      source: 'offline_scenario',
    };
  }

  const closingAr = (
    params.scenario.closingAr ||
    'شُكْرًا لَكَ عَلَى هٰذِهِ الْمُحَادَثَةِ الرَّائِعَةِ! نَلْتَقِي قَرِيبًا يَا صَدِيقِي، مَعَ السَّلَامَةِ!'
  ).trim();
  const closingTr = (
    params.scenario.closingTr ||
    'ശുക്റൻ ലക അലാ ഹാദിഹിൽ മുഹാദസതിർറാഇഅ! നൽതഖീ ഖരീബൻ യാ സ്വദീഖീ, മഅസ്സലാമ!'
  ).trim();
  const closingMl = (
    params.scenario.closingMl ||
    'ഈ മനോഹരമായ സംഭാഷണത്തിന് നന്ദി! ഉടൻ കാണാം സുഹൃത്തേ, വിട!'
  ).trim();

  return {
    replyArabic: reactionAr ? `${reactionAr} ${closingAr}` : closingAr,
    replyTransliteration: closingTr,
    replyMalayalam: reactionMl ? `${reactionMl} ${closingMl}` : closingMl,
    nextHints: [],
    xpEarned,
    isFinalTurn: true,
    source: 'offline_scenario',
  };
}
