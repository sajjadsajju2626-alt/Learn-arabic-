import { UNITS } from '../data/curriculum';
import {
  READ_RESPOND_ADVANCED_MIN_UNIT,
  READ_RESPOND_CORE_MIN_UNIT,
  READ_RESPOND_GRADUAL_MIN_UNIT,
  getUnitReadRespondQuestions,
} from '../data/unitReadRespond';
import type {
  AppTab,
  ArabicLetter,
  AudioPairsQuestion,
  LeaderboardEntry,
  Lesson,
  LessonQuestion,
  PairsQuestion,
  RoleplayChoiceOption,
  SessionMode,
  SessionResult,
  SessionVariant,
  StoryCheckStep,
  StoryStep,
  StoryWritingChallenge,
  Unit,
  UnitStory,
  UserState,
  VideoCallScenario,
  VowelMode,
} from '../types/learning';

export {
  READ_RESPOND_ADVANCED_MIN_UNIT,
  READ_RESPOND_CORE_MIN_UNIT,
  READ_RESPOND_GRADUAL_MIN_UNIT,
};
export const MAX_HEARTS = 5;
export const LESSON_XP_REWARD = 15;
export const STORY_XP_REWARD = 15;
export const STORY_WRITING_BONUS_XP = 10;
export const VIDEO_CALL_MIN_UNIT_NUMBER = 15;
export const VIDEO_CALL_BASE_XP = 15;
export const VIDEO_CALL_XP_PER_WORD = 2;
export const VIDEO_CALL_MAX_BONUS_XP = 35;
export const REVIEW_XP_REWARD = 5;
export const LEGENDARY_XP_REWARD = 40;
export const LEGENDARY_HEARTS = 3;
export const REVIEW_QUESTION_COUNT = 5;
export const LEGENDARY_QUESTION_COUNT = 10;
export const JUMP_TEST_QUESTION_COUNT = 15;
export const JUMP_TEST_PASS_SCORE = 12;
export const JUMP_TEST_HEARTS = 3;
export const TREASURE_CHEST_XP = 25;
export const TREASURE_CHEST_HEARTS = 1;
export const ALPHABET_MAX_UNIT_NUMBER = 4;
export const MISTAKE_REVIEW_BANNER_TEXT =
  "🔄 തെറ്റിയവ ശരിയാക്കാം! (Let's correct the ones you missed)";

export function getUnitNumberFromLessonId(lessonId?: string | null): number | null {
  if (!lessonId) return null;
  const match = /^u(\d+)_/i.exec(lessonId.trim());
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const BASIC_ALPHABET_PROMPT_PATTERN =
  /(അക്ഷരം\s*(ഏതാണ്|തിരഞ്ഞെടുക്കുക)|അക്ഷരത്തിന്റെ\s*ഉച്ചാരണം|അക്ഷരങ്ങളും|പുള്ളികളുള്ള\s*അക്ഷരം|ഹറകത്തുള്ള\s*അക്ഷര|ശരിയായ\s*ഹറകത്ത്\s*തിരഞ്ഞെടുക്കുക|ചെറിയ\s*വര\s*\(|ശബ്ദം\s*നൽകുന്ന\s*അക്ഷരം|ശബ്ദമുള്ള\s*അക്ഷരം)/;

function countBareArabicLetters(text?: string | null): number {
  if (!text) return 0;
  const matches = text.normalize('NFC').match(/[\u0621-\u064A]/g);
  return matches ? matches.length : 0;
}

function isSingleArabicLetterOption(option: string): boolean {
  if (countBareArabicLetters(option) !== 1) return false;
  // Exclude long Malayalam grammar explanations that merely mention a Harakat/Tanween example like '(ـًا)'
  const nonArabicRemainder = option
    .normalize('NFC')
    .replace(/[\u0600-\u06FF\s()[\]'".,!?:/\-–—·]+/g, '');
  return nonArabicRemainder.length <= 14;
}

/**
 * Identifies basic Arabic Alphabet and single-letter Harakat recognition questions
 * that must remain strictly restricted to Units 1-4.
 */
export function isBasicAlphabetOrHarakatQuestion(question: LessonQuestion): boolean {
  if (!question) return false;
  if (BASIC_ALPHABET_PROMPT_PATTERN.test(question.prompt || '')) {
    return true;
  }

  if (
    question.type === 'mcq' ||
    question.type === 'listen' ||
    question.type === 'dictation' ||
    question.type === 'speak'
  ) {
    if (question.arabic && countBareArabicLetters(question.arabic) === 1) {
      return true;
    }
  }

  if (question.type === 'mcq' || question.type === 'listen') {
    if (
      Array.isArray(question.options) &&
      question.options.length > 0 &&
      question.options.every((opt) => isSingleArabicLetterOption(opt))
    ) {
      return true;
    }
  }

  if (isPairsQuestion(question)) {
    if (
      question.pairs.length > 0 &&
      question.pairs.every((pair) => countBareArabicLetters(pair.ar) === 1)
    ) {
      return true;
    }
  }

  return false;
}

export function getAllLessonIds(units: Unit[] = UNITS): string[] {
  return units.flatMap((u) => u.lessons.map((l) => l.id));
}

export function migrateLegacyCompletedIds(
  completedIds: string[],
  units: Unit[] = UNITS
): string[] {
  const validIds = new Set(getAllLessonIds(units));
  const out = new Set<string>();
  for (const id of completedIds) {
    if (validIds.has(id)) {
      out.add(id);
      continue;
    }
    const legacyMatch = /^u(\d+)_l(\d+)$/.exec(id);
    if (legacyMatch) {
      const mapped = `u${legacyMatch[1]}_n${legacyMatch[2]}`;
      if (validIds.has(mapped)) out.add(mapped);
    }
  }
  return Array.from(out);
}

export function claimTreasureChest(
  user: UserState,
  chestNodeId: string,
  xpReward: number = TREASURE_CHEST_XP,
  heartReward: number = TREASURE_CHEST_HEARTS
): { user: UserState; alreadyClaimed: boolean; earnedXp: number; earnedHearts: number } {
  if (user.completedLessons.includes(chestNodeId)) {
    return {
      user,
      alreadyClaimed: true,
      earnedXp: 0,
      earnedHearts: 0,
    };
  }
  return {
    user: {
      ...user,
      xp: user.xp + xpReward,
      hearts: user.hearts + heartReward,
      completedLessons: [...user.completedLessons, chestNodeId],
    },
    alreadyClaimed: false,
    earnedXp: xpReward,
    earnedHearts: heartReward,
  };
}

export function isLessonUnlocked(
  lessonId: string,
  completedLessons: string[],
  units: Unit[] = UNITS
): boolean {
  const allIds = getAllLessonIds(units);
  const idx = allIds.indexOf(lessonId);
  if (idx === -1) return false;
  if (idx === 0) return true;
  if (units.some((u) => u.lessons[0]?.id === lessonId)) return true;
  if (completedLessons.includes(lessonId)) return true;
  return completedLessons.includes(allIds[idx - 1]);
}

export function isUnitUnlocked(
  unitIndex: number,
  completedLessons: string[],
  units: Unit[] = UNITS
): boolean {
  const unit = units[unitIndex];
  if (!unit || unit.lessons.length === 0) return false;
  return isLessonUnlocked(unit.lessons[0].id, completedLessons, units);
}

export function getNextActiveLesson(
  completedLessons: string[],
  units: Unit[] = UNITS
): { unit: Unit; lesson: Lesson } | null {
  for (const unit of units) {
    for (const lesson of unit.lessons) {
      if (!completedLessons.includes(lesson.id)) {
        return { unit, lesson };
      }
    }
  }
  return null;
}

export function getLessonIdsUpToUnit(
  targetUnitIndex: number,
  units: Unit[] = UNITS
): string[] {
  const ids: string[] = [];
  for (let i = 0; i < Math.min(targetUnitIndex, units.length); i++) {
    for (const lesson of units[i].lessons) {
      ids.push(lesson.id);
    }
  }
  return ids;
}

export function unlockLessonsUpToUnit(
  completedLessons: string[],
  targetUnitIndex: number,
  units: Unit[] = UNITS
): string[] {
  const next = new Set(completedLessons);
  for (const id of getLessonIdsUpToUnit(targetUnitIndex, units)) {
    next.add(id);
  }
  return Array.from(next);
}

export function getLetterDisplay(
  letter: ArabicLetter,
  vowel: VowelMode
): { arabic: string; translit: string } {
  switch (vowel) {
    case 'fatha':
      return { arabic: letter.fatha, translit: letter.fathaTr };
    case 'kasra':
      return { arabic: letter.kasra, translit: letter.kasraTr };
    case 'damma':
      return { arabic: letter.damma, translit: letter.dammaTr };
    case 'tanween':
      return { arabic: letter.tanween, translit: letter.tanweenTr };
    default:
      return { arabic: letter.base, translit: letter.name };
  }
}

/**
 * Normalizes Arabic & Malayalam Word Bank text for clean, diacritic-tolerant matching.
 * - Unicode NFC normalization
 * - Removes zero-width marks, Arabic Tatweel (ـ), and combining Harakat/Tashkeel
 *   so subtle Harakat ordering differences (e.g., Shadda+Fatha vs Fatha+Shadda) or
 *   optional Alif diacritics never cause false negatives.
 * - Collapses accidental extra whitespace and trims ends.
 */
export function normalizeWordBankText(text: string): string {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/[\u200B-\u200F\uFEFF\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function areWordBankAnswersEqual(
  pickedWords: readonly string[],
  expectedWords: readonly string[]
): boolean {
  const pickedNormalized = normalizeWordBankText(pickedWords.join(' '));
  const expectedNormalized = normalizeWordBankText(expectedWords.join(' '));
  return Boolean(expectedNormalized) && pickedNormalized === expectedNormalized;
}

export function buildFilledSentence(sentence: string, word: string): string {
  const cleanedWord = word.trim();
  if (!cleanedWord) return sentence.trim();
  return sentence.replace(/_+/, cleanedWord).replace(/\s+/g, ' ').trim();
}

export const ARABIC_QUICK_KEYS: readonly string[] = [
  'ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش',
  'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه',
  'و', 'ي', 'ة', 'ى', 'أ', 'إ', 'آ', 'ئ', 'ؤ',
] as const;

/**
 * Smart Harakat-insensitive Arabic normalization for Dictation ("Type What You Hear"):
 * - Unicode NFC normalization
 * - Strips all Arabic Harakat/Tashkeel ([\u064B-\u065F\u0670\u06D6-\u06ED]) and zero-width marks
 * - Strips Tatweel (ـ) and punctuation
 * - Normalizes Alef variants (أ إ آ ٱ -> ا) and Alef Maqsura (ى -> ي)
 * - Collapses extra whitespace and trims ends
 */
export function normalizeArabicDictation(text: string): string {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/[\u200B-\u200F\uFEFF\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[.,!؟?،؛:"'()\[\]«»\-–—…\/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function areDictationAnswersEqual(
  userInput: string,
  expectedArabic: string
): boolean {
  const normUser = normalizeArabicDictation(userInput);
  const normExpected = normalizeArabicDictation(expectedArabic);
  return Boolean(normExpected) && normUser === normExpected;
}

export const SPEAK_MIN_UNIT_NUMBER = 20;
export const SPEAK_MATCH_THRESHOLD = 0.7;

export interface SpeechWordStatus {
  word: string;
  matched: boolean;
}

export interface SpeechEvaluationResult {
  matched: boolean;
  ratio: number;
  matchedCount: number;
  totalWords: number;
  wordStatuses: SpeechWordStatus[];
}

/**
 * Strips Arabic Harakat/Tashkeel, Tatweel, and punctuation and normalizes Alef/Yaa/Taa Marbuta
 * for fair Web Speech API (`ar-SA`) spoken-word comparison.
 */
export function normalizeArabicSpeech(text: string): string {
  return normalizeArabicDictation(text).replace(/ة/g, 'ه');
}

export function evaluateSpeechMatch(
  spokenTranscript: string,
  expectedArabic: string,
  threshold: number = SPEAK_MATCH_THRESHOLD
): SpeechEvaluationResult {
  const displayWords = String(expectedArabic ?? '')
    .trim()
    .split(/\s+/)
    .filter((w) => normalizeArabicSpeech(w).length > 0);

  const expectedTokens = displayWords.map((w) => normalizeArabicSpeech(w));
  const totalWords = expectedTokens.length;

  if (totalWords === 0) {
    return { matched: false, ratio: 0, matchedCount: 0, totalWords: 0, wordStatuses: [] };
  }

  const spokenTokens = normalizeArabicSpeech(spokenTranscript)
    .split(/\s+/)
    .filter(Boolean);

  // Bag-of-words frequency map so repeating one word cannot game the 70% threshold
  const spokenCounts = new Map<string, number>();
  for (const tok of spokenTokens) {
    spokenCounts.set(tok, (spokenCounts.get(tok) ?? 0) + 1);
  }

  let matchedCount = 0;
  const wordStatuses: SpeechWordStatus[] = displayWords.map((word, idx) => {
    const normExpected = expectedTokens[idx];
    const available = spokenCounts.get(normExpected) ?? 0;
    if (available > 0) {
      spokenCounts.set(normExpected, available - 1);
      matchedCount += 1;
      return { word, matched: true };
    }
    return { word, matched: false };
  });

  const ratio = matchedCount / totalWords;
  return {
    matched: ratio >= threshold - 1e-9,
    ratio,
    matchedCount,
    totalWords,
    wordStatuses,
  };
}

export interface RoleplaySpeechMatchResult {
  option: RoleplayChoiceOption;
  evaluation: SpeechEvaluationResult;
}

/**
 * Matches a spoken Arabic transcript against 2-3 Roleplay Choice response cards.
 * Returns the closest card meeting the speech match threshold (default 0.55).
 */
export function matchRoleplaySpeechToOption(
  spokenTranscript: string,
  options: readonly RoleplayChoiceOption[],
  threshold = 0.55
): RoleplaySpeechMatchResult | null {
  const cleaned = normalizeArabicSpeech(spokenTranscript);
  if (!cleaned || options.length === 0) return null;

  let bestOption: RoleplayChoiceOption | null = null;
  let bestEval: SpeechEvaluationResult | null = null;

  for (const opt of options) {
    const ev = evaluateSpeechMatch(spokenTranscript, opt.ar, threshold);
    if (
      !bestEval ||
      ev.ratio > bestEval.ratio ||
      (ev.ratio === bestEval.ratio && ev.matchedCount > bestEval.matchedCount)
    ) {
      bestOption = opt;
      bestEval = ev;
    }
  }

  if (!bestOption || !bestEval || !bestEval.matched) return null;
  return { option: bestOption, evaluation: bestEval };
}

export function isPodcastQuestion(question: LessonQuestion): boolean {
  return (
    question.type === 'radio_tf' ||
    question.type === 'radio_select3' ||
    question.type === 'radio_mcq'
  );
}

export function isPairsQuestion(
  question: LessonQuestion
): question is PairsQuestion | AudioPairsQuestion {
  return question.type === 'pairs' || question.type === 'audio_pairs';
}

export interface PairSelectionState {
  selectedLeft: number | null;
  selectedRight: number | null;
  matchedPairIndices: readonly number[];
  wrongPairFlash: { left: number; right: number } | null;
}

export type PairTapAction = 'noop' | 'select' | 'switch' | 'deselect' | 'match' | 'mismatch';

export interface PairSelectionTransition {
  action: PairTapAction;
  selectedLeft: number | null;
  selectedRight: number | null;
  matchedPairIndices: number[];
  wrongPairFlash: { left: number; right: number } | null;
  shouldSpeakArabic: boolean;
  allMatched: boolean;
}

/**
 * Pure state transition for Matching Pairs (`pairs` and `audio_pairs`):
 * - Ignores taps on already-matched cards.
 * - Cancels an active mismatch flash immediately so a fresh tap starts cleanly.
 * - Tapping an already-selected card in the same column deselects it.
 * - Tapping another card in the same column switches selection cleanly.
 * - Tapping a card in the opposite column evaluates match vs. mismatch.
 */
export function resolvePairTapSelection(
  state: PairSelectionState,
  side: 'left' | 'right',
  pairIdx: number,
  totalPairs: number
): PairSelectionTransition {
  const matched = [...state.matchedPairIndices];
  if (matched.includes(pairIdx)) {
    return {
      action: 'noop',
      selectedLeft: state.selectedLeft,
      selectedRight: state.selectedRight,
      matchedPairIndices: matched,
      wrongPairFlash: state.wrongPairFlash,
      shouldSpeakArabic: false,
      allMatched: matched.length >= totalPairs,
    };
  }

  // If a mismatch flash was in progress, clear it and begin a fresh selection on the tapped card
  if (state.wrongPairFlash !== null) {
    return {
      action: 'select',
      selectedLeft: side === 'left' ? pairIdx : null,
      selectedRight: side === 'right' ? pairIdx : null,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: side === 'left',
      allMatched: false,
    };
  }

  // Tapping the currently selected card in the same column deselects it
  if (side === 'left' && state.selectedLeft === pairIdx) {
    return {
      action: 'deselect',
      selectedLeft: null,
      selectedRight: state.selectedRight,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: false,
      allMatched: false,
    };
  }
  if (side === 'right' && state.selectedRight === pairIdx) {
    return {
      action: 'deselect',
      selectedLeft: state.selectedLeft,
      selectedRight: null,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: false,
      allMatched: false,
    };
  }

  const nextLeft = side === 'left' ? pairIdx : state.selectedLeft;
  const nextRight = side === 'right' ? pairIdx : state.selectedRight;

  // Switching selection within the same column when the opposite column is unselected
  if (side === 'left' && state.selectedLeft !== null && state.selectedRight === null) {
    return {
      action: 'switch',
      selectedLeft: pairIdx,
      selectedRight: null,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: true,
      allMatched: false,
    };
  }
  if (side === 'right' && state.selectedRight !== null && state.selectedLeft === null) {
    return {
      action: 'switch',
      selectedLeft: null,
      selectedRight: pairIdx,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: false,
      allMatched: false,
    };
  }

  // Single-side selection (waiting for the opposite column)
  if (nextLeft === null || nextRight === null) {
    return {
      action: 'select',
      selectedLeft: nextLeft,
      selectedRight: nextRight,
      matchedPairIndices: matched,
      wrongPairFlash: null,
      shouldSpeakArabic: side === 'left',
      allMatched: false,
    };
  }

  // Both sides selected: check match vs. mismatch
  if (nextLeft === nextRight) {
    const updatedMatched = [...matched, nextLeft];
    return {
      action: 'match',
      selectedLeft: null,
      selectedRight: null,
      matchedPairIndices: updatedMatched,
      wrongPairFlash: null,
      shouldSpeakArabic: side === 'left',
      allMatched: updatedMatched.length === totalPairs,
    };
  }

  return {
    action: 'mismatch',
    selectedLeft: nextLeft,
    selectedRight: nextRight,
    matchedPairIndices: matched,
    wrongPairFlash: { left: nextLeft, right: nextRight },
    shouldSpeakArabic: side === 'left',
    allMatched: false,
  };
}

export function areRadioSelect3AnswersEqual(
  selectedWords: readonly string[],
  expectedWords: readonly string[]
): boolean {
  if (selectedWords.length !== 3 || expectedWords.length !== 3) return false;
  const expectedSet = new Set(expectedWords.map((w) => normalizeWordBankText(w)));
  if (expectedSet.size !== 3) return false;
  const pickedSet = new Set(selectedWords.map((w) => normalizeWordBankText(w)));
  if (pickedSet.size !== 3) return false;
  for (const w of pickedSet) {
    if (!expectedSet.has(w)) return false;
  }
  return true;
}

export function enqueueMistakeForReview(
  questions: readonly LessonQuestion[],
  missedQuestion: LessonQuestion,
  mode: SessionMode,
  rng: () => number = Math.random,
  unitNumber?: number
): LessonQuestion[] {
  if (mode !== 'lesson') {
    return [...questions];
  }
  if (
    typeof unitNumber === 'number' &&
    unitNumber > ALPHABET_MAX_UNIT_NUMBER &&
    isBasicAlphabetOrHarakatQuestion(missedQuestion)
  ) {
    return [...questions];
  }
  const cloned = JSON.parse(JSON.stringify(missedQuestion)) as LessonQuestion;
  cloned.isReview = true;
  if (
    (cloned.type === 'mcq' ||
      cloned.type === 'listen' ||
      cloned.type === 'fill_blank' ||
      cloned.type === 'drum_cloze' ||
      cloned.type === 'read_respond' ||
      cloned.type === 'radio_mcq' ||
      cloned.type === 'context_cloze' ||
      cloned.type === 'sentence_transform' ||
      cloned.type === 'dialogue_reply' ||
      cloned.type === 'nuance_arena' ||
      cloned.type === 'rapid_inference') &&
    Array.isArray(cloned.options)
  ) {
    cloned.options = shuffleArray(cloned.options, rng);
  }
  if ((cloned.type === 'irab_fix' || cloned.type === 'harakat_spotter') && Array.isArray(cloned.choices)) {
    cloned.choices = shuffleArray(cloned.choices, rng);
  }
  if (cloned.type === 'error_radar' && Array.isArray(cloned.corrections)) {
    cloned.corrections = shuffleArray(cloned.corrections, rng);
  }
  if (cloned.type === 'logic_linker') {
    cloned.connectors = shuffleArray(cloned.connectors, rng);
    cloned.endingChoices = shuffleArray(cloned.endingChoices, rng);
  }
  if (cloned.type === 'syntax_slot' && Array.isArray(cloned.tagPool)) {
    cloned.tagPool = shuffleArray(cloned.tagPool, rng);
  }
  if (cloned.type === 'root_forge') {
    cloned.roots = shuffleArray(cloned.roots, rng);
    cloned.patterns = shuffleArray(cloned.patterns, rng);
  }
  if (cloned.type === 'roleplay_choice' && Array.isArray(cloned.options)) {
    cloned.options = shuffleArray(cloned.options, rng);
  }
  if (cloned.type === 'radio_select3' && Array.isArray(cloned.words)) {
    cloned.words = shuffleArray(cloned.words, rng);
  }
  return [...questions, cloned];
}

export function evaluateQuestionAnswer(
  question: LessonQuestion,
  selectedOption: string | null,
  wordBankWords: string[]
): { correct: boolean; expectedDisplay: string } {
  if (
    question.type === 'mcq' ||
    question.type === 'listen' ||
    question.type === 'radio_mcq' ||
    question.type === 'read_respond'
  ) {
    return {
      correct: selectedOption === question.answer,
      expectedDisplay: question.answer,
    };
  }

  if (question.type === 'radio_tf') {
    const pickedBool =
      selectedOption === 'true' ? true : selectedOption === 'false' ? false : null;
    return {
      correct: pickedBool === question.answer,
      expectedDisplay: question.answer ? '✔️ ശരി (True)' : '✖️ തെറ്റ് (False)',
    };
  }

  if (question.type === 'radio_select3') {
    return {
      correct: areRadioSelect3AnswersEqual(wordBankWords, question.answers),
      expectedDisplay: question.answers.join(' · '),
    };
  }

  if (question.type === 'fill_blank' || question.type === 'drum_cloze') {
    return {
      correct: selectedOption === question.answer,
      expectedDisplay: buildFilledSentence(question.sentence, question.answer),
    };
  }
  if (question.type === 'roleplay_choice') {
    const isExact = selectedOption === question.answer;
    const isNormMatch =
      !isExact &&
      Boolean(selectedOption) &&
      normalizeWordBankText(selectedOption!) === normalizeWordBankText(question.answer);
    return {
      correct: isExact || isNormMatch,
      expectedDisplay: question.answer,
    };
  }
  if (question.type === 'wordbank') {
    return {
      correct: areWordBankAnswersEqual(wordBankWords, question.answer),
      expectedDisplay: question.answer.join(' '),
    };
  }
  if (question.type === 'dictation') {
    return {
      correct: areDictationAnswersEqual(selectedOption ?? '', question.arabic),
      expectedDisplay: question.arabic,
    };
  }
  if (question.type === 'speak') {
    const result = evaluateSpeechMatch(selectedOption ?? '', question.arabic);
    return {
      correct: result.matched,
      expectedDisplay: question.arabic,
    };
  }
  if (question.type === 'context_cloze') {
    const slot0 = (wordBankWords[0] ?? '').trim();
    const slot1 = (wordBankWords[1] ?? '').trim();
    const ans0 = question.blanks[0].answer.trim();
    const ans1 = question.blanks[1].answer.trim();
    const filled = question.templateAr
      .replace('[1]', question.blanks[0].answer)
      .replace('[2]', question.blanks[1].answer);
    return {
      correct: slot0 === ans0 && slot1 === ans1,
      expectedDisplay: filled,
    };
  }
  if (question.type === 'irab_fix') {
    const raw = selectedOption ?? '';
    const sepIdx = raw.indexOf(':::');
    const pickedIdx = sepIdx >= 0 ? Number(raw.slice(0, sepIdx)) : -1;
    const pickedChoice = sepIdx >= 0 ? raw.slice(sepIdx + 3).trim() : '';
    const wrongWord = question.tokens[question.errorIndex] ?? '';
    return {
      correct: pickedIdx === question.errorIndex && pickedChoice === question.answer.trim(),
      expectedDisplay: `${wrongWord} ← ${question.answer}`,
    };
  }
  if (question.type === 'sentence_transform') {
    return {
      correct: (selectedOption ?? '').trim() === question.answer.trim(),
      expectedDisplay: question.answer,
    };
  }
  if (question.type === 'syntax_slot') {
    const allMatch =
      wordBankWords.length === question.rows.length &&
      question.rows.every((r, idx) => (wordBankWords[idx] ?? '').trim() === r.expectedTag.trim());
    return {
      correct: allMatch,
      expectedDisplay: question.rows
        .map((r) => `${r.triggerAr} ← ${r.expectedTag}`)
        .join('  |  '),
    };
  }
  if (question.type === 'root_forge') {
    const raw = selectedOption ?? '';
    const sepIdx = raw.indexOf(':::');
    const pickedRoot = sepIdx >= 0 ? raw.slice(0, sepIdx).trim() : '';
    const pickedPattern = sepIdx >= 0 ? raw.slice(sepIdx + 3).trim() : '';
    return {
      correct:
        pickedRoot === question.correctRoot.trim() &&
        pickedPattern === question.correctPattern.trim(),
      expectedDisplay: `${question.correctRoot} + ${question.correctPattern} ← ${question.resultAr}`,
    };
  }
  if (question.type === 'sentence_bridge') {
    const allMatch =
      wordBankWords.length === question.slots.length &&
      question.slots.every(
        (slot, idx) => (wordBankWords[idx] ?? '').trim() === slot.expectedWord.trim()
      );
    return {
      correct: allMatch,
      expectedDisplay: question.slots.map((s) => s.expectedWord).join(' '),
    };
  }
  if (question.type === 'harakat_spotter') {
    return {
      correct: (selectedOption ?? '').trim() === question.answer.trim(),
      expectedDisplay: question.answer,
    };
  }
  if (question.type === 'dialogue_reply') {
    return {
      correct: (selectedOption ?? '').trim() === question.answer.trim(),
      expectedDisplay: question.answer,
    };
  }
  if (question.type === 'nuance_arena') {
    return {
      correct: (selectedOption ?? '').trim() === question.answer.trim(),
      expectedDisplay: question.answer,
    };
  }
  if (question.type === 'logic_linker') {
    const raw = selectedOption ?? '';
    const sepIdx = raw.indexOf(':::');
    const pickedConn = sepIdx >= 0 ? raw.slice(0, sepIdx).trim() : '';
    const pickedEnd = sepIdx >= 0 ? raw.slice(sepIdx + 3).trim() : '';
    return {
      correct:
        pickedConn === question.correctConnector.trim() &&
        pickedEnd === question.correctEnding.trim(),
      expectedDisplay: `${question.correctConnector} ← ${question.correctEnding}`,
    };
  }
  if (question.type === 'error_radar') {
    const raw = selectedOption ?? '';
    const sepIdx = raw.indexOf(':::');
    const pickedIdx = sepIdx >= 0 ? Number(raw.slice(0, sepIdx)) : -1;
    const pickedFix = sepIdx >= 0 ? raw.slice(sepIdx + 3).trim() : '';
    const wrongSeg = question.segments[question.errorIndex] ?? '';
    return {
      correct: pickedIdx === question.errorIndex && pickedFix === question.answer.trim(),
      expectedDisplay: `${wrongSeg} ← ${question.answer}`,
    };
  }
  if (question.type === 'rapid_inference') {
    return {
      correct: (selectedOption ?? '').trim() === question.answer.trim(),
      expectedDisplay: question.answer,
    };
  }
  return { correct: true, expectedDisplay: '' };
}

export function evaluateSessionOutcome(params: {
  mode: 'lesson' | 'placement' | 'jump';
  variant?: SessionVariant;
  lessonId: string | null;
  targetUnitIndex: number | null;
  score: number;
  totalQuestions: number;
  xpReward?: number;
}): SessionResult {
  const { mode, variant = 'standard', lessonId, targetUnitIndex, score, totalQuestions, xpReward } = params;

  if (mode === 'placement') {
    if (score >= 7) {
      return {
        mode,
        lessonId: null,
        targetUnitIndex: null,
        score,
        totalQuestions,
        earnedXp: 120,
        unlockedUpToUnitIndex: 4,
        title: 'ഗംഭീരം! യൂണിറ്റ് 5 അൺലോക്ക് ആയി!',
        subtitle: `8-ൽ ${score} ശരിയുത്തരം! നിങ്ങൾ നേരിട്ട് യൂണിറ്റ് 5-ലേക്ക് കടന്നിരിക്കുന്നു.`,
        emoji: '🏆',
      };
    }
    if (score >= 4) {
      return {
        mode,
        lessonId: null,
        targetUnitIndex: null,
        score,
        totalQuestions,
        earnedXp: 50,
        unlockedUpToUnitIndex: 2,
        title: 'മികച്ചത്! യൂണിറ്റ് 3 അൺലോക്ക് ആയി!',
        subtitle: `8-ൽ ${score} ശരിയുത്തരം! ആദ്യ രണ്ട് യൂണിറ്റുകൾ പൂർത്തിയായതായി രേഖപ്പെടുത്തി.`,
        emoji: '🚀',
      };
    }
    return {
      mode,
      lessonId: null,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: 10,
      unlockedUpToUnitIndex: null,
      title: 'നമുക്ക് ആദ്യം മുതൽ തുടങ്ങാം!',
      subtitle: `8-ൽ ${score} ശരിയുത്തരം. യൂണിറ്റ് 1 മുതൽ അടിസ്ഥാന കാര്യങ്ങൾ എളുപ്പത്തിൽ പഠിക്കാം.`,
      emoji: '🌱',
    };
  }

  if (mode === 'jump' && targetUnitIndex !== null) {
    const requiredScore =
      totalQuestions === JUMP_TEST_QUESTION_COUNT
        ? JUMP_TEST_PASS_SCORE
        : Math.ceil(totalQuestions * 0.8);
    if (score >= requiredScore) {
      return {
        mode,
        lessonId: null,
        targetUnitIndex,
        score,
        totalQuestions,
        earnedXp: 40,
        unlockedUpToUnitIndex: targetUnitIndex,
        title: `യൂണിറ്റ് ${targetUnitIndex + 1} അൺലോക്ക് ആയി!`,
        subtitle: `പ്രവേശന പരീക്ഷ നിങ്ങൾ വിജയിച്ചിരിക്കുന്നു! (${totalQuestions}-ൽ ${score} ശരി)`,
        emoji: '🚀',
      };
    }
    return {
      mode,
      lessonId: null,
      targetUnitIndex,
      score,
      totalQuestions,
      earnedXp: 5,
      unlockedUpToUnitIndex: null,
      title: 'കുറച്ചുകൂടി പരിശീലിക്കാം!',
      subtitle: `ഈ യൂണിറ്റിലേക്ക് കടക്കാൻ ${totalQuestions}-ൽ ${requiredScore} ശരിയുത്തരം ആവശ്യമാണ്.`,
      emoji: '💪',
    };
  }

  if (variant === 'review') {
    const isVerbDrill = lessonId === null;
    return {
      mode: 'lesson',
      variant: 'review',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? REVIEW_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: isVerbDrill ? 'ക്രിയ പരിശീലനം പൂർത്തിയായി! ⚡' : 'പുനരവലോകനം പൂർത്തിയായി!',
      subtitle: isVerbDrill
        ? '5 ചോദ്യങ്ങളുള്ള ക്രിയാരൂപ ദ്രുത പരിശീലനം വിജയകരമായി പൂർത്തിയാക്കി!'
        : 'വേഗത്തിലുള്ള 5 ചോദ്യ പരിശീലനം വിജയകരമായി പൂർത്തിയാക്കി.',
      emoji: isVerbDrill ? '⚡' : '🔄',
    };
  }

  if (variant === 'legendary') {
    return {
      mode: 'lesson',
      variant: 'legendary',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LEGENDARY_XP_REWARD,
      unlockedUpToUnitIndex: null,
      markLegendary: true,
      title: 'ലെജൻഡറി വിജയം! 👑',
      subtitle: 'ഉച്ചാരണ സൂചനകളില്ലാതെ 10 കഠിന ചോദ്യങ്ങൾ ജയിച്ച് ലെജൻഡറി കിരീടം നേടി!',
      emoji: '👑',
    };
  }

  if (variant === 'story') {
    return {
      mode: 'lesson',
      variant: 'story',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? STORY_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: 'കഥ പൂർത്തിയായി! 📖',
      subtitle: 'അറബി സംഭാഷണം കേട്ട് മനസ്സിലാക്കി അടുത്ത ഘട്ടം അൺലോക്ക് ചെയ്തു.',
      emoji: '📖',
    };
  }

  if (variant === 'video_call') {
    return {
      mode: 'lesson',
      variant: 'video_call',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? VIDEO_CALL_BASE_XP,
      unlockedUpToUnitIndex: null,
      title: 'വീഡിയോ കോൾ പൂർത്തിയായി! 📹',
      subtitle: 'അറബി സംഭാഷണം വിജയകരമായി പൂർത്തിയാക്കി ബോണസ് XP നേടി!',
      emoji: '📹',
    };
  }

  if (lessonId === 'u50_n8') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '50-യൂണിറ്റ് ഗോൾഡൻ ഗ്രാജ്വേഷൻ ട്രോഫി! 🎓🏆',
      subtitle: 'അഭിനന്ദനങ്ങൾ! 50 യൂണിറ്റുകളും പൂർത്തിയാക്കി നിങ്ങൾ അറബി പ്രാവീണ്യത്തിന്റെ സുവർണ്ണ കിരീടം നേടിയിരിക്കുന്നു.',
      emoji: '🏆',
    };
  }

  if (lessonId === 'u55_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '55-യൂണിറ്റ് പണ്ഡിത മാസ്റ്ററി ട്രോഫി! 🏛️🏆',
      subtitle: 'അഭിനന്ദനങ്ങൾ! 55 യൂണിറ്റുകളിലെ മുഴുവൻ ഉന്നത അറബി വ്യാകരണവും പ്രയോഗവും നിങ്ങൾ വിജയകരമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '🏆',
    };
  }

  if (lessonId === 'u60_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '60-യൂണിറ്റ് ഗ്രാൻഡ് മാസ്റ്ററി ഗോൾഡൻ ട്രോഫി! 👑🏆',
      subtitle: 'മഹത്തായ നേട്ടം! അലിഫ്-ബാ മുതൽ 60 യൂണിറ്റുകളിലെയും സമ്പൂർണ്ണ അറബി വ്യാകരണവും ഭാഷാപ്രാവീണ്യവും നിങ്ങൾ സ്വായത്തമാക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u65_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '65-യൂണിറ്റ് പ്ലാറ്റിനം മാസ്റ്ററി ട്രോഫി! 👑🏆',
      subtitle: 'അതുല്യമായ നേട്ടം! നഹ്‌വ്, സ്വറഫ്, ബലാഗ, ഇംലാഅ് എന്നിവയടക്കം 65 യൂണിറ്റുകളിലെ സമ്പൂർണ്ണ അറബി പാണ്ഡിത്യം നിങ്ങൾ സ്വന്തമാക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u68_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '68-യൂണിറ്റ് ഡയമണ്ട് മാസ്റ്ററി ട്രോഫി! 💎👑',
      subtitle: 'മഹത്തായ പണ്ഡിത വിജയം! മസീദ് ക്രിയാവസ്‌നുകൾ, ചിഹ്നനം, വഖ്ഫ്, ഈജാസ്-ഇത്വ്നാബ്, ജംഉത്തക്‌സീർ, നഹ്‌ത് & തഅ്‌രീബ് എന്നിവയടക്കം 68 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u71_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '71-യൂണിറ്റ് റോയൽ മാസ്റ്ററി ട്രോഫി! 👑🏆',
      subtitle: 'അതുല്യമായ സാഹിത്യ-വ്യാകരണ പാണ്ഡിത്യം! ഫാഉൽ ജസാഅ്, ജവാബുത്ത്വലബ്, മുബ്തദഅ്-ഖബർ സൂക്ഷ്മ നിയമങ്ങൾ, ഇൽമുൽ അറൂള്, ഖാഫിയ & അള്‌റുബുൽ ഖബർ എന്നിവയടക്കം 71 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u74_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '74-യൂണിറ്റ് ഇംപീരിയൽ മാസ്റ്ററി ട്രോഫി! 👑🏆',
      subtitle: 'പരമോന്നത അറബി ഭാഷാ പാണ്ഡിത്യം! അൽ-ഫുറൂഖുൽ ലുഗവിയ്യ, മുശ്തറക് & അള്ദാദ്, ളമീറുൽ ഫസ്‌ൽ-ശഅ്ൻ, നൂനുൽ വിഖായ, ഇസ്മുത്തഫ്ളീൽ, അധിക ജാർ അവ്യയങ്ങൾ & ഉന്നത ഇൽമുൽ ബദീഅ് എന്നിവയടക്കം 74 യൂണിറ്റുകളും നിങ്ങൾ കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u77_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '77-യൂണിറ്റ് സോവറിൻ മാസ്റ്ററി ട്രോഫി! 👑🏆',
      subtitle: 'സാർവ്വഭൗമ അറബി ഭാഷാ പാണ്ഡിത്യം! ഇൽതിഖാഉസ്സാകിനൈനും ഇദ്ഗാം-ഇഫ്കാകും, മഅ്‌നവിയ്യ-ലഫ്ളിയ്യ ഇളാഫത്തും യാഉൽ മുതകല്ലിമും, ഫസ്വാഹത്ത് ന്യൂനതകളും മുഖ്തളൽ ഹാലും അറബി ഗദ്യശൈലികളും അടക്കം 77 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u80_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '80-യൂണിറ്റ് ഡയമണ്ട്-സോവറിൻ മാസ്റ്ററി ട്രോഫി! 👑💎',
      subtitle: 'അറബി ഭാഷാ ശാസ്ത്രത്തിലെ മഹാകിരീടം! നൂൻ-മീം സാകിന & തൻവീൻ-മദ്ദ് ശബ്ദനിയമങ്ങൾ, ക്രമസംഖ്യകളും സംഖ്യാ കിനായകളും ജാർ അക്ഷര സൂക്ഷ്മതകളും, പാഠ്യബന്ധകങ്ങളും ഇസ്തിദ്‌റാക്ക്-തഫ്‌സീൽ-ഇജ്‌മാൽ & ടെക്സ്റ്റ് കൊഹീഷനും അടക്കം 80 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u83_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '83-യൂണിറ്റ് സഫയർ-സോവറിൻ മാസ്റ്ററി ട്രോഫി! 👑💠',
      subtitle: 'അറബി ഉച്ചാരണ-സർഫ്-നഹ്‌വ്-ബലാഗ ശാസ്ത്രങ്ങളിലെ പരമോന്നത വിജയം! മഖാരിജുൽ ഹുറൂഫും തഫ്ഖീം-തർഖീഖ്-ഖൽഖല നിയമങ്ങളും, അപൂർവ്വ മുബാലഗ വസ്‌നുകളും ഇസ്മുൽ മസ്ദറും സമാഈ മസ്ദർ അർത്ഥങ്ങളും, ജാമിദ്-നൂനരൂപമാറ്റ ക്രിയകളും ഹൃദയക്രിയകളിലെ ഇൽഗാഅ്-തഅ്‌ലീഖും അൽ-ഉസ്‌ലൂബുൽ ഹകീമും തജാഹുലുൽ ആരിഫും അടക്കം 83 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u86_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '86-യൂണിറ്റ് എമറാൾഡ്-സോവറിൻ മാസ്റ്ററി ട്രോഫി! 👑💚',
      subtitle: 'അറബി സ്വർഫ്-നിഘണ്ടു-നഹ്‌വ്-ബദീഅ് ശാസ്ത്രങ്ങളിലെ അതുല്യ നേട്ടം! മീസാന്റെ സ്വർഫും ഖൽബ് മകാനിയും അറബി നിഘണ്ടു തിരച്ചിലും ഇശ്തിഖാഖുൽ അക്ബറും, ശർത്ത്വ്-ചോദ്യനാമ ഇഅ്‌റാബും അർള്-തഹ്ളീള്-ജവാബ് അവ്യയങ്ങളും, തജ്‌രീദ്-ലഫ്ഫ് നശ്ർ-മുശാകല-ഇർസ്വാദ്-തള്മീനും ഖത്വ്‌ഉന്നഅ്തും ശബ്ദനാമങ്ങളും ഹികായയും അടക്കം 86 യൂണിറ്റുകളും നിങ്ങൾ പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u89_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '89-യൂണിറ്റ് റോയൽ-കൊബാൾട്ട് മാസ്റ്ററി ട്രോഫി! 👑💙',
      subtitle: 'പവിഴപ്പുറ്റുകളും കണ്ടൽക്കാടുകളും, കൈത്തറി-സെറാമിക് കലയും, സിവിൽ ഡിഫൻസ്-രക്ഷാപ്രവർത്തന എഞ്ചിനീയറിംഗും വഴി ഹുറൂഫുൽ മആനി, ഇഅ്മാലുൽ മസ്ദർ, നായിബ് മഫ്ഊൽ മുത്‌ലഖ്, ഇസ്മുൽ അഫ്ആൽ, മുറക്കബ് മസ്‌ജി, തൻവീനിന്റെ 4 ഇനങ്ങൾ, മഖ്സ്വൂർ-മൻഖൂസ്വ്-മംദൂദ് ദ്വിവചന-ബഹുവചനം, അന്തർലീന ഇഅ്‌റാബ് എന്നിവയടക്കം 89 യൂണിറ്റുകളും നിങ്ങൾ സമ്പൂർണ്ണമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u92_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '92-യൂണിറ്റ് പ്ലാറ്റിനം-ഹൊറൈസൺ മാസ്റ്ററി ട്രോഫി! 👑✨',
      subtitle: 'സ്പെഷ്യാലിറ്റി കോഫി-അറബി ആതിഥ്യവും, കലാത്മക മരപ്പണി-മശ്‌റബിയ്യ-ഊദ് നിർമ്മാണവും, പർവ്വതാരോഹണ-ഗുഹാ പര്യവേക്ഷണവും വഴി അലങ്കാര ഇൽതിഫാത്ത്, كِلَا/كِلْتَا തൗകീദ്, മൂന്ന് ബദലുകൾ, അഞ്ച് സൂക്ഷ്മ മുശ്തഖ്ഖുകൾ, لَوْلَا/أَمَّا/مَهْمَا/حَيْثُمَا ശർത്ത് ഘടനകൾ എന്നിവയടക്കം 92 യൂണിറ്റുകളും നിങ്ങൾ പ്ലാറ്റിനം മാസ്റ്ററിയോടെ കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u95_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '95-യൂണിറ്റ് ഡയമണ്ട്-സെനിത്ത് മാസ്റ്ററി ട്രോഫി! 👑💎',
      subtitle: 'ന്യൂറോസയൻസ്-ഓർമ്മശക്തി നിർമ്മാണവും, ക്ലാസിക്കൽ-ആധുനിക അറബി പ്രഭാഷണ-സംവാദകലയും, ആഗോള മാനുഷിക ദുരിതാശ്വാസ ലോജിസ്റ്റിക്സും വഴി അൽ-ഖസ്‌റ് വൽ-ഹസ്‌റ്, അൽ-ഇശ്തിഗാൽ, അത്തനാസുഅ്, ഖബർ-ഇൻശാഅ് ആലങ്കാരിക ഉദ്ദേശ്യങ്ങൾ എന്നിവയടക്കം 95 യൂണിറ്റുകളും നിങ്ങൾ ഡയമണ്ട്-സെനിത്ത് മാസ്റ്ററിയോടെ കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u98_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '98-യൂണിറ്റ് സോവറിൻ-സഫയർ മാസ്റ്ററി ട്രോഫി! 👑🔷',
      subtitle: 'സുഗന്ധദ്രവ്യ-ഊദ് വാറ്റലും, സമുദ്രാന്തര ഫൈബർ-ക്ലൗഡ് ഡാറ്റാ സെന്ററുകളും, സർക്കുലർ എക്കണോമി-കാർബൺ പിടിച്ചെടുക്കലും വഴി അർത്ഥസൂക്ഷ്മത (دِقَّةُ الْمَعْنَى), നൂതന യുക്തിസംയോജകങ്ങൾ (أَدَوَاتُ الرَّبْطِ), ഉന്നത ഭാഷാ-തദ്ഖീഖും തഹ്‌ദീർ-ഇഗ്‌റാഅ്-ഇഖ്തിസ്വാസ്വ്-മുത്വാബഖയും അടക്കം 98 യൂണിറ്റുകളും നിങ്ങൾ സോവറിൻ-സഫയർ മാസ്റ്ററിയോടെ കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u99_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '99-യൂണിറ്റ് വാഗ്‌ധോരണി & സാഹിത്യ പൈതൃക ട്രോഫി! 👑📜',
      subtitle: 'ക്ലാസിക്കൽ-ആധുനിക അറബി പ്രഭാഷണകല, സാഹിത്യ സദസ്സുകൾ, പൈതൃക കയ്യെഴുത്തുപ്രതികൾ എന്നിവയിലൂടെ ഇൽതിഫാത്ത്, തള്‌മീൻ, ഈജാസ്-ഇത്വ്നാബ്, ബറാഅത്തുൽ ഇസ്തിഹ്‌ലാൽ, ഹുസ്നുൽ ഖിതാം എന്നിവയിൽ നിങ്ങൾ തികഞ്ഞ പ്രാവീണ്യം നേടിയിരിക്കുന്നു!',
      emoji: '👑',
    };
  }

  if (lessonId === 'u100_n7') {
    return {
      mode: 'lesson',
      variant: 'standard',
      lessonId,
      targetUnitIndex: null,
      score,
      totalQuestions,
      earnedXp: xpReward ?? LESSON_XP_REWARD,
      unlockedUpToUnitIndex: null,
      title: '100-യൂണിറ്റ് സമ്പൂർണ്ണ ഗ്രാൻഡ് ഫിനാലെ ചാമ്പ്യൻ! 🏆✨',
      subtitle: 'അഭിനന്ദനങ്ങൾ! അലിഫ്-ബാ മുതൽ ആഗോള വിജ്ഞാനം, ഭാവി നവീകരണം, നാഗരിക സംവാദം വരെയുള്ള 100 യൂണിറ്റുകളും നഹ്‌വ്, സ്വറഫ്, ബലാഗ എന്നീ ത്രിസ്തംഭ പ്രാവീണ്യത്തോടെ നിങ്ങൾ വിജയകരമായി കീഴടക്കിയിരിക്കുന്നു!',
      emoji: '🏆',
    };
  }

  return {
    mode: 'lesson',
    variant: 'standard',
    lessonId,
    targetUnitIndex: null,
    score,
    totalQuestions,
    earnedXp: xpReward ?? LESSON_XP_REWARD,
    unlockedUpToUnitIndex: null,
    title: 'പാഠം പൂർത്തിയായി!',
    subtitle: 'മികച്ച പ്രകടനം! അടുത്ത പാഠം അൺലോക്ക് ആയിരിക്കുന്നു.',
    emoji: '🎉',
  };
}

export function applySessionResult(
  user: UserState,
  result: SessionResult,
  units: Unit[] = UNITS
): UserState {
  let completedLessons = [...user.completedLessons];
  const legendaryLessons = [...(user.legendaryLessons ?? [])];

  if (result.mode === 'lesson' && result.lessonId) {
    if (!completedLessons.includes(result.lessonId)) {
      completedLessons.push(result.lessonId);
    }
    if (result.markLegendary && !legendaryLessons.includes(result.lessonId)) {
      legendaryLessons.push(result.lessonId);
    }
  } else if (result.unlockedUpToUnitIndex !== null) {
    completedLessons = unlockLessonsUpToUnit(
      completedLessons,
      result.unlockedUpToUnitIndex,
      units
    );
  }

  return {
    ...user,
    xp: user.xp + result.earnedXp,
    completedLessons,
    legendaryLessons,
  };
}

export function computeStreakUpdate(
  state: Pick<UserState, 'streak' | 'hearts' | 'lastActiveDate'>,
  now: Date = new Date()
): { streak: number; hearts: number; lastActiveDate: string; changed: boolean } {
  const today = now.toDateString();
  if (state.lastActiveDate === today) {
    return {
      streak: state.streak,
      hearts: state.hearts,
      lastActiveDate: state.lastActiveDate,
      changed: false,
    };
  }

  const yesterday = new Date(now.getTime() - 86_400_000).toDateString();
  const nextStreak = state.lastActiveDate === yesterday ? state.streak + 1 : 1;

  return {
    streak: nextStreak,
    hearts: MAX_HEARTS,
    lastActiveDate: today,
    changed: true,
  };
}

export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Determines whether the Arabic prompt card (word + audio + transliteration)
 * should be displayed above the options.
 *
 * - Always shown for `listen` questions.
 * - For `mcq`, shown ONLY when translating FROM Arabic TO Malayalam (or when
 *   the prompt's Arabic text is not the target answer itself). Never shown when
 *   the question asks the user to pick the matching Arabic word from Malayalam.
 * - For `wordbank`, shown ONLY when translating FROM Arabic TO Malayalam
 *   (`!isArabicWords`), never when building an Arabic sentence from Malayalam.
 */
export function shouldShowArabicPromptCard(question: LessonQuestion): boolean {
  if (
    question.type === 'dictation' ||
    question.type === 'speak' ||
    question.type === 'roleplay_choice' ||
    question.type === 'drum_cloze' ||
    question.type === 'read_respond' ||
    question.type === 'context_cloze' ||
    question.type === 'irab_fix' ||
    question.type === 'sentence_transform' ||
    question.type === 'syntax_slot' ||
    question.type === 'root_forge' ||
    question.type === 'sentence_bridge' ||
    question.type === 'harakat_spotter' ||
    question.type === 'dialogue_reply' ||
    question.type === 'nuance_arena' ||
    question.type === 'logic_linker' ||
    question.type === 'error_radar' ||
    question.type === 'rapid_inference' ||
    isPodcastQuestion(question)
  ) {
    return false;
  }
  if (!('arabic' in question) || !question.arabic) {
    return false;
  }
  if (question.type === 'listen') {
    return true;
  }
  if (question.type === 'wordbank') {
    return !question.isArabicWords;
  }
  if (question.type === 'mcq') {
    if (question.isArabicOption) {
      // Allow Arabic prompt card only when it is a source word (e.g. opposite color)
      // and NOT the correct answer or one of the Arabic options.
      const normalizedArabic = question.arabic.trim();
      if (
        question.answer.trim() === normalizedArabic ||
        question.options.some((opt) => opt.trim() === normalizedArabic)
      ) {
        return false;
      }
    }
    return true;
  }
  return false;
}

export function shuffleArray<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function prepareSessionQuestions(
  rawQuestions: readonly LessonQuestion[],
  rng: () => number = Math.random
): LessonQuestion[] {
  return rawQuestions.map((q) => {
    if (
      (q.type === 'mcq' ||
        q.type === 'listen' ||
        q.type === 'fill_blank' ||
        q.type === 'drum_cloze' ||
        q.type === 'read_respond' ||
        q.type === 'radio_mcq' ||
        q.type === 'context_cloze' ||
        q.type === 'sentence_transform' ||
        q.type === 'dialogue_reply' ||
        q.type === 'nuance_arena' ||
        q.type === 'rapid_inference') &&
      Array.isArray(q.options)
    ) {
      return {
        ...q,
        options: shuffleArray(q.options, rng),
      };
    }
    if ((q.type === 'irab_fix' || q.type === 'harakat_spotter') && Array.isArray(q.choices)) {
      return {
        ...q,
        choices: shuffleArray(q.choices, rng),
      };
    }
    if (q.type === 'error_radar' && Array.isArray(q.corrections)) {
      return {
        ...q,
        corrections: shuffleArray(q.corrections, rng),
      };
    }
    if (q.type === 'logic_linker') {
      return {
        ...q,
        connectors: shuffleArray(q.connectors, rng),
        endingChoices: shuffleArray(q.endingChoices, rng),
      };
    }
    if (q.type === 'syntax_slot' && Array.isArray(q.tagPool)) {
      return {
        ...q,
        tagPool: shuffleArray(q.tagPool, rng),
      };
    }
    if (q.type === 'root_forge') {
      return {
        ...q,
        roots: shuffleArray(q.roots, rng),
        patterns: shuffleArray(q.patterns, rng),
      };
    }
    if (q.type === 'roleplay_choice' && Array.isArray(q.options)) {
      return {
        ...q,
        options: shuffleArray(q.options, rng),
      };
    }
    if (q.type === 'radio_select3' && Array.isArray(q.words)) {
      return {
        ...q,
        words: shuffleArray(q.words, rng),
      };
    }
    return { ...q };
  });
}

export const ALL_QUESTION_TYPES: readonly LessonQuestion['type'][] = [
  'mcq',
  'listen',
  'pairs',
  'wordbank',
  'fill_blank',
] as const;

export function resolveLessonTargetCount(lesson: Pick<Lesson, 'nodeType'>): number {
  if (lesson.nodeType === 'roleplay_cloze') {
    return 6;
  }
  if (lesson.nodeType === 'trophy' || lesson.nodeType === 'listening' || lesson.nodeType === 'hard') {
    return 12;
  }
  if (
    lesson.nodeType === 'dialogue' ||
    lesson.nodeType === 'story' ||
    lesson.nodeType === 'practice' ||
    lesson.nodeType === 'wordbank'
  ) {
    return 11;
  }
  return 10;
}

export function normalizeArabicSentenceKey(raw?: string | null): string {
  const cleaned = String(raw ?? '')
    .normalize('NFC')
    .replace(/[\u200B-\u200F\uFEFF\u0640]/g, '')
    .replace(/[؟?!.,،؛:«»"'()[\]{}\-–—…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || !/[\u0600-\u06FF]/.test(cleaned)) return '';

  const noHarakat = cleaned
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

  // Preserve Harakat distinction for single-letter Harakat drills (e.g. بَ vs بِ vs بُ in Units 1-4)
  const bareLetters = (noHarakat.match(/[\u0621-\u064A]/g) ?? []).length;
  return bareLetters <= 1 ? cleaned : noHarakat;
}

export function getQuestionArabicSourceKey(
  q: LessonQuestion & { targetArabic?: string }
): string {
  if (!q) return '';
  if (typeof q.targetArabic === 'string' && q.targetArabic.trim()) {
    const k = normalizeArabicSentenceKey(q.targetArabic);
    if (k) return k;
  }
  if (q.type === 'fill_blank' || q.type === 'drum_cloze') {
    return normalizeArabicSentenceKey(buildFilledSentence(q.sentence, q.answer));
  }
  if (q.type === 'roleplay_choice') {
    return normalizeArabicSentenceKey(q.tariqAr);
  }
  if (q.type === 'read_respond') {
    return normalizeArabicSentenceKey(q.paragraphAr);
  }
  if (q.type === 'context_cloze') {
    return normalizeArabicSentenceKey(
      q.templateAr.replace('[1]', q.blanks[0].answer).replace('[2]', q.blanks[1].answer)
    );
  }
  if (q.type === 'irab_fix') {
    const fixed = q.tokens.map((t, i) => (i === q.errorIndex ? q.answer : t)).join(' ');
    return normalizeArabicSentenceKey(fixed);
  }
  if (q.type === 'sentence_transform') {
    return normalizeArabicSentenceKey(q.answer || q.sourceAr);
  }
  if (q.type === 'syntax_slot') {
    return normalizeArabicSentenceKey(q.rows.map((r) => r.triggerAr).join(' '));
  }
  if (q.type === 'root_forge') {
    return normalizeArabicSentenceKey(q.resultAr);
  }
  if (q.type === 'sentence_bridge') {
    return normalizeArabicSentenceKey(q.slots.map((s) => s.expectedWord).join(' '));
  }
  if (q.type === 'harakat_spotter') {
    const solved = q.tokens.map((t, i) => (i === q.targetIndex ? q.answer : t)).join(' ');
    return normalizeArabicSentenceKey(solved);
  }
  if (q.type === 'dialogue_reply') {
    return normalizeArabicSentenceKey(q.incomingAr);
  }
  if (q.type === 'nuance_arena') {
    return normalizeArabicSentenceKey(q.sentenceAr.replace(/_{2,}/g, q.answer));
  }
  if (q.type === 'logic_linker') {
    return normalizeArabicSentenceKey(
      `${q.clauseAAr} ${q.correctConnector} ${q.clauseBAr.replace(/_{2,}/g, q.correctEnding)}`
    );
  }
  if (q.type === 'error_radar') {
    const fixed = q.segments.map((seg, i) => (i === q.errorIndex ? q.answer : seg)).join(' ');
    return normalizeArabicSentenceKey(fixed);
  }
  if (q.type === 'rapid_inference') {
    return normalizeArabicSentenceKey(q.snippetAr);
  }
  if (q.type === 'listen' || q.type === 'dictation' || q.type === 'speak') {
    return normalizeArabicSentenceKey(q.arabic);
  }
  if (q.type === 'radio_tf' || q.type === 'radio_select3' || q.type === 'radio_mcq') {
    return normalizeArabicSentenceKey(q.arabic || q.transcriptAr);
  }
  if (q.type === 'wordbank') {
    if (q.arabic && /[\u0600-\u06FF]/.test(q.arabic)) {
      return normalizeArabicSentenceKey(q.arabic);
    }
    if (Array.isArray(q.answer)) {
      const joined = q.answer.join(' ');
      if (/[\u0600-\u06FF]/.test(joined)) {
        return normalizeArabicSentenceKey(joined);
      }
    }
    const promptAr = q.prompt.match(/[\u0600-\u06FF][\u0600-\u06FF\s\u064B-\u065F\u0670]*/);
    return promptAr ? normalizeArabicSentenceKey(promptAr[0]) : '';
  }
  if (q.type === 'mcq') {
    if (q.arabic && /[\u0600-\u06FF]/.test(q.arabic)) {
      return normalizeArabicSentenceKey(q.arabic);
    }
    if (q.answer && /[\u0600-\u06FF]/.test(q.answer)) {
      const strippedParens = q.answer.replace(/\([^)]*\)/g, ' ');
      const k = normalizeArabicSentenceKey(strippedParens);
      if (k) return k;
    }
    const promptAr = q.prompt.match(/[\u0600-\u06FF][\u0600-\u06FF\s\u064B-\u065F\u0670]*/);
    return promptAr ? normalizeArabicSentenceKey(promptAr[0]) : '';
  }
  if (q.type === 'pairs' || q.type === 'audio_pairs') {
    const items = q.pairs
      .map((p) => normalizeArabicSentenceKey(p.ar))
      .filter(Boolean)
      .sort();
    return items.length > 0 ? `pairs:${items.join('|')}` : '';
  }
  return '';
}

function areSimilarFormats(a: LessonQuestion['type'], b: LessonQuestion['type']): boolean {
  if (a === b) return true;
  if ((a === 'pairs' || a === 'audio_pairs') && (b === 'pairs' || b === 'audio_pairs')) {
    return true;
  }
  return false;
}

export function interleaveDistinctQuestionTypes(
  questions: readonly LessonQuestion[],
  rng: () => number = Math.random,
  anchorFirst = false
): LessonQuestion[] {
  if (questions.length <= 1) return [...questions];

  const ordered: LessonQuestion[] = [];
  const pool = anchorFirst ? questions.slice(1) : [...questions];
  if (anchorFirst) {
    ordered.push(questions[0]);
  }

  const buckets = new Map<LessonQuestion['type'], LessonQuestion[]>();
  for (const q of pool) {
    const list = buckets.get(q.type) ?? [];
    list.push(q);
    buckets.set(q.type, list);
  }

  while (ordered.length < questions.length) {
    const prevType = ordered.length > 0 ? ordered[ordered.length - 1].type : null;
    const nonEmptyTypes = Array.from(buckets.entries())
      .filter(([, list]) => list.length > 0)
      .sort((a, b) => {
        if (b[1].length !== a[1].length) return b[1].length - a[1].length;
        return rng() - 0.5;
      });

    if (nonEmptyTypes.length === 0) break;

    const chosenEntry =
      (prevType
        ? nonEmptyTypes.find(([t]) => !areSimilarFormats(t, prevType)) ??
          nonEmptyTypes.find(([t]) => t !== prevType)
        : nonEmptyTypes[0]) ?? nonEmptyTypes[0];

    const nextQ = chosenEntry[1].shift();
    if (nextQ) {
      ordered.push(nextQ);
    }
  }

  return ordered;
}

function insertWithoutAdjacentSameType(
  ordered: LessonQuestion[],
  item: LessonQuestion,
  preferredIndex: number
): void {
  const clamped = Math.max(0, Math.min(preferredIndex, ordered.length));
  const fitsStrictly = (idx: number): boolean => {
    const prevOk = idx === 0 || !areSimilarFormats(ordered[idx - 1].type, item.type);
    const nextOk = idx === ordered.length || !areSimilarFormats(ordered[idx].type, item.type);
    return prevOk && nextOk;
  };
  const fitsExact = (idx: number): boolean => {
    const prevOk = idx === 0 || ordered[idx - 1].type !== item.type;
    const nextOk = idx === ordered.length || ordered[idx].type !== item.type;
    return prevOk && nextOk;
  };

  for (const predicate of [fitsStrictly, fitsExact]) {
    for (let offset = 0; offset <= ordered.length; offset++) {
      const candidates =
        offset === 0 ? [clamped] : [clamped + offset, clamped - offset];
      for (const idx of candidates) {
        if (idx >= 0 && idx <= ordered.length && predicate(idx)) {
          ordered.splice(idx, 0, item);
          return;
        }
      }
    }
  }

  ordered.splice(clamped, 0, item);
}

export function deduplicateSessionQuestions(
  questions: readonly LessonQuestion[],
  rng: () => number = Math.random
): LessonQuestion[] {
  const seen = new Set<string>();
  const usedSentences = new Set<string>();
  const unique: LessonQuestion[] = [];

  for (const q of questions) {
    const fp = getQuestionFingerprint(q);
    if (seen.has(fp)) continue;
    const arKey = getQuestionArabicSourceKey(q);
    if (arKey && usedSentences.has(arKey)) continue;
    seen.add(fp);
    if (arKey) usedSentences.add(arKey);
    unique.push(q);
  }

  return interleaveDistinctQuestionTypes(unique, rng, false);
}

export function getQuestionFingerprint(q: LessonQuestion): string {
  const norm = (s?: string) => normalizeWordBankText(s ?? '').toLowerCase();
  if (q.type === 'mcq') {
    return `mcq|${norm(q.prompt)}|${norm(q.arabic)}|${norm(q.answer)}`;
  }
  if (q.type === 'listen') {
    return `listen|${norm(q.arabic)}|${norm(q.answer)}`;
  }
  if (q.type === 'wordbank') {
    return `wordbank|${norm(q.arabic || q.prompt)}|${norm(q.answer.join(' '))}`;
  }
  if (q.type === 'fill_blank') {
    return `fill_blank|${norm(q.sentence)}|${norm(q.answer)}`;
  }
  if (q.type === 'drum_cloze') {
    return `drum_cloze|${norm(q.sentence)}|${norm(q.answer)}`;
  }
  if (q.type === 'roleplay_choice') {
    return `roleplay_choice|${norm(q.tariqAr)}|${norm(q.answer)}`;
  }
  if (q.type === 'read_respond') {
    return `read_respond|${norm(q.paragraphAr)}|${norm(q.answer)}`;
  }
  if (q.type === 'dictation') {
    return `dictation|${normalizeArabicDictation(q.arabic)}`;
  }
  if (q.type === 'speak') {
    return `speak|${normalizeArabicSpeech(q.arabic)}`;
  }
  if (q.type === 'radio_tf') {
    return `radio_tf|${norm(q.arabic)}|${norm(q.statementMl)}|${String(q.answer)}`;
  }
  if (q.type === 'radio_select3') {
    const ansSig = [...q.answers].map((a) => norm(a)).sort().join(',');
    return `radio_select3|${norm(q.arabic)}|${ansSig}`;
  }
  if (q.type === 'radio_mcq') {
    return `radio_mcq|${norm(q.arabic)}|${norm(q.answer)}`;
  }
  if (q.type === 'context_cloze') {
    return `context_cloze|${norm(q.templateAr)}|${norm(q.blanks[0].answer)}|${norm(q.blanks[1].answer)}`;
  }
  if (q.type === 'irab_fix') {
    return `irab_fix|${norm(q.tokens.join(' '))}|${q.errorIndex}|${norm(q.answer)}`;
  }
  if (q.type === 'sentence_transform') {
    return `sentence_transform|${norm(q.sourceAr)}|${norm(q.answer)}`;
  }
  if (q.type === 'syntax_slot') {
    const rowSig = q.rows.map((r) => `${norm(r.triggerAr)}:${norm(r.expectedTag)}`).join('|');
    return `syntax_slot|${rowSig}`;
  }
  if (q.type === 'root_forge') {
    return `root_forge|${norm(q.correctRoot)}|${norm(q.correctPattern)}|${norm(q.resultAr)}`;
  }
  if (q.type === 'sentence_bridge') {
    return `sentence_bridge|${norm(q.slots.map((s) => s.expectedWord).join(' '))}`;
  }
  if (q.type === 'harakat_spotter') {
    return `harakat_spotter|${norm(q.tokens.join(' '))}|${q.targetIndex}|${norm(q.answer)}`;
  }
  if (q.type === 'dialogue_reply') {
    return `dialogue_reply|${norm(q.incomingAr)}|${norm(q.answer)}`;
  }
  if (q.type === 'nuance_arena') {
    return `nuance_arena|${norm(q.sentenceAr)}|${norm(q.answer)}`;
  }
  if (q.type === 'logic_linker') {
    return `logic_linker|${norm(q.clauseAAr)}|${norm(q.correctConnector)}|${norm(q.correctEnding)}`;
  }
  if (q.type === 'error_radar') {
    return `error_radar|${norm(q.segments.join(' '))}|${q.errorIndex}|${norm(q.answer)}`;
  }
  if (q.type === 'rapid_inference') {
    return `rapid_inference|${norm(q.snippetAr)}|${norm(q.answer)}`;
  }
  const pairSig = q.pairs
    .map((p) => norm(p.ar))
    .sort()
    .join(',');
  return `${q.type}|${pairSig}`;
}

interface VocabEntry {
  ar: string;
  tr: string;
  ml: string;
}

function collectUnitVocabPool(unit: Unit): VocabEntry[] {
  const seenAr = new Set<string>();
  const seenMl = new Set<string>();
  const clean: VocabEntry[] = [];

  const disallowSingleLetter = unit.number > ALPHABET_MAX_UNIT_NUMBER;
  const pushEntry = (ar: string, tr: string, ml: string) => {
    const cleanAr = ar.trim();
    const cleanMl = ml.trim();
    if (!cleanAr || !cleanMl) return;
    // Skip compound comparison rows (with arrows or slashes) for cleaner single-answer MCQs
    if (/[→\/]/.test(cleanAr)) return;
    if (disallowSingleLetter && countBareArabicLetters(cleanAr) < 2) return;
    const arKey = normalizeWordBankText(cleanAr);
    const mlKey = cleanMl.toLowerCase();
    if (!arKey || seenAr.has(arKey) || seenMl.has(mlKey)) return;
    seenAr.add(arKey);
    seenMl.add(mlKey);
    clean.push({ ar: cleanAr, tr: (tr || '').trim(), ml: cleanMl });
  };

  for (const g of unit.guidebook ?? []) {
    pushEntry(g.ar, g.tr, g.ml);
  }
  for (const l of unit.lessons) {
    for (const q of l.questions) {
      if (isPairsQuestion(q)) {
        for (const p of q.pairs) {
          pushEntry(p.ar, p.tr ?? '', p.ml);
        }
      }
    }
  }
  return clean;
}

function generateDynamicUnitQuestions(
  unit: Unit,
  rng: () => number
): LessonQuestion[] {
  const vocab = shuffleArray(collectUnitVocabPool(unit), rng);
  if (vocab.length < 4) return [];

  const generated: LessonQuestion[] = [];
  const allArabicWords = vocab
    .flatMap((v) => v.ar.split(/\s+/))
    .map((w) => w.trim())
    .filter((w) => w.length > 0 && /[\u0600-\u06FF]/.test(w));

  // 1. Arabic -> Malayalam MCQs & Malayalam -> Arabic MCQs (zero prompt spoilage)
  for (let i = 0; i < vocab.length; i++) {
    const target = vocab[i];
    const distractors = shuffleArray(
      vocab.filter((_, idx) => idx !== i),
      rng
    ).slice(0, 3);
    if (distractors.length < 3) continue;

    // Arabic -> Malayalam MCQ
    generated.push({
      type: 'mcq',
      prompt: 'ഈ അറബി പ്രയോഗത്തിന്റെ ശരിയായ മലയാളം അർത്ഥം ഏതാണ്?',
      arabic: target.ar,
      translit: target.tr || undefined,
      options: [target.ml, ...distractors.map((d) => d.ml)],
      answer: target.ml,
    });

    // Malayalam -> Arabic MCQ (NO arabic/translit field on prompt card!)
    const optTranslits: Record<string, string> = {};
    const arChoices = [target, ...distractors];
    for (const item of arChoices) {
      if (item.tr) optTranslits[item.ar] = item.tr;
    }
    generated.push({
      type: 'mcq',
      prompt: `'${target.ml}' എന്നതിന്റെ ശരിയായ അറബി രൂപം ഏതാണ്?`,
      options: arChoices.map((c) => c.ar),
      isArabicOption: true,
      optionTranslits: Object.keys(optTranslits).length > 0 ? optTranslits : undefined,
      answer: target.ar,
    });

    // Listen & Choose
    generated.push({
      type: 'listen',
      prompt: 'ശബ്ദം കേട്ട് ശരിയായ മലയാളം അർത്ഥം തിരഞ്ഞെടുക്കുക',
      arabic: target.ar,
      translit: target.tr || undefined,
      options: [target.ml, ...distractors.map((d) => d.ml)],
      answer: target.ml,
    });

    // Dynamic Word Bank for 2-5 word Arabic phrases
    const words = target.ar.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 5) {
      const normalizedSet = new Set(words.map((w) => normalizeWordBankText(w)));
      const extraDistractor = shuffleArray(allArabicWords, rng).find(
        (w) => !normalizedSet.has(normalizeWordBankText(w))
      );
      const wbWords = extraDistractor ? [...words, extraDistractor] : [...words];
      generated.push({
        type: 'wordbank',
        prompt: `'${target.ml}' എന്ന് അറബിയിൽ ക്രമീകരിക്കുക`,
        words: wbWords,
        isArabicWords: true,
        answer: words,
      });
    }
  }

  // 2. Dynamic Matching Pairs (sets of 4 distinct unit items)
  if (vocab.length >= 4) {
    generated.push({
      type: 'pairs',
      prompt: 'ഈ യൂണിറ്റിലെ വാക്കുകളും അർത്ഥങ്ങളും യോജിപ്പിക്കുക',
      pairs: vocab.slice(0, 4).map((v) => ({
        ar: v.ar,
        tr: v.tr || undefined,
        ml: v.ml,
      })),
    });
    if (vocab.length >= 8) {
      generated.push({
        type: 'pairs',
        prompt: 'കൂടുതൽ അറബി പ്രയോഗങ്ങൾ അർത്ഥവുമായി യോജിപ്പിക്കുക',
        pairs: vocab.slice(4, 8).map((v) => ({
          ar: v.ar,
          tr: v.tr || undefined,
          ml: v.ml,
        })),
      });
    }
  }

  // 3. Dynamic Audio-Only Dictation ("Type What You Hear") questions
  const dictationCandidates = collectUnitDictationPool(unit);
  const shuffledDictation = shuffleArray(dictationCandidates, rng);
  shuffledDictation.forEach((entry, idx) => {
    generated.push({
      type: 'dictation',
      prompt: 'ശബ്ദം കേട്ട് അറബിയിൽ ടൈപ്പ് ചെയ്യുക',
      arabic: entry.ar,
      translit: entry.tr || undefined,
      meaningMl: entry.ml,
      avatar: idx % 2 === 0 ? '🧕' : '👳‍♂️',
    });
  });

  // 4. Dynamic Speaking ("Read Aloud") questions — EXCLUSIVELY Units 20 to 35
  if (unit.number >= SPEAK_MIN_UNIT_NUMBER) {
    const speakCandidates = shuffleArray(collectUnitSpeakPool(unit), rng);
    speakCandidates.forEach((entry, idx) => {
      generated.push({
        type: 'speak',
        prompt: 'കേട്ട ശേഷം ഉറക്കെ വായിക്കുക',
        arabic: entry.ar,
        translit: entry.tr || undefined,
        meaningMl: entry.ml,
        avatar: idx % 2 === 0 ? '🧕' : '👳‍♂️',
      });
    });
  }

  // 5. Duolingo-style "Read and respond" multi-sentence paragraph comprehension —
  //    Gradual in Units 11-15 (2 short sentences) and core in Units 16-35 (2-3 line rich paragraphs)
  if (unit.number >= READ_RESPOND_GRADUAL_MIN_UNIT) {
    const readRespondPool = shuffleArray(getUnitReadRespondQuestions(unit.id), rng);
    for (const item of readRespondPool) {
      generated.push(item);
    }
  }

  return generated;
}

function collectUnitSpeakPool(unit: Unit): VocabEntry[] {
  const seen = new Set<string>();
  const sentences: VocabEntry[] = [];
  const singleWords: VocabEntry[] = [];

  const pushCandidate = (ar: string, tr: string, ml: string) => {
    const cleanAr = String(ar ?? '').trim();
    const cleanMl = String(ml ?? '').trim();
    if (!cleanAr || !cleanMl) return;
    if (/[_→\/]/.test(cleanAr)) return;
    if (/[\u0D00-\u0D7F]/.test(cleanAr)) return;
    if (!/[\u0621-\u064A]/.test(cleanAr)) return;

    const normKey = normalizeArabicSpeech(cleanAr);
    if (!normKey || seen.has(normKey)) return;
    const wordCount = normKey.split(/\s+/).filter(Boolean).length;
    if (wordCount < 1 || wordCount > 7) return;
    seen.add(normKey);

    const entry: VocabEntry = { ar: cleanAr, tr: String(tr ?? '').trim(), ml: cleanMl };
    if (wordCount >= 2) {
      sentences.push(entry);
    } else {
      singleWords.push(entry);
    }
  };

  for (const g of unit.guidebook ?? []) {
    pushCandidate(g.ar, g.tr, g.ml);
  }
  for (const l of unit.lessons) {
    if (l.nodeType === 'chest' || l.nodeType === 'video_call') continue;
    if (l.story) {
      for (const step of l.story.steps) {
        if (step.kind === 'line') {
          pushCandidate(step.ar, step.tr, step.ml);
        }
      }
    }
    for (const q of l.questions) {
      if (isPairsQuestion(q)) {
        for (const p of q.pairs) {
          pushCandidate(p.ar, p.tr ?? '', p.ml);
        }
      } else if ((q.type === 'mcq' || q.type === 'listen') && q.arabic && !q.isArabicOption) {
        pushCandidate(q.arabic, q.translit ?? '', q.answer);
      } else if (q.type === 'fill_blank' && q.sentence && q.answer && q.hintMl) {
        pushCandidate(buildFilledSentence(q.sentence, q.answer), '', q.hintMl);
      }
    }
  }

  return sentences.length >= 4 ? sentences : [...sentences, ...singleWords];
}

function collectUnitDictationPool(unit: Unit): VocabEntry[] {
  const seen = new Set<string>();
  const multiLetter: VocabEntry[] = [];
  const singleLetter: VocabEntry[] = [];

  const pushCandidate = (ar: string, tr: string, ml: string) => {
    const cleanAr = String(ar ?? '').trim();
    const cleanMl = String(ml ?? '').trim();
    if (!cleanAr || !cleanMl) return;
    if (/[_→\/]/.test(cleanAr)) return;
    if (/[\u0D00-\u0D7F]/.test(cleanAr)) return;
    if (!/[\u0621-\u064A]/.test(cleanAr)) return;

    const normKey = normalizeArabicDictation(cleanAr);
    if (!normKey || seen.has(normKey)) return;
    const wordCount = normKey.split(/\s+/).filter(Boolean).length;
    if (wordCount < 1 || wordCount > 4) return;
    seen.add(normKey);

    const entry: VocabEntry = { ar: cleanAr, tr: String(tr ?? '').trim(), ml: cleanMl };
    const bareLetters = normKey.replace(/\s+/g, '');
    if (bareLetters.length >= 2) {
      multiLetter.push(entry);
    } else {
      singleLetter.push(entry);
    }
  };

  for (const g of unit.guidebook ?? []) {
    pushCandidate(g.ar, g.tr, g.ml);
  }
  for (const l of unit.lessons) {
    if (l.nodeType === 'chest' || l.nodeType === 'video_call') continue;
    for (const q of l.questions) {
      if (isPairsQuestion(q)) {
        for (const p of q.pairs) {
          pushCandidate(p.ar, p.tr ?? '', p.ml);
        }
      } else if ((q.type === 'mcq' || q.type === 'listen') && q.arabic && !q.isArabicOption) {
        pushCandidate(q.arabic, q.translit ?? '', q.answer);
      } else if (q.type === 'fill_blank' && q.sentence && q.answer && q.hintMl) {
        pushCandidate(buildFilledSentence(q.sentence, q.answer), '', q.hintMl);
      }
    }
  }

  if (unit.number > ALPHABET_MAX_UNIT_NUMBER) {
    return multiLetter;
  }
  return multiLetter.length >= 3 ? multiLetter : [...multiLetter, ...singleLetter];
}

/**
 * Builds a full Duolingo-grade 10-12 question lesson session:
 * - Combines all handcrafted questions for the node with same-unit reinforcement
 *   questions (other unit nodes + dynamically generated unit vocab/grammar questions)
 *   and up to 2 Spaced-Repetition review questions from earlier completed units.
 * - Guarantees 10-12 questions (12 for Unit Mastery Trophy nodes).
 * - Guarantees zero duplicate questions within the session.
 * - Guarantees a balanced mix across all 5 question types (mcq, listen, pairs, wordbank, fill_blank).
 * - Applies Fisher-Yates option shuffling while preserving exact answer matching.
 */
export function buildLessonSessionQuestions(
  lesson: Lesson,
  completedLessons: readonly string[] = [],
  units: readonly Unit[] = UNITS,
  rng: () => number = Math.random
): LessonQuestion[] {
  const targetCount = resolveLessonTargetCount(lesson);
  const unitIndex = units.findIndex((u) => u.lessons.some((l) => l.id === lesson.id));
  const unit = unitIndex >= 0 ? units[unitIndex] : null;

  const seen = new Set<string>();
  const usedSentences = new Set<string>();
  const cloneQ = (q: LessonQuestion): LessonQuestion =>
    JSON.parse(JSON.stringify(q)) as LessonQuestion;

  // Preserve full 15-exercise handcrafted lessons intact for Units 51–55 (or any 14+ handcrafted lesson)
  if ((unit && unit.number >= 51) || lesson.questions.length >= 14) {
    return prepareSessionQuestions(lesson.questions.map(cloneQ), rng);
  }

  const disallowBasicAlphabet = Boolean(unit && unit.number > ALPHABET_MAX_UNIT_NUMBER);

  const canAccept = (q: LessonQuestion): boolean => {
    if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) return false;
    const fp = getQuestionFingerprint(q);
    if (seen.has(fp)) return false;
    const arKey = getQuestionArabicSourceKey(q);
    if (arKey && usedSentences.has(arKey)) return false;
    return true;
  };

  const tryAccept = (
    list: LessonQuestion[],
    q: LessonQuestion,
    markSpacedRepetition = false
  ): boolean => {
    if (!canAccept(q)) return false;
    const fp = getQuestionFingerprint(q);
    const arKey = getQuestionArabicSourceKey(q);
    seen.add(fp);
    if (arKey) usedSentences.add(arKey);
    const copy = cloneQ(q);
    delete copy.isReview;
    if (markSpacedRepetition) {
      copy.isSpacedRepetition = true;
    } else {
      delete copy.isSpacedRepetition;
    }
    list.push(copy);
    return true;
  };

  const releaseAccepted = (q: LessonQuestion): void => {
    seen.delete(getQuestionFingerprint(q));
    const arKey = getQuestionArabicSourceKey(q);
    if (arKey) usedSentences.delete(arKey);
  };

  // 1. Handcrafted questions for the active node
  const handcrafted: LessonQuestion[] = [];
  for (const q of lesson.questions) {
    if (handcrafted.length >= targetCount) break;
    tryAccept(handcrafted, q, false);
  }

  // Dedicated Roleplay & Cloze node: strictly return its alternating roleplay_choice & drum_cloze set (zero duplicates)
  if (lesson.nodeType === 'roleplay_cloze') {
    return prepareSessionQuestions(handcrafted, rng);
  }

  // 2. Spaced-Repetition pool: up to 2 review questions from earlier completed units
  //    Starting from Unit 6 onward, sample strictly from Units 5..N-1; in Unit 5, review Units 2-4 (skipping Unit 1).
  //    Never allow basic Alphabet/Harakat questions from Unit 5 onward.
  const spacedRepetition: LessonQuestion[] = [];
  const minSrUnitIndex =
    unit && unit.number >= ALPHABET_MAX_UNIT_NUMBER + 2
      ? ALPHABET_MAX_UNIT_NUMBER
      : disallowBasicAlphabet
        ? 1
        : 0;
  if (unitIndex > minSrUnitIndex && completedLessons.length > 0) {
    const completedSet = new Set(completedLessons);
    const earlierPool: LessonQuestion[] = [];
    for (let i = minSrUnitIndex; i < unitIndex; i++) {
      const earlierUnit = units[i];
      const hasCompletedInUnit = earlierUnit.lessons.some((l) => completedSet.has(l.id));
      if (!hasCompletedInUnit) continue;
      for (const l of earlierUnit.lessons) {
        if (
          l.nodeType === 'chest' ||
          l.nodeType === 'video_call' ||
          l.nodeType === 'roleplay_cloze' ||
          l.questions.length === 0
        ) {
          continue;
        }
        for (const q of l.questions) {
          if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
          earlierPool.push(q);
        }
      }
    }
    const shuffledEarlier = shuffleArray(earlierPool, rng);
    const srTarget = Math.min(2, Math.max(0, targetCount - handcrafted.length));
    // Prefer non-pairs first for crisp recall, fall back to any earlier question
    const preferredEarlier = [
      ...shuffledEarlier.filter((q) => !isPairsQuestion(q)),
      ...shuffledEarlier.filter((q) => isPairsQuestion(q)),
    ];
    for (const q of preferredEarlier) {
      if (spacedRepetition.length >= srTarget) break;
      tryAccept(spacedRepetition, q, true);
    }
  }

  // 3. Same-unit reinforcement pool (unused handcrafted questions from sibling nodes + dynamic generator)
  const siblingHandcrafted: LessonQuestion[] = [];
  if (unit) {
    for (const sibling of unit.lessons) {
      if (
        sibling.id === lesson.id ||
        sibling.nodeType === 'chest' ||
        sibling.nodeType === 'video_call' ||
        sibling.nodeType === 'roleplay_cloze'
      ) {
        continue;
      }
      for (const q of sibling.questions) {
        if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
        siblingHandcrafted.push(q);
      }
    }
  }
  const dynamicUnitQs = unit
    ? generateDynamicUnitQuestions(unit, rng).filter(
        (q) => !(disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q))
      )
    : [];
  const unitPool: LessonQuestion[] = [
    ...shuffleArray(siblingHandcrafted, rng),
    ...shuffleArray(dynamicUnitQs, rng),
  ];

  // Cross-unit fallback pool ordered by proximity so strict Arabic sentence deduplication always fills 10-12 unique items
  const fallbackPool: LessonQuestion[] = [];
  const otherUnits = units
    .map((u, idx) => ({ u, dist: unitIndex >= 0 ? Math.abs(idx - unitIndex) : idx + 1 }))
    .filter(({ u }) => !(unit && u.id === unit.id))
    .filter(({ u }) => !(disallowBasicAlphabet && u.number <= ALPHABET_MAX_UNIT_NUMBER))
    .sort((a, b) => a.dist - b.dist);
  for (const { u } of otherUnits.slice(0, 6)) {
    const unitFallbackHandcrafted: LessonQuestion[] = [];
    for (const l of u.lessons) {
      if (l.nodeType === 'chest' || l.nodeType === 'video_call' || l.nodeType === 'roleplay_cloze') {
        continue;
      }
      for (const q of l.questions) {
        if (q.type === 'speak' && !(unit && unit.number >= SPEAK_MIN_UNIT_NUMBER)) continue;
        if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
        unitFallbackHandcrafted.push(q);
      }
    }
    fallbackPool.push(...shuffleArray(unitFallbackHandcrafted, rng));
  }
  const allCandidates = [...unitPool, ...fallbackPool];

  // 4. Guarantee balanced 5-type coverage (mcq, listen, pairs, wordbank, fill_blank)
  const reinforcements: LessonQuestion[] = [];
  const currentTotal = () =>
    handcrafted.length + spacedRepetition.length + reinforcements.length;
  const hasType = (t: LessonQuestion['type']) =>
    handcrafted.some((q) => q.type === t) ||
    spacedRepetition.some((q) => q.type === t) ||
    reinforcements.some((q) => q.type === t);

  const baseTargetCount = targetCount;
  const maxSessionCount = 12;
  let effectiveTargetCount = baseTargetCount;

  for (const requiredType of ALL_QUESTION_TYPES) {
    if (currentTotal() >= maxSessionCount) break;
    if (hasType(requiredType)) continue;
    for (const cand of allCandidates) {
      if (cand.type !== requiredType) continue;
      if (tryAccept(reinforcements, cand, false)) break;
    }
  }

  // 4b. Mix at least 1 Arabic Radio / Podcast exercise into regular 10-12 question lessons
  const hasPodcast = () =>
    handcrafted.some(isPodcastQuestion) ||
    spacedRepetition.some(isPodcastQuestion) ||
    reinforcements.some(isPodcastQuestion);
  if (currentTotal() < maxSessionCount && !hasPodcast()) {
    for (const cand of allCandidates) {
      if (!isPodcastQuestion(cand)) continue;
      if (tryAccept(reinforcements, cand, false)) break;
    }
  }

  // 4c. Mix 1-2 Dictation ("Type What You Hear") exercises into regular lessons and 2 into Hard Practice nodes
  const countDictation = () =>
    [...handcrafted, ...spacedRepetition, ...reinforcements].filter((q) => q.type === 'dictation')
      .length;
  const desiredDictationCount = lesson.nodeType === 'hard' ? 2 : 1;
  while (countDictation() < desiredDictationCount && currentTotal() < maxSessionCount) {
    let addedDictation = false;
    for (const cand of allCandidates) {
      if (cand.type !== 'dictation') continue;
      if (tryAccept(reinforcements, cand, false)) {
        addedDictation = true;
        break;
      }
    }
    if (!addedDictation) break;
  }

  // 4d. Mix 1-2 Speaking ("Read Aloud") exercises EXCLUSIVELY in Units 20 to 35
  const allowSpeak = Boolean(unit && unit.number >= SPEAK_MIN_UNIT_NUMBER);
  if (allowSpeak) {
    const countSpeak = () =>
      [...handcrafted, ...spacedRepetition, ...reinforcements].filter((q) => q.type === 'speak')
        .length;
    const desiredSpeakCount =
      lesson.nodeType === 'hard' || lesson.nodeType === 'trophy' ? 2 : 1;

    while (countSpeak() < desiredSpeakCount) {
      if (currentTotal() >= maxSessionCount) {
        const allSoFar = [...handcrafted, ...spacedRepetition, ...reinforcements];
        const countsByType: Record<string, number> = {};
        for (const item of allSoFar) {
          countsByType[item.type] = (countsByType[item.type] ?? 0) + 1;
        }
        const removableIdx = reinforcements.findIndex((r) => {
          if (r.type === 'speak') return false;
          if (r.type === 'dictation') {
            return countsByType.dictation > desiredDictationCount;
          }
          if (isPodcastQuestion(r)) {
            return allSoFar.filter(isPodcastQuestion).length > 1;
          }
          return (countsByType[r.type] ?? 0) > 1;
        });
        if (removableIdx >= 0) {
          const [removed] = reinforcements.splice(removableIdx, 1);
          releaseAccepted(removed);
        } else {
          let swappedHandcrafted = false;
          for (let i = handcrafted.length - 1; i >= 0; i--) {
            const item = handcrafted[i];
            if (item.type === 'speak' || isPodcastQuestion(item)) continue;
            if ((countsByType[item.type] ?? 0) > 1) {
              const [removed] = handcrafted.splice(i, 1);
              releaseAccepted(removed);
              swappedHandcrafted = true;
              break;
            }
          }
          if (!swappedHandcrafted) break;
        }
      }

      let addedSpeak = false;
      for (const cand of allCandidates) {
        if (cand.type !== 'speak') continue;
        if (tryAccept(reinforcements, cand, false)) {
          addedSpeak = true;
          break;
        }
      }
      if (!addedSpeak) break;
    }
  }

  // 4e. Mix Duolingo-style "Read and respond" paragraph comprehension exercises:
  //     Gradual in Units 11-15 (1/session), Core in Units 16-35 (2/session, 1 in listening),
  //     and Advanced Mastery in Units 36-50 (3/session, 1 in listening)
  const allowReadRespond = Boolean(unit && unit.number >= READ_RESPOND_GRADUAL_MIN_UNIT);
  const desiredReadRespondCount = !allowReadRespond
    ? 0
    : unit && unit.number >= READ_RESPOND_ADVANCED_MIN_UNIT
      ? lesson.nodeType === 'listening'
        ? 1
        : 3
      : unit && unit.number >= READ_RESPOND_CORE_MIN_UNIT
        ? lesson.nodeType === 'listening'
          ? 1
          : 2
        : 1;

  if (allowReadRespond && desiredReadRespondCount > 0) {
    const countReadRespond = () =>
      [...handcrafted, ...spacedRepetition, ...reinforcements].filter(
        (q) => q.type === 'read_respond'
      ).length;

    while (countReadRespond() < desiredReadRespondCount) {
      if (currentTotal() >= maxSessionCount) {
        const allSoFar = [...handcrafted, ...spacedRepetition, ...reinforcements];
        const countsByType: Record<string, number> = {};
        for (const item of allSoFar) {
          countsByType[item.type] = (countsByType[item.type] ?? 0) + 1;
        }
        const removableIdx = reinforcements.findIndex((r) => {
          if (r.type === 'read_respond') return false;
          if (r.type === 'speak') return countsByType.speak > 1;
          if (r.type === 'dictation') return countsByType.dictation > desiredDictationCount;
          if (isPodcastQuestion(r)) return allSoFar.filter(isPodcastQuestion).length > 1;
          return (countsByType[r.type] ?? 0) > 1;
        });
        if (removableIdx >= 0) {
          const [removed] = reinforcements.splice(removableIdx, 1);
          releaseAccepted(removed);
        } else {
          let swappedHandcrafted = false;
          for (let i = handcrafted.length - 1; i >= 0; i--) {
            const item = handcrafted[i];
            if (item.type === 'read_respond' || item.type === 'speak' || isPodcastQuestion(item)) {
              continue;
            }
            if ((countsByType[item.type] ?? 0) > 1) {
              const [removed] = handcrafted.splice(i, 1);
              releaseAccepted(removed);
              swappedHandcrafted = true;
              break;
            }
          }
          if (!swappedHandcrafted) break;
        }
      }

      let addedReadRespond = false;
      for (const cand of allCandidates) {
        if (cand.type !== 'read_respond') continue;
        if (tryAccept(reinforcements, cand, false)) {
          addedReadRespond = true;
          break;
        }
      }
      if (!addedReadRespond) break;
    }
  }

  if (currentTotal() > effectiveTargetCount) {
    effectiveTargetCount = Math.min(maxSessionCount, currentTotal());
  }

  // 5. Fill remaining slots up to effectiveTargetCount (10-12) balancing across question types
  const typeCounts: Record<LessonQuestion['type'], number> = {
    mcq: 0,
    listen: 0,
    pairs: 0,
    audio_pairs: 0,
    wordbank: 0,
    fill_blank: 0,
    radio_tf: 0,
    radio_select3: 0,
    radio_mcq: 0,
    dictation: 0,
    speak: 0,
    roleplay_choice: 0,
    drum_cloze: 0,
    read_respond: 0,
    context_cloze: 0,
    irab_fix: 0,
    sentence_transform: 0,
    syntax_slot: 0,
    root_forge: 0,
    sentence_bridge: 0,
    harakat_spotter: 0,
    dialogue_reply: 0,
    nuance_arena: 0,
    logic_linker: 0,
    error_radar: 0,
    rapid_inference: 0,
  };
  for (const q of [...handcrafted, ...spacedRepetition, ...reinforcements]) {
    typeCounts[q.type] += 1;
  }

  const fillTypes: LessonQuestion['type'][] = [...ALL_QUESTION_TYPES, 'dictation'];
  if (allowSpeak) fillTypes.push('speak');
  if (allowReadRespond) fillTypes.push('read_respond');
  while (currentTotal() < effectiveTargetCount) {
    const prioritizedTypes = [...fillTypes].sort((a, b) => {
      const penA =
        (a === 'pairs' && typeCounts.pairs >= 2) ||
        (a === 'dictation' && typeCounts.dictation >= 2) ||
        (a === 'speak' && typeCounts.speak >= 2) ||
        (a === 'read_respond' && typeCounts.read_respond >= Math.max(1, desiredReadRespondCount))
          ? 10
          : 0;
      const penB =
        (b === 'pairs' && typeCounts.pairs >= 2) ||
        (b === 'dictation' && typeCounts.dictation >= 2) ||
        (b === 'speak' && typeCounts.speak >= 2) ||
        (b === 'read_respond' && typeCounts.read_respond >= Math.max(1, desiredReadRespondCount))
          ? 10
          : 0;
      return typeCounts[a] + penA - (typeCounts[b] + penB);
    });

    let added = false;
    for (const t of prioritizedTypes) {
      if (t === 'speak' && typeCounts.speak >= 2) continue;
      if (t === 'dictation' && typeCounts.dictation >= 2) continue;
      if (t === 'read_respond' && typeCounts.read_respond >= Math.max(1, desiredReadRespondCount)) {
        continue;
      }
      for (const cand of allCandidates) {
        if (cand.type !== t) continue;
        if (tryAccept(reinforcements, cand, false)) {
          typeCounts[t] += 1;
          added = true;
          break;
        }
      }
      if (added) break;
    }
    if (!added) break;
  }

  // 6. Smart sequencing: anchor first handcrafted core question, strictly interleave distinct exercise formats,
  //    and weave Spaced-Repetition review questions without creating consecutive same-type questions
  const unitQuestions = [...handcrafted, ...reinforcements];
  const ordered = interleaveDistinctQuestionTypes(unitQuestions, rng, handcrafted.length > 0);

  if (spacedRepetition.length >= 1) {
    insertWithoutAdjacentSameType(ordered, spacedRepetition[0], Math.min(4, ordered.length));
  }
  if (spacedRepetition.length >= 2) {
    insertWithoutAdjacentSameType(ordered, spacedRepetition[1], Math.min(8, ordered.length));
  }

  return prepareSessionQuestions(ordered.slice(0, effectiveTargetCount), rng);
}

/**
 * Builds a quick 5-question refresher session (+5 XP) for already-completed nodes.
 */
export function buildReviewSessionQuestions(
  lesson: Lesson,
  units: readonly Unit[] = UNITS,
  rng: () => number = Math.random
): LessonQuestion[] {
  const fullPool = buildLessonSessionQuestions(lesson, [], units, rng);
  const picked: LessonQuestion[] = [];
  const seen = new Set<string>();
  const usedSentences = new Set<string>();

  const tryPick = (q: LessonQuestion): boolean => {
    const fp = getQuestionFingerprint(q);
    if (seen.has(fp)) return false;
    const arKey = getQuestionArabicSourceKey(q);
    if (arKey && usedSentences.has(arKey)) return false;
    seen.add(fp);
    if (arKey) usedSentences.add(arKey);
    picked.push(q);
    return true;
  };

  for (const t of ALL_QUESTION_TYPES) {
    if (picked.length >= REVIEW_QUESTION_COUNT) break;
    const match = fullPool.find((q) => {
      if (q.type !== t) return false;
      const fp = getQuestionFingerprint(q);
      const arKey = getQuestionArabicSourceKey(q);
      return !seen.has(fp) && !(arKey && usedSentences.has(arKey));
    });
    if (match) tryPick(match);
  }
  for (const q of fullPool) {
    if (picked.length >= REVIEW_QUESTION_COUNT) break;
    tryPick(q);
  }
  const interleaved = interleaveDistinctQuestionTypes(
    picked.slice(0, REVIEW_QUESTION_COUNT),
    rng,
    false
  );
  return prepareSessionQuestions(interleaved, rng);
}

/**
 * Builds a harder 10-question Zero-Hint Legendary mastery challenge (+40 XP, 3 hearts).
 * Prioritizes active recall formats (wordbank, fill_blank, listen, Arabic-option MCQ).
 */
export function buildLegendarySessionQuestions(
  lesson: Lesson,
  units: readonly Unit[] = UNITS,
  rng: () => number = Math.random
): LessonQuestion[] {
  const basePool = buildLessonSessionQuestions(lesson, [], units, rng);
  const unitIndex = units.findIndex((u) => u.lessons.some((l) => l.id === lesson.id));
  const unit = unitIndex >= 0 ? units[unitIndex] : null;
  const disallowBasicAlphabet = Boolean(unit && unit.number > ALPHABET_MAX_UNIT_NUMBER);
  const extraDynamic = unit
    ? generateDynamicUnitQuestions(unit, rng).filter(
        (q) => !(disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q))
      )
    : [];

  const fallbackPool: LessonQuestion[] = [];
  const nearbyUnits = units
    .map((u, idx) => ({ u, dist: unitIndex >= 0 ? Math.abs(idx - unitIndex) : idx + 1 }))
    .filter(({ u }) => !(unit && u.id === unit.id))
    .filter(({ u }) => !(disallowBasicAlphabet && u.number <= ALPHABET_MAX_UNIT_NUMBER))
    .sort((a, b) => a.dist - b.dist);
  for (const { u } of nearbyUnits.slice(0, 4)) {
    for (const l of u.lessons) {
      if (l.nodeType === 'chest' || l.nodeType === 'video_call') continue;
      for (const q of l.questions) {
        if (q.type === 'speak' && !(unit && unit.number >= SPEAK_MIN_UNIT_NUMBER)) continue;
        if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
        fallbackPool.push(q);
      }
    }
  }

  const combined = [...basePool, ...shuffleArray(extraDynamic, rng), ...shuffleArray(fallbackPool, rng)];

  const difficultyRank = (q: LessonQuestion): number => {
    if (q.type === 'irab_fix') return 0;
    if (q.type === 'context_cloze') return 0;
    if (q.type === 'sentence_transform') return 1;
    if (q.type === 'syntax_slot') return 1;
    if (q.type === 'root_forge') return 0;
    if (q.type === 'sentence_bridge') return 0;
    if (q.type === 'harakat_spotter') return 0;
    if (q.type === 'dialogue_reply') return 1;
    if (q.type === 'nuance_arena') return 0;
    if (q.type === 'logic_linker') return 0;
    if (q.type === 'error_radar') return 0;
    if (q.type === 'rapid_inference') return 1;
    if (q.type === 'dictation') return 0;
    if (q.type === 'speak') return 1;
    if (q.type === 'read_respond') return 2;
    if (q.type === 'wordbank' && q.isArabicWords) return 3;
    if (q.type === 'fill_blank') return 4;
    if (q.type === 'listen') return 5;
    if (q.type === 'mcq' && q.isArabicOption) return 6;
    if (q.type === 'wordbank') return 7;
    if (q.type === 'mcq') return 8;
    return 9;
  };

  const ranked = [...combined].sort((a, b) => difficultyRank(a) - difficultyRank(b));
  const seen = new Set<string>();
  const usedSentences = new Set<string>();
  const picked: LessonQuestion[] = [];
  const counts: Record<string, number> = {};
  const maxForType = (t: LessonQuestion['type']): number => {
    if (t === 'dictation' || t === 'speak' || t === 'read_respond') return 2;
    return 3;
  };
  const tryPick = (q: LessonQuestion, enforceTypeCap: boolean): boolean => {
    if (enforceTypeCap && (counts[q.type] ?? 0) >= maxForType(q.type)) return false;
    const fp = getQuestionFingerprint(q);
    if (seen.has(fp)) return false;
    const arKey = getQuestionArabicSourceKey(q);
    if (arKey && usedSentences.has(arKey)) return false;
    seen.add(fp);
    if (arKey) usedSentences.add(arKey);
    counts[q.type] = (counts[q.type] ?? 0) + 1;
    const clone = JSON.parse(JSON.stringify(q)) as LessonQuestion;
    delete clone.isReview;
    delete clone.isSpacedRepetition;
    picked.push(clone);
    return true;
  };

  for (const q of ranked) {
    if (picked.length >= LEGENDARY_QUESTION_COUNT) break;
    tryPick(q, true);
  }
  if (picked.length < LEGENDARY_QUESTION_COUNT) {
    for (const q of ranked) {
      if (picked.length >= LEGENDARY_QUESTION_COUNT) break;
      tryPick(q, false);
    }
  }
  const interleaved = interleaveDistinctQuestionTypes(
    picked.slice(0, LEGENDARY_QUESTION_COUNT),
    rng,
    false
  );
  return prepareSessionQuestions(interleaved, rng);
}

/**
 * Prepares an Interactive Story by cloning steps and Fisher-Yates shuffling every
 * mid-story comprehension check's options while keeping exact answer matching intact.
 */
export function prepareStorySteps(
  story: UnitStory,
  rng: () => number = Math.random
): StoryStep[] {
  return story.steps.map((step) => {
    if (step.kind === 'check') {
      return {
        ...step,
        options: shuffleArray(step.options, rng),
        optionTranslits: step.optionTranslits ? { ...step.optionTranslits } : undefined,
      };
    }
    return { ...step };
  });
}

export function evaluateStoryCheckAnswer(
  step: StoryCheckStep,
  selectedOption: string | null
): { correct: boolean; expectedDisplay: string } {
  const correct = selectedOption === step.answer;
  const expectedDisplay =
    step.checkType === 'fill_blank' && step.sentence
      ? buildFilledSentence(step.sentence, step.answer)
      : step.answer;
  return { correct, expectedDisplay };
}

export interface StoryWritingEvaluation {
  passed: boolean;
  wordCount: number;
  matchedKeywords: string[];
  bonusXp: number;
  reason: 'ok' | 'too_short' | 'too_long' | 'missing_keywords';
}

function normalizeStoryWritingToken(raw: string): string {
  return raw
    .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateStoryWritingAnswer(
  inputAr: string,
  challenge: StoryWritingChallenge
): StoryWritingEvaluation {
  const normalizedInput = normalizeStoryWritingToken(inputAr);
  const words = normalizedInput
    .split(/\s+/)
    .filter((w) => /[\u0621-\u064A]/.test(w));
  const wordCount = words.length;

  const matchedKeywords: string[] = [];
  for (const kw of challenge.keywords) {
    const normKw = normalizeStoryWritingToken(kw);
    if (!normKw) continue;
    const bareKw = normKw.startsWith('ال') && normKw.length > 3 ? normKw.slice(2) : normKw;
    const hit =
      normalizedInput.includes(normKw) ||
      (bareKw.length >= 3 && normalizedInput.includes(bareKw));
    if (hit && !matchedKeywords.includes(kw)) {
      matchedKeywords.push(kw);
    }
  }

  if (wordCount < challenge.minWords) {
    return {
      passed: false,
      wordCount,
      matchedKeywords,
      bonusXp: 0,
      reason: 'too_short',
    };
  }
  if (wordCount > challenge.maxWords) {
    return {
      passed: false,
      wordCount,
      matchedKeywords,
      bonusXp: 0,
      reason: 'too_long',
    };
  }
  if (matchedKeywords.length === 0) {
    return {
      passed: false,
      wordCount,
      matchedKeywords,
      bonusXp: 0,
      reason: 'missing_keywords',
    };
  }
  return {
    passed: true,
    wordCount,
    matchedKeywords,
    bonusXp: STORY_WRITING_BONUS_XP,
    reason: 'ok',
  };
}

export function collectStoryArabicTexts(story: UnitStory): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (text?: string) => {
    const t = (text ?? '').trim();
    if (!t || !/[\u0600-\u06FF]/.test(t) || seen.has(t)) return;
    seen.add(t);
    out.push(t);
  };
  add(story.titleAr);
  for (const step of story.steps) {
    if (step.kind === 'line') {
      add(step.ar);
    } else if (step.kind === 'check') {
      for (const opt of step.options) add(opt);
      if (step.checkType === 'fill_blank' && step.sentence) {
        add(buildFilledSentence(step.sentence, step.answer));
      }
    }
  }
  if (story.writingChallenge) {
    add(story.writingChallenge.questionAr);
    add(story.writingChallenge.modelAnswerAr);
  }
  return out;
}

type JumpBucket = 'multiple_choice' | 'translation_tiles' | 'audio_listening' | 'matching_pairs';

function classifyJumpQuestionBucket(q: LessonQuestion): JumpBucket | null {
  if (q.type === 'mcq' || q.type === 'fill_blank' || q.type === 'read_respond') return 'multiple_choice';
  if (q.type === 'wordbank') return 'translation_tiles';
  if (
    q.type === 'listen' ||
    q.type === 'radio_tf' ||
    q.type === 'radio_mcq' ||
    q.type === 'radio_select3'
  ) {
    return 'audio_listening';
  }
  if (q.type === 'pairs' || q.type === 'audio_pairs') return 'matching_pairs';
  return null;
}

export function buildUnitJumpQuestions(
  targetUnitIndex: number,
  units: Unit[] = UNITS,
  count = JUMP_TEST_QUESTION_COUNT
): LessonQuestion[] {
  const maxUnits = Math.min(targetUnitIndex, units.length);
  if (maxUnits <= 0 || count <= 0) return [];

  interface TaggedCandidate {
    unitIndex: number;
    bucket: JumpBucket;
    fp: string;
    arKey: string;
    question: LessonQuestion;
  }

  const seenGlobal = new Set<string>();
  const buckets: Record<JumpBucket, TaggedCandidate[]> = {
    multiple_choice: [],
    translation_tiles: [],
    audio_listening: [],
    matching_pairs: [],
  };

  const targetUnitNumber = targetUnitIndex + 1;
  const disallowBasicAlphabet = targetUnitNumber > ALPHABET_MAX_UNIT_NUMBER;
  // For Jump-Ahead Entry Tests at Unit N (N >= 6), sample exclusively from Units 5 through N-1.
  // For Unit 5 itself (targetUnitIndex === 4), sample from Units 2-4 (vocabulary/phrases, zero Unit 1 alphabet).
  const startUnitIndex =
    targetUnitNumber >= ALPHABET_MAX_UNIT_NUMBER + 2
      ? ALPHABET_MAX_UNIT_NUMBER
      : targetUnitNumber === ALPHABET_MAX_UNIT_NUMBER + 1
        ? 1
        : 0;

  for (let i = startUnitIndex; i < maxUnits; i++) {
    for (const lesson of units[i].lessons) {
      if (
        lesson.nodeType === 'chest' ||
        lesson.nodeType === 'video_call' ||
        lesson.nodeType === 'roleplay_cloze' ||
        lesson.questions.length === 0
      ) {
        continue;
      }
      for (const q of lesson.questions) {
        if (q.type === 'speak') continue;
        if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
        const bucket = classifyJumpQuestionBucket(q);
        if (!bucket) continue;
        const fp = getQuestionFingerprint(q);
        if (seenGlobal.has(fp)) continue;
        seenGlobal.add(fp);
        buckets[bucket].push({
          unitIndex: i,
          bucket,
          fp,
          arKey: getQuestionArabicSourceKey(q),
          question: q,
        });
      }
    }
  }

  // Spread selections evenly across preceding units while strictly deduplicating core Arabic sentences
  const pickAcrossUnits = (
    candidates: TaggedCandidate[],
    quota: number,
    usedFps: Set<string>,
    usedSentences: Set<string>,
    preferPredicate?: (q: LessonQuestion) => boolean
  ): LessonQuestion[] => {
    if (quota <= 0 || candidates.length === 0) return [];
    const byUnit = new Map<number, TaggedCandidate[]>();
    for (const c of shuffleArray(candidates)) {
      if (usedFps.has(c.fp)) continue;
      if (c.arKey && usedSentences.has(c.arKey)) continue;
      const list = byUnit.get(c.unitIndex) ?? [];
      list.push(c);
      byUnit.set(c.unitIndex, list);
    }

    const picked: LessonQuestion[] = [];
    const unitOrder = shuffleArray(Array.from(byUnit.keys()));

    const acceptCandidate = (c: TaggedCandidate): boolean => {
      if (usedFps.has(c.fp)) return false;
      if (c.arKey && usedSentences.has(c.arKey)) return false;
      usedFps.add(c.fp);
      if (c.arKey) usedSentences.add(c.arKey);
      picked.push(c.question);
      return true;
    };

    // Optional first pass to ensure grammar/particle fill_blank or primary listening items are represented
    if (preferPredicate) {
      const preferLimit = Math.min(2, Math.max(1, Math.floor(quota / 2)));
      for (const uIdx of unitOrder) {
        if (picked.length >= preferLimit) break;
        const list = byUnit.get(uIdx);
        if (!list) continue;
        const matchIdx = list.findIndex(
          (c) =>
            !usedFps.has(c.fp) &&
            !(c.arKey && usedSentences.has(c.arKey)) &&
            preferPredicate(c.question)
        );
        if (matchIdx !== -1) {
          const [chosen] = list.splice(matchIdx, 1);
          acceptCandidate(chosen);
        }
      }
    }

    // Round-robin across distinct preceding units so vocabulary, verbs, particles & sentences span prior units
    let progress = true;
    while (picked.length < quota && progress) {
      progress = false;
      for (const uIdx of unitOrder) {
        if (picked.length >= quota) break;
        const list = byUnit.get(uIdx);
        if (!list || list.length === 0) continue;
        while (list.length > 0) {
          const next = list.shift()!;
          if (acceptCandidate(next)) {
            progress = true;
            break;
          }
        }
      }
    }

    return picked;
  };

  // Balanced 15-question mix: 5 multiple choice (vocab/verbs/particles), 4 translation tiles (wordbank),
  // 4 audio listening, 2 matching pairs (scales cleanly for custom counts)
  const mcQuota = count === 15 ? 5 : Math.max(1, Math.round(count * 0.34));
  const wbQuota = count === 15 ? 4 : Math.max(1, Math.round(count * 0.27));
  const audioQuota = count === 15 ? 4 : Math.max(1, Math.round(count * 0.26));
  const pairsQuota = Math.max(1, count - mcQuota - wbQuota - audioQuota);

  const usedFps = new Set<string>();
  const usedSentences = new Set<string>();
  const selected: LessonQuestion[] = [
    ...pickAcrossUnits(buckets.multiple_choice, mcQuota, usedFps, usedSentences, (q) => q.type === 'fill_blank'),
    ...pickAcrossUnits(buckets.translation_tiles, wbQuota, usedFps, usedSentences),
    ...pickAcrossUnits(buckets.audio_listening, audioQuota, usedFps, usedSentences, (q) => q.type === 'listen'),
    ...pickAcrossUnits(buckets.matching_pairs, pairsQuota, usedFps, usedSentences),
  ];

  // Top up from any remaining unused handcrafted candidates across all buckets
  if (selected.length < count) {
    const remaining = [
      ...buckets.multiple_choice,
      ...buckets.audio_listening,
      ...buckets.translation_tiles,
      ...buckets.matching_pairs,
    ].filter((c) => !usedFps.has(c.fp) && !(c.arKey && usedSentences.has(c.arKey)));
    selected.push(...pickAcrossUnits(remaining, count - selected.length, usedFps, usedSentences));
  }

  // Emergency fallback: generate dynamic questions strictly from [startUnitIndex .. maxUnits - 1]
  // only if a narrow unit range (e.g. Unit 2 jump sampling only Unit 1) had fewer than `count` unique Arabic sentences
  if (selected.length < count) {
    const dynamicFallback: TaggedCandidate[] = [];
    for (let i = startUnitIndex; i < maxUnits; i++) {
      for (const q of generateDynamicUnitQuestions(units[i], Math.random)) {
        if (q.type === 'speak') continue;
        if (disallowBasicAlphabet && isBasicAlphabetOrHarakatQuestion(q)) continue;
        const bucket = classifyJumpQuestionBucket(q);
        if (!bucket) continue;
        const fp = getQuestionFingerprint(q);
        const arKey = getQuestionArabicSourceKey(q);
        if (usedFps.has(fp) || (arKey && usedSentences.has(arKey))) continue;
        dynamicFallback.push({ unitIndex: i, bucket, fp, arKey, question: q });
      }
    }
    selected.push(
      ...pickAcrossUnits(dynamicFallback, count - selected.length, usedFps, usedSentences)
    );
  }

  // Strictly interleave so consecutive Entry Test questions always test distinct sentences AND distinct exercise formats
  const ordered = interleaveDistinctQuestionTypes(selected.slice(0, count), Math.random, false);
  return prepareSessionQuestions(ordered);
}

export function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const DEVICE_ID_STORAGE_KEY = 'arabic_ml_device_id_v1';

export const INVALID_LEARNER_NAMES = new Set<string>([
  'പഠിതാവ്',
  'നിങ്ങൾ',
  'അജ്ഞാതൻ',
  'learner',
  'guest',
  'anonymous',
  'anon',
  'student',
  'user',
  'you',
  'arabic learner',
  'unnamed',
  'unknown',
  'default',
  'test',
  'test user',
  'demo',
  'demo user',
  'bot',
  'admin',
  'null',
  'undefined',
  'n/a',
  'none',
  'friend',
]);

export function normalizeLeaderboardName(name: unknown): string {
  if (typeof name !== 'string') return '';
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isValidRealLearnerName(name: unknown): boolean {
  if (typeof name !== 'string') return false;
  const cleaned = name.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2) return false;
  if (!/[\p{L}]/u.test(cleaned)) return false;
  if (INVALID_LEARNER_NAMES.has(cleaned.toLowerCase())) return false;
  if (/^(guest|learner|user|student|anon|anonymous|test|demo|bot)[\s_\-#]*\d*$/i.test(cleaned)) {
    return false;
  }
  return true;
}

export function isValidLeaderboardIdentity(id: unknown): boolean {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower === 'local' ||
    lower === 'local_learner' ||
    lower === 'anonymous' ||
    lower === 'guest'
  ) {
    return false;
  }
  if (/^(seed|mock|bot|dummy)_/i.test(trimmed)) return false;
  return true;
}

export function getOrCreateDeviceId(storage?: StorageLike | null): string {
  try {
    const existing = storage?.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && isValidLeaderboardIdentity(existing)) {
      return existing.trim();
    }
  } catch {
    // Ignore storage read errors
  }

  let generated = '';
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
      generated = `dev_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
    }
  } catch {
    // Fallback below
  }
  if (!generated) {
    generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }

  try {
    storage?.setItem(DEVICE_ID_STORAGE_KEY, generated);
  } catch {
    // Ignore storage write errors
  }
  return generated;
}

export function isValidLeaderboardEntry(
  entry: Partial<LeaderboardEntry> | null | undefined
): boolean {
  if (!entry || typeof entry !== 'object') return false;
  if (!isValidRealLearnerName(entry.name)) return false;

  const hasIdentity =
    isValidLeaderboardIdentity(entry.uid) ||
    isValidLeaderboardIdentity(entry.deviceId) ||
    isValidLeaderboardIdentity(entry.id);
  if (!hasIdentity) return false;

  const rawXp: unknown = entry.xp;
  if (rawXp === null || rawXp === undefined || (typeof rawXp === 'string' && rawXp.trim() === '')) {
    return false;
  }
  const numericXp = Number(rawXp);
  if (!Number.isFinite(numericXp) || numericXp < 0) return false;

  return true;
}

function compareLeaderboardPreference(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.xp !== a.xp) return b.xp - a.xp;
  if (b.streak !== a.streak) return b.streak - a.streak;
  const aTime = a.lastActive ? Date.parse(a.lastActive) || 0 : 0;
  const bTime = b.lastActive ? Date.parse(b.lastActive) || 0 : 0;
  if (bTime !== aTime) return bTime - aTime;
  if (Boolean(a.isCurrentUser) !== Boolean(b.isCurrentUser)) {
    return a.isCurrentUser ? -1 : 1;
  }
  return a.name.localeCompare(b.name);
}

function mergeDuplicateEntries(existing: LeaderboardEntry, incoming: LeaderboardEntry): LeaderboardEntry {
  const preferIncoming = compareLeaderboardPreference(incoming, existing) < 0;
  const primary = preferIncoming ? incoming : existing;
  const secondary = preferIncoming ? existing : incoming;
  const isCurrentUser = Boolean(existing.isCurrentUser || incoming.isCurrentUser);
  const currentSource = incoming.isCurrentUser
    ? incoming
    : existing.isCurrentUser
      ? existing
      : primary;

  return {
    ...primary,
    id: isCurrentUser ? currentSource.id : primary.id,
    uid: currentSource.uid || primary.uid || secondary.uid,
    deviceId: currentSource.deviceId || primary.deviceId || secondary.deviceId,
    name: isCurrentUser ? currentSource.name : primary.name,
    avatar: isCurrentUser ? currentSource.avatar : primary.avatar,
    xp: Math.max(existing.xp, incoming.xp),
    streak: Math.max(existing.streak, incoming.streak),
    lessonsCount: Math.max(existing.lessonsCount, incoming.lessonsCount),
    lastActive: primary.lastActive || secondary.lastActive,
    isCurrentUser,
  };
}

export function deduplicateAndSortLeaderboard(
  entries: readonly Partial<LeaderboardEntry>[],
  currentIdentity?: { id?: string; uid?: string | null; deviceId?: string | null }
): LeaderboardEntry[] {
  const curUid = isValidLeaderboardIdentity(currentIdentity?.uid)
    ? String(currentIdentity?.uid).trim()
    : '';
  const curDeviceId = isValidLeaderboardIdentity(currentIdentity?.deviceId)
    ? String(currentIdentity?.deviceId).trim()
    : '';
  const curId = isValidLeaderboardIdentity(currentIdentity?.id)
    ? String(currentIdentity?.id).trim()
    : '';

  const normalized: LeaderboardEntry[] = [];
  for (const raw of entries) {
    if (!isValidLeaderboardEntry(raw)) continue;
    const uid = isValidLeaderboardIdentity(raw.uid) ? String(raw.uid).trim() : undefined;
    const deviceId = isValidLeaderboardIdentity(raw.deviceId) ? String(raw.deviceId).trim() : undefined;
    const id = isValidLeaderboardIdentity(raw.id)
      ? String(raw.id).trim()
      : uid || deviceId || '';
    if (!id) continue;

    const isCurrentUser = Boolean(
      raw.isCurrentUser ||
        (curUid && (uid === curUid || id === curUid)) ||
        (curDeviceId && (deviceId === curDeviceId || id === curDeviceId)) ||
        (curId && (id === curId || uid === curId))
    );

    normalized.push({
      id,
      uid: uid || id,
      ...(deviceId ? { deviceId } : {}),
      name: String(raw.name).trim().replace(/\s+/g, ' '),
      avatar: typeof raw.avatar === 'string' && raw.avatar.trim() ? raw.avatar.trim() : '🧑',
      xp: Math.max(0, Math.floor(Number(raw.xp))),
      streak: Math.max(1, Math.floor(Number(raw.streak) || 1)),
      lessonsCount: Math.max(0, Math.floor(Number(raw.lessonsCount) || 0)),
      ...(typeof raw.lastActive === 'string' && raw.lastActive ? { lastActive: raw.lastActive } : {}),
      isCurrentUser,
    });
  }

  // Pass 1: Deduplicate by canonical uid / id
  const byUid = new Map<string, LeaderboardEntry>();
  for (const entry of normalized) {
    const uidKey = entry.uid || entry.id;
    const prev = byUid.get(uidKey);
    byUid.set(uidKey, prev ? mergeDuplicateEntries(prev, entry) : entry);
  }

  // Pass 2: Deduplicate by persistent deviceId (same learner across auth sessions)
  const byDevice = new Map<string, LeaderboardEntry>();
  const withoutDevice: LeaderboardEntry[] = [];
  for (const entry of byUid.values()) {
    if (entry.deviceId) {
      const prev = byDevice.get(entry.deviceId);
      byDevice.set(entry.deviceId, prev ? mergeDuplicateEntries(prev, entry) : entry);
    } else {
      withoutDevice.push(entry);
    }
  }

  // Pass 3: Clean up legacy pre-deviceId duplicates sharing an exact normalized name,
  // while NEVER merging two distinct learners who have different deviceIds.
  const withDeviceList = Array.from(byDevice.values());
  const withDeviceByName = new Map<string, LeaderboardEntry>();
  for (const entry of withDeviceList) {
    const key = normalizeLeaderboardName(entry.name);
    const prev = withDeviceByName.get(key);
    if (!prev || compareLeaderboardPreference(entry, prev) < 0) {
      withDeviceByName.set(key, entry);
    }
  }

  const legacyByName = new Map<string, LeaderboardEntry>();
  for (const legacy of withoutDevice) {
    const key = normalizeLeaderboardName(legacy.name);
    const activeMatch = withDeviceByName.get(key);
    if (activeMatch) {
      // Collapse legacy pre-deviceId duplicate into the active device record keeping highest XP
      const merged = mergeDuplicateEntries(activeMatch, legacy);
      if (merged.deviceId) {
        byDevice.set(merged.deviceId, merged);
        withDeviceByName.set(key, merged);
      }
      continue;
    }
    const prevLegacy = legacyByName.get(key);
    legacyByName.set(key, prevLegacy ? mergeDuplicateEntries(prevLegacy, legacy) : legacy);
  }

  const result = [...byDevice.values(), ...legacyByName.values()];
  result.sort(compareLeaderboardPreference);
  return result;
}

export function mergeAndSortLeaderboard(
  user: UserState,
  remoteLearners: LeaderboardEntry[] = []
): LeaderboardEntry[] {
  const currentUid = isValidLeaderboardIdentity(user.uid)
    ? String(user.uid).trim()
    : isValidLeaderboardIdentity(user.id)
      ? String(user.id).trim()
      : '';
  const currentDeviceId = isValidLeaderboardIdentity(user.deviceId)
    ? String(user.deviceId).trim()
    : '';

  const candidates: Partial<LeaderboardEntry>[] = remoteLearners.map((c) => ({
    ...c,
    isCurrentUser: false,
  }));

  if (
    isValidRealLearnerName(user.name) &&
    (currentUid || currentDeviceId) &&
    Number.isFinite(Number(user.xp)) &&
    Number(user.xp) >= 0
  ) {
    candidates.push({
      id: currentUid || currentDeviceId,
      uid: currentUid || currentDeviceId,
      ...(currentDeviceId ? { deviceId: currentDeviceId } : {}),
      name: user.name.trim().replace(/\s+/g, ' '),
      avatar: user.avatar || '🧕',
      xp: Math.max(0, Math.floor(Number(user.xp))),
      streak: Math.max(1, Math.floor(Number(user.streak) || 1)),
      lessonsCount: Array.isArray(user.completedLessons) ? user.completedLessons.length : 0,
      lastActive: new Date().toISOString(),
      isCurrentUser: true,
    });
  }

  return deduplicateAndSortLeaderboard(candidates, {
    id: user.id,
    uid: currentUid || undefined,
    deviceId: currentDeviceId || undefined,
  });
}

/**
 * Returns the lesson ID that auto-scroll and the floating "Jump to Current Lesson"
 * button should target: the first incomplete lesson node, or the final capstone node
 * once all 280 nodes have been completed.
 */
export function getActiveNodeTargetId(
  completedLessons: string[],
  units: Unit[] = UNITS
): string | null {
  const next = getNextActiveLesson(completedLessons, units);
  if (next) return next.lesson.id;
  const lastUnit = units[units.length - 1];
  const lastLesson = lastUnit?.lessons[lastUnit.lessons.length - 1];
  return lastLesson ? lastLesson.id : null;
}

export interface UnitScrollRect {
  unitIndex: number;
  top: number;
  bottom: number;
}

/**
 * Determines which unit index should be displayed in the sticky Unit Banner
 * given each unit section's viewport-relative vertical bounds and a sticky anchor line.
 */
export function computeVisibleUnitIndex(
  unitRects: UnitScrollRect[],
  anchorY = 140
): number {
  if (!unitRects || unitRects.length === 0) return 0;

  let activeIdx = unitRects[0].unitIndex;
  for (const rect of unitRects) {
    if (rect.top <= anchorY) {
      activeIdx = rect.unitIndex;
    } else {
      break;
    }
  }
  return activeIdx;
}

export type JumpButtonDirection = 'up' | 'down' | null;

/**
 * Computes whether the floating "Jump to Current Lesson" button should be shown
 * and which direction ('up' or 'down') the active node lies relative to the viewport.
 */
export function computeJumpButtonDirection(
  activeRect: { top: number; bottom: number } | null,
  viewportHeight: number,
  topOffset = 120,
  bottomOffset = 92
): JumpButtonDirection {
  if (!activeRect || viewportHeight <= 0) return null;
  if (activeRect.bottom < topOffset) return 'up';
  if (activeRect.top > viewportHeight - bottomOffset) return 'down';
  return null;
}

export const VALID_APP_TABS: readonly AppTab[] = ['path', 'alphabet', 'grammar', 'leaderboard', 'profile'];

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Resolves the active unit ID (e.g. 'u1'..'u35') from completedLessons,
 * falling back to 'u1' or the last unit when all nodes are finished.
 */
export function resolveCurrentUnitId(
  completedLessons: string[],
  units: Unit[] = UNITS
): string {
  const activeNodeId = getActiveNodeTargetId(completedLessons, units);
  if (activeNodeId) {
    const unit = units.find((u) => u.lessons.some((l) => l.id === activeNodeId));
    if (unit) return unit.id;
  }
  return units[0]?.id ?? 'u1';
}

export function normalizeAppTab(tab: unknown): AppTab {
  return VALID_APP_TABS.includes(tab as AppTab) ? (tab as AppTab) : 'path';
}

/**
 * Synchronously persists user progress, XP, streak, hearts, activeTab, and currentUnitId
 * to localStorage the exact instant a state change happens.
 */
export function persistUserStateSync(
  storage: StorageLike | null | undefined,
  storageKey: string,
  state: UserState,
  units: Unit[] = UNITS
): UserState {
  const normalized: UserState = {
    ...state,
    activeTab: normalizeAppTab(state.activeTab),
    currentUnitId: state.currentUnitId || resolveCurrentUnitId(state.completedLessons, units),
  };
  if (storage) {
    try {
      storage.setItem(storageKey, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }
  return normalized;
}

/**
 * Synchronously hydrates persisted user state before UI render, migrating legacy IDs,
 * preserving activeTab & currentUnitId, and updating daily streak safely.
 */
export function hydratePersistedUserState(
  storage: StorageLike | null | undefined,
  storageKey: string,
  fallback: UserState,
  options: { autostart?: boolean; now?: Date; units?: Unit[] } = {}
): UserState {
  const units = options.units ?? UNITS;
  const autostart = Boolean(options.autostart);
  const now = options.now ?? new Date();

  const defaultState: UserState = {
    ...fallback,
    activeTab: normalizeAppTab(fallback.activeTab),
    currentUnitId: fallback.currentUnitId || resolveCurrentUnitId(fallback.completedLessons, units),
  };

  if (!storage) return defaultState;

  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<UserState>;
    const completedLessons = migrateLegacyCompletedIds(parsed.completedLessons ?? [], units);
    const legendaryLessons = Array.isArray(parsed.legendaryLessons)
      ? Array.from(new Set(parsed.legendaryLessons))
      : [];
    const validUnitIds = new Set(units.map((u) => u.id));
    const resolvedUnitId =
      typeof parsed.currentUnitId === 'string' && validUnitIds.has(parsed.currentUnitId)
        ? parsed.currentUnitId
        : resolveCurrentUnitId(completedLessons, units);

    let merged: UserState = {
      ...defaultState,
      ...parsed,
      completedLessons,
      legendaryLessons,
      activeTab: normalizeAppTab(parsed.activeTab),
      currentUnitId: resolvedUnitId,
      onboarded: Boolean(parsed.onboarded && isValidRealLearnerName(parsed.name)) || autostart,
      name: isValidRealLearnerName(parsed.name) ? String(parsed.name).trim() : '',
    };

    const streakCheck = computeStreakUpdate(merged, now);
    if (streakCheck.changed) {
      merged = {
        ...merged,
        streak: streakCheck.streak,
        hearts: streakCheck.hearts,
        lastActiveDate: streakCheck.lastActiveDate,
      };
      persistUserStateSync(storage, storageKey, merged, units);
    }
    return merged;
  } catch {
    return defaultState;
  }
}

/**
 * Monotonically merges Firestore cloud progress into local state so a slower cloud
 * snapshot can never reset or regress locally completed lessons, XP, streak, or activeTab.
 */
export function mergeCloudUserState(
  local: UserState,
  cloud: Partial<UserState>,
  units: Unit[] = UNITS
): { state: UserState; changed: boolean } {
  const cloudCompleted = migrateLegacyCompletedIds(cloud.completedLessons ?? [], units);
  const mergedCompleted = Array.from(new Set([...local.completedLessons, ...cloudCompleted]));
  const cloudLegendary = Array.isArray(cloud.legendaryLessons) ? cloud.legendaryLessons : [];
  const mergedLegendary = Array.from(
    new Set([...(local.legendaryLessons ?? []), ...cloudLegendary])
  );
  const nextXp = Math.max(Number(local.xp) || 0, Number(cloud.xp) || 0);
  const nextStreak = Math.max(Number(local.streak) || 1, Number(cloud.streak) || 1);
  const nextCurrentUnitId = resolveCurrentUnitId(mergedCompleted, units);

  const changed =
    mergedCompleted.length > local.completedLessons.length ||
    mergedLegendary.length > (local.legendaryLessons ?? []).length ||
    nextXp !== local.xp ||
    nextStreak !== local.streak;

  if (!changed) {
    return { state: local, changed: false };
  }

  return {
    changed: true,
    state: {
      ...local,
      completedLessons: mergedCompleted,
      legendaryLessons: mergedLegendary,
      xp: nextXp,
      streak: nextStreak,
      name: isValidRealLearnerName(local.name)
        ? local.name.trim()
        : isValidRealLearnerName(cloud.name)
          ? String(cloud.name).trim()
          : '',
      avatar: local.avatar || cloud.avatar || '🧕',
      currentUnitId: nextCurrentUnitId,
    },
  };
}

/**
 * Counts meaningful spoken Arabic words in a Video Call turn transcript.
 */
export function countSpokenArabicWords(text: string): number {
  const normalized = normalizeArabicSpeech(text);
  if (!normalized) return 0;
  return normalized
    .split(/\s+/)
    .filter((token) => /[\u0621-\u064A]/.test(token))
    .length;
}

/**
 * Computes proportional Video Call XP: "Use more words, get more XP!"
 * Base 15 XP + 2 XP per spoken Arabic word (capped at +35 bonus XP -> 50 XP max).
 */
export function calculateVideoCallXp(totalSpokenWords: number): {
  baseXp: number;
  bonusXp: number;
  totalXp: number;
  spokenWords: number;
} {
  const safeWords = Math.max(0, Math.floor(Number(totalSpokenWords) || 0));
  const bonusXp = Math.min(VIDEO_CALL_MAX_BONUS_XP, safeWords * VIDEO_CALL_XP_PER_WORD);
  return {
    baseXp: VIDEO_CALL_BASE_XP,
    bonusXp,
    totalXp: VIDEO_CALL_BASE_XP + bonusXp,
    spokenWords: safeWords,
  };
}

/**
 * Collects unique Arabic lines from a Video Call scenario for audio preloading.
 */
export function collectVideoCallArabicTexts(scenario: VideoCallScenario): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (text?: string) => {
    const t = String(text ?? '').trim();
    if (!t || !/[\u0600-\u06FF]/.test(t) || seen.has(t)) return;
    seen.add(t);
    out.push(t);
  };
  for (const turn of scenario.turns) {
    add(turn.characterAr);
    add(turn.reactionAr);
  }
  return out;
}

export interface UnitBannerPaletteEntry {
  bg: string;
  border: string;
  ring: string;
  text: string;
  softBg: string;
  softBorder: string;
  hex: string;
  borderHex: string;
  gradient?: string;
}

export const UNIT_BANNER_PALETTE: readonly UnitBannerPaletteEntry[] = [
  { bg: 'bg-[#58CC02]', border: 'border-[#46A302]', ring: 'ring-[#58CC02]/25', text: 'text-[#46A302]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#58CC02', borderHex: '#46A302' },
  { bg: 'bg-[#1CB0F6]', border: 'border-[#1899D6]', ring: 'ring-[#1CB0F6]/25', text: 'text-[#1899D6]', softBg: 'bg-sky-50', softBorder: 'border-sky-200', hex: '#1CB0F6', borderHex: '#1899D6' },
  { bg: 'bg-[#CE82FF]', border: 'border-[#A55EEA]', ring: 'ring-[#CE82FF]/25', text: 'text-[#A55EEA]', softBg: 'bg-purple-50', softBorder: 'border-purple-200', hex: '#CE82FF', borderHex: '#A55EEA' },
  { bg: 'bg-[#FF9600]', border: 'border-[#E07A00]', ring: 'ring-[#FF9600]/25', text: 'text-[#E07A00]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#FF9600', borderHex: '#E07A00' },
  { bg: 'bg-[#00CD9C]', border: 'border-[#00A37C]', ring: 'ring-[#00CD9C]/25', text: 'text-[#00A37C]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#00CD9C', borderHex: '#00A37C' },
  { bg: 'bg-[#FF4B4B]', border: 'border-[#D93636]', ring: 'ring-[#FF4B4B]/25', text: 'text-[#D93636]', softBg: 'bg-rose-50', softBorder: 'border-rose-200', hex: '#FF4B4B', borderHex: '#D93636' },
  { bg: 'bg-[#5C6BC0]', border: 'border-[#3F51B5]', ring: 'ring-[#5C6BC0]/25', text: 'text-[#3F51B5]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#5C6BC0', borderHex: '#3F51B5' },
  { bg: 'bg-[#10B981]', border: 'border-[#059669]', ring: 'ring-[#10B981]/25', text: 'text-[#059669]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#10B981', borderHex: '#059669' },
  { bg: 'bg-[#F59E0B]', border: 'border-[#D97706]', ring: 'ring-[#F59E0B]/25', text: 'text-[#D97706]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#F59E0B', borderHex: '#D97706' },
  { bg: 'bg-[#8B5CF6]', border: 'border-[#7C3AED]', ring: 'ring-[#8B5CF6]/25', text: 'text-[#7C3AED]', softBg: 'bg-violet-50', softBorder: 'border-violet-200', hex: '#8B5CF6', borderHex: '#7C3AED' },
  { bg: 'bg-[#0D9488]', border: 'border-[#0F766E]', ring: 'ring-[#0D9488]/25', text: 'text-[#0F766E]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#0D9488', borderHex: '#0F766E' },
  { bg: 'bg-[#0284C7]', border: 'border-[#0369A1]', ring: 'ring-[#0284C7]/25', text: 'text-[#0369A1]', softBg: 'bg-sky-50', softBorder: 'border-sky-200', hex: '#0284C7', borderHex: '#0369A1' },
  { bg: 'bg-[#E11D48]', border: 'border-[#BE123C]', ring: 'ring-[#E11D48]/25', text: 'text-[#BE123C]', softBg: 'bg-rose-50', softBorder: 'border-rose-200', hex: '#E11D48', borderHex: '#BE123C' },
  { bg: 'bg-[#4F46E5]', border: 'border-[#4338CA]', ring: 'ring-[#4F46E5]/25', text: 'text-[#4338CA]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#4F46E5', borderHex: '#4338CA' },
  { bg: 'bg-[#D97706]', border: 'border-[#B45309]', ring: 'ring-[#D97706]/25', text: 'text-[#B45309]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#D97706', borderHex: '#B45309' },
  { bg: 'bg-[#7C3AED]', border: 'border-[#6D28D9]', ring: 'ring-[#7C3AED]/25', text: 'text-[#6D28D9]', softBg: 'bg-violet-50', softBorder: 'border-violet-200', hex: '#7C3AED', borderHex: '#6D28D9' },
  { bg: 'bg-[#0891B2]', border: 'border-[#0E7490]', ring: 'ring-[#0891B2]/25', text: 'text-[#0E7490]', softBg: 'bg-cyan-50', softBorder: 'border-cyan-200', hex: '#0891B2', borderHex: '#0E7490' },
  { bg: 'bg-[#059669]', border: 'border-[#047857]', ring: 'ring-[#059669]/25', text: 'text-[#047857]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#059669', borderHex: '#047857' },
  { bg: 'bg-[#EA580C]', border: 'border-[#C2410C]', ring: 'ring-[#EA580C]/25', text: 'text-[#C2410C]', softBg: 'bg-orange-50', softBorder: 'border-orange-200', hex: '#EA580C', borderHex: '#C2410C' },
  { bg: 'bg-[#1D4ED8]', border: 'border-[#1E40AF]', ring: 'ring-[#1D4ED8]/25', text: 'text-[#1E40AF]', softBg: 'bg-blue-50', softBorder: 'border-blue-200', hex: '#1D4ED8', borderHex: '#1E40AF' },
  { bg: 'bg-[#0F766E]', border: 'border-[#115E59]', ring: 'ring-[#0F766E]/25', text: 'text-[#115E59]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#0F766E', borderHex: '#115E59' },
  { bg: 'bg-[#BE123C]', border: 'border-[#9F1239]', ring: 'ring-[#BE123C]/25', text: 'text-[#9F1239]', softBg: 'bg-rose-50', softBorder: 'border-rose-200', hex: '#BE123C', borderHex: '#9F1239' },
  { bg: 'bg-[#6D28D9]', border: 'border-[#5B21B6]', ring: 'ring-[#6D28D9]/25', text: 'text-[#5B21B6]', softBg: 'bg-violet-50', softBorder: 'border-violet-200', hex: '#6D28D9', borderHex: '#5B21B6' },
  { bg: 'bg-[#047857]', border: 'border-[#065F46]', ring: 'ring-[#047857]/25', text: 'text-[#065F46]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#047857', borderHex: '#065F46' },
  { bg: 'bg-[#B45309]', border: 'border-[#92400E]', ring: 'ring-[#B45309]/25', text: 'text-[#92400E]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#B45309', borderHex: '#92400E' },
  { bg: 'bg-[#059669]', border: 'border-[#047857]', ring: 'ring-[#059669]/25', text: 'text-[#047857]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#059669', borderHex: '#047857' },
  { bg: 'bg-[#2563EB]', border: 'border-[#1D4ED8]', ring: 'ring-[#2563EB]/25', text: 'text-[#1D4ED8]', softBg: 'bg-blue-50', softBorder: 'border-blue-200', hex: '#2563EB', borderHex: '#1D4ED8' },
  { bg: 'bg-[#7C3AED]', border: 'border-[#6D28D9]', ring: 'ring-[#7C3AED]/25', text: 'text-[#6D28D9]', softBg: 'bg-violet-50', softBorder: 'border-violet-200', hex: '#7C3AED', borderHex: '#6D28D9' },
  { bg: 'bg-[#0D9488]', border: 'border-[#0F766E]', ring: 'ring-[#0D9488]/25', text: 'text-[#0F766E]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#0D9488', borderHex: '#0F766E' },
  { bg: 'bg-[#B45309]', border: 'border-[#92400E]', ring: 'ring-[#B45309]/25', text: 'text-[#92400E]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#B45309', borderHex: '#92400E' },
  { bg: 'bg-[#4338CA]', border: 'border-[#3730A3]', ring: 'ring-[#4338CA]/25', text: 'text-[#3730A3]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#4338CA', borderHex: '#3730A3' },
  { bg: 'bg-[#BE123C]', border: 'border-[#9F1239]', ring: 'ring-[#BE123C]/25', text: 'text-[#9F1239]', softBg: 'bg-rose-50', softBorder: 'border-rose-200', hex: '#BE123C', borderHex: '#9F1239' },
  { bg: 'bg-[#0F766E]', border: 'border-[#115E59]', ring: 'ring-[#0F766E]/25', text: 'text-[#115E59]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#0F766E', borderHex: '#115E59' },
  { bg: 'bg-[#6D28D9]', border: 'border-[#5B21B6]', ring: 'ring-[#6D28D9]/25', text: 'text-[#5B21B6]', softBg: 'bg-violet-50', softBorder: 'border-violet-200', hex: '#6D28D9', borderHex: '#5B21B6' },
  { bg: 'bg-[#B45309]', border: 'border-[#92400E]', ring: 'ring-[#B45309]/25', text: 'text-[#92400E]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#B45309', borderHex: '#92400E' },
  // Units 36–40: Rich, high-contrast colors for crisp white text (#FFFFFF)
  { bg: 'bg-[#581C87]', border: 'border-[#3B0764]', ring: 'ring-[#581C87]/25', text: 'text-[#581C87]', softBg: 'bg-purple-50', softBorder: 'border-purple-200', hex: '#581C87', borderHex: '#3B0764' },
  { bg: 'bg-[#881337]', border: 'border-[#4C0519]', ring: 'ring-[#881337]/25', text: 'text-[#881337]', softBg: 'bg-rose-50', softBorder: 'border-rose-200', hex: '#881337', borderHex: '#4C0519' },
  { bg: 'bg-[#1E1B4B]', border: 'border-[#0F0E2E]', ring: 'ring-[#1E1B4B]/25', text: 'text-[#1E1B4B]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#1E1B4B', borderHex: '#0F0E2E' },
  { bg: 'bg-[#115E59]', border: 'border-[#0D4A46]', ring: 'ring-[#115E59]/25', text: 'text-[#115E59]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#115E59', borderHex: '#0D4A46' },
  { bg: 'bg-[#78350F]', border: 'border-[#451A03]', ring: 'ring-[#78350F]/25', text: 'text-[#78350F]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#78350F', borderHex: '#451A03' },
  // Units 41–45: Expert & Classical Mastery high-contrast banners
  { bg: 'bg-[#0F172A]', border: 'border-[#020617]', ring: 'ring-[#0F172A]/25', text: 'text-[#0F172A]', softBg: 'bg-slate-100', softBorder: 'border-slate-300', hex: '#0F172A', borderHex: '#020617' },
  { bg: 'bg-[#4A044E]', border: 'border-[#2E0231]', ring: 'ring-[#4A044E]/25', text: 'text-[#4A044E]', softBg: 'bg-fuchsia-50', softBorder: 'border-fuchsia-200', hex: '#4A044E', borderHex: '#2E0231' },
  { bg: 'bg-[#064E3B]', border: 'border-[#022C22]', ring: 'ring-[#064E3B]/25', text: 'text-[#064E3B]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#064E3B', borderHex: '#022C22' },
  { bg: 'bg-[#7C2D12]', border: 'border-[#431407]', ring: 'ring-[#7C2D12]/25', text: 'text-[#7C2D12]', softBg: 'bg-orange-50', softBorder: 'border-orange-200', hex: '#7C2D12', borderHex: '#431407' },
  { bg: 'bg-[#312E81]', border: 'border-[#1E1B4B]', ring: 'ring-[#312E81]/25', text: 'text-[#312E81]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#312E81', borderHex: '#1E1B4B' },
  // Units 46–50: Final Grand Curriculum Mastery & Unit 50 Royal Gold-Bronze Graduation Capstone
  { bg: 'bg-[#0F766E]', border: 'border-[#115E59]', ring: 'ring-[#0F766E]/25', text: 'text-[#0F766E]', softBg: 'bg-teal-50', softBorder: 'border-teal-200', hex: '#0F766E', borderHex: '#115E59' },
  { bg: 'bg-[#1D4ED8]', border: 'border-[#1E40AF]', ring: 'ring-[#1D4ED8]/25', text: 'text-[#1D4ED8]', softBg: 'bg-blue-50', softBorder: 'border-blue-200', hex: '#1D4ED8', borderHex: '#1E40AF' },
  { bg: 'bg-[#7F1D1D]', border: 'border-[#450A0A]', ring: 'ring-[#7F1D1D]/25', text: 'text-[#7F1D1D]', softBg: 'bg-red-50', softBorder: 'border-red-200', hex: '#7F1D1D', borderHex: '#450A0A' },
  { bg: 'bg-[#3B0764]', border: 'border-[#240046]', ring: 'ring-[#3B0764]/25', text: 'text-[#3B0764]', softBg: 'bg-purple-50', softBorder: 'border-purple-200', hex: '#3B0764', borderHex: '#240046' },
  { bg: 'bg-[#92400E]', border: 'border-[#78350F]', ring: 'ring-[#B45309]/35', text: 'text-[#92400E]', softBg: 'bg-amber-50', softBorder: 'border-amber-300', hex: '#92400E', borderHex: '#78350F', gradient: 'linear-gradient(135deg, #92400E 0%, #B45309 100%)' },
  // Units 51–55: Advanced Uncovered Grammar & Real-World Mastery Expansion
  { bg: 'bg-[#065F46]', border: 'border-[#064E3B]', ring: 'ring-[#065F46]/25', text: 'text-[#065F46]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-200', hex: '#065F46', borderHex: '#064E3B' },
  { bg: 'bg-[#0E7490]', border: 'border-[#155E75]', ring: 'ring-[#0E7490]/25', text: 'text-[#0E7490]', softBg: 'bg-cyan-50', softBorder: 'border-cyan-200', hex: '#0E7490', borderHex: '#155E75' },
  { bg: 'bg-[#701A75]', border: 'border-[#4A044E]', ring: 'ring-[#701A75]/25', text: 'text-[#701A75]', softBg: 'bg-fuchsia-50', softBorder: 'border-fuchsia-200', hex: '#701A75', borderHex: '#4A044E' },
  { bg: 'bg-[#3730A3]', border: 'border-[#1E1B4B]', ring: 'ring-[#3730A3]/25', text: 'text-[#3730A3]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#3730A3', borderHex: '#1E1B4B' },
  { bg: 'bg-[#1E3A8A]', border: 'border-[#172554]', ring: 'ring-[#1D4ED8]/35', text: 'text-[#1E3A8A]', softBg: 'bg-blue-50', softBorder: 'border-blue-300', hex: '#1E3A8A', borderHex: '#172554', gradient: 'linear-gradient(135deg, #1E3A8A 0%, #0F766E 100%)' },
  // Units 56–60: Grand Mastery Expansion (Aviation, Crafts, Cybersecurity, Geology, Wildlife & 60-Unit Finale)
  { bg: 'bg-[#0369A1]', border: 'border-[#075985]', ring: 'ring-[#0369A1]/25', text: 'text-[#0369A1]', softBg: 'bg-sky-50', softBorder: 'border-sky-200', hex: '#0369A1', borderHex: '#075985' },
  { bg: 'bg-[#B45309]', border: 'border-[#92400E]', ring: 'ring-[#B45309]/25', text: 'text-[#B45309]', softBg: 'bg-amber-50', softBorder: 'border-amber-200', hex: '#B45309', borderHex: '#92400E' },
  { bg: 'bg-[#4338CA]', border: 'border-[#3730A3]', ring: 'ring-[#4338CA]/25', text: 'text-[#4338CA]', softBg: 'bg-indigo-50', softBorder: 'border-indigo-200', hex: '#4338CA', borderHex: '#3730A3' },
  { bg: 'bg-[#C2410C]', border: 'border-[#9A3412]', ring: 'ring-[#C2410C]/25', text: 'text-[#C2410C]', softBg: 'bg-orange-50', softBorder: 'border-orange-200', hex: '#C2410C', borderHex: '#9A3412' },
  { bg: 'bg-[#047857]', border: 'border-[#065F46]', ring: 'ring-[#047857]/35', text: 'text-[#047857]', softBg: 'bg-emerald-50', softBorder: 'border-emerald-300', hex: '#047857', borderHex: '#065F46', gradient: 'linear-gradient(135deg, #047857 0%, #B45309 100%)' },
] as const;

function extractHexFromTwClass(cls: string | undefined): string | null {
  if (!cls) return null;
  const m = cls.match(/#([0-9A-Fa-f]{6})/);
  return m ? `#${m[1].toUpperCase()}` : null;
}

/**
 * Resolves a guaranteed high-contrast unit banner & node theme with modulo fallback
 * (`unitIndex % UNIT_BANNER_PALETTE.length`) so no unit ever renders with a blank/white banner.
 */
export function resolveUnitTheme(
  unit: Partial<Unit> & { color?: string; borderColor?: string } | null | undefined,
  unitIndex: number
): UnitBannerPaletteEntry {
  const safeIdx =
    ((Math.floor(Number(unitIndex) || 0) % UNIT_BANNER_PALETTE.length) +
      UNIT_BANNER_PALETTE.length) %
    UNIT_BANNER_PALETTE.length;
  const fallback = UNIT_BANNER_PALETTE[safeIdx];
  const bg = unit?.theme?.bg || unit?.color || fallback.bg;
  const border = unit?.theme?.border || unit?.borderColor || fallback.border;
  const hex = extractHexFromTwClass(bg) || fallback.hex;
  const borderHex = extractHexFromTwClass(border) || fallback.borderHex;
  const finaleGradient =
    unit?.number === 100
      ? 'linear-gradient(135deg, #92400E 0%, #047857 100%)'
      : fallback.gradient;
  return {
    bg,
    border,
    ring: unit?.theme?.ring || fallback.ring,
    text: unit?.theme?.text || fallback.text,
    softBg: unit?.theme?.softBg || fallback.softBg,
    softBorder: unit?.theme?.softBorder || fallback.softBorder,
    hex,
    borderHex,
    gradient: finaleGradient,
  };
}




