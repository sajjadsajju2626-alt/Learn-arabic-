import test from 'node:test';
import assert from 'node:assert/strict';
import { ARABIC_ALPHABET, PLACEMENT_QUESTIONS, UNITS } from '../data/curriculum';
import { UNIT_STORIES } from '../data/unitStories';
import {
  TARIQ_OPENING_GREETING_AR,
  UNIT_VIDEO_CALLS,
  VIDEO_CALL_NODE_TITLE_ML,
} from '../data/unitVideoCalls';
import {
  getUnitReadRespondQuestions,
  READ_RESPOND_ADVANCED_MIN_UNIT,
  READ_RESPOND_CORE_MIN_UNIT,
  READ_RESPOND_GRADUAL_MIN_UNIT,
  tokenizeParagraphWithHints,
  UNIT_READ_RESPOND_QUESTIONS,
} from '../data/unitReadRespond';
import {
  buildFutureConjugation,
  buildPassiveConjugation,
  buildVerbQuickDrillQuestions,
  computeVerbUnitMastery,
  DUAL_PRONOUN_ROWS,
  filterVerbEntries,
  getImperativeConjugation,
  getVerbPronounRow,
  PRONOUN_ROWS,
  TENSE_FORMULAS,
  VERB_CONJUGATIONS,
} from '../data/verbConjugations';
import {
  ATTACHED_PRONOUN_NOUNS,
  ATTACHED_PRONOUN_ROWS,
  GRAMMAR_PREPOSITIONS,
  PROHIBITION_FORMULA_CARD,
} from '../data/grammarReference';
import {
  IRAB_ENDING_LEGEND,
  MEANING_SHIFT_CHAINS,
  RUBAI_PATTERNS,
  SENTENCE_TYPE_COMPARISONS,
  SOUND_WEAK_VERBS,
  THULATHI_MAZID_FORMS,
  THULATHI_MUJARRAD_ABWAB,
  TRANSITIVITY_GROUPS,
} from '../data/sarfNahwReference';
import {
  canUseServerGeminiEndpoint,
  mergeSpeechTranscripts,
  requestDynamicVideoCallReply,
  stripQuotedEcho,
} from './videoCallConversation';
import {
  ALPHABET_MAX_UNIT_NUMBER,
  ALL_QUESTION_TYPES,
  applySessionResult,
  ARABIC_QUICK_KEYS,
  areDictationAnswersEqual,
  areRadioSelect3AnswersEqual,
  areWordBankAnswersEqual,
  buildFilledSentence,
  buildLegendarySessionQuestions,
  buildLessonSessionQuestions,
  buildReviewSessionQuestions,
  buildUnitJumpQuestions,
  calculateVideoCallXp,
  claimTreasureChest,
  collectStoryArabicTexts,
  collectVideoCallArabicTexts,
  computeJumpButtonDirection,
  computeStreakUpdate,
  computeVisibleUnitIndex,
  countSpokenArabicWords,
  deduplicateAndSortLeaderboard,
  deduplicateSessionQuestions,
  DEVICE_ID_STORAGE_KEY,
  enqueueMistakeForReview,
  evaluateQuestionAnswer,
  evaluateSessionOutcome,
  evaluateSpeechMatch,
  evaluateStoryCheckAnswer,
  evaluateStoryWritingAnswer,
  fisherYatesShuffle,
  getActiveNodeTargetId,
  getAllLessonIds,
  getLetterDisplay,
  getOrCreateDeviceId,
  getQuestionArabicSourceKey,
  getQuestionFingerprint,
  getUnitNumberFromLessonId,
  hydratePersistedUserState,
  interleaveDistinctQuestionTypes,
  isBasicAlphabetOrHarakatQuestion,
  isLessonUnlocked,
  isPairsQuestion,
  isPodcastQuestion,
  isUnitUnlocked,
  isValidLeaderboardEntry,
  isValidLeaderboardIdentity,
  isValidRealLearnerName,
  JUMP_TEST_HEARTS,
  JUMP_TEST_PASS_SCORE,
  JUMP_TEST_QUESTION_COUNT,
  LEGENDARY_HEARTS,
  LEGENDARY_QUESTION_COUNT,
  LEGENDARY_XP_REWARD,
  matchRoleplaySpeechToOption,
  mergeAndSortLeaderboard,
  mergeCloudUserState,
  migrateLegacyCompletedIds,
  MISTAKE_REVIEW_BANNER_TEXT,
  normalizeAppTab,
  normalizeArabicDictation,
  normalizeArabicSentenceKey,
  normalizeArabicSpeech,
  normalizeWordBankText,
  persistUserStateSync,
  prepareSessionQuestions,
  prepareStorySteps,
  resolveCurrentUnitId,
  resolvePairTapSelection,
  resolveUnitTheme,
  REVIEW_QUESTION_COUNT,
  REVIEW_XP_REWARD,
  shouldShowArabicPromptCard,
  shuffleArray,
  SPEAK_MATCH_THRESHOLD,
  SPEAK_MIN_UNIT_NUMBER,
  STORY_WRITING_BONUS_XP,
  STORY_XP_REWARD,
  UNIT_BANNER_PALETTE,
  unlockLessonsUpToUnit,
  VIDEO_CALL_BASE_XP,
  VIDEO_CALL_MAX_BONUS_XP,
  VIDEO_CALL_MIN_UNIT_NUMBER,
  VIDEO_CALL_XP_PER_WORD,
} from './learningEngine';
import {
  audioCache,
  BUFFER_TIMEOUT_MS,
  buildArabicAudioSources,
  buildArabicTtsUrl,
  buildHamedNeuralTtsUrl,
  clearArabicAudioCache,
  collectQuestionArabicTexts,
  formatForArabicTTS,
  getArabicLetterAudioUrl,
  getDuaAudioUrl,
  isHamedNeuralVoice,
  isPremiumNeuralArabicVoice,
  normalizeDuaLookupKey,
  preloadArabicAudio,
  PRIMARY_ARABIC_VOICE_ID,
  PRIMARY_ARABIC_VOICE_LABEL,
  resolveArabicPlaybackRate,
  selectBestArabicVoice,
} from './audio';
import type { LessonQuestion, UserState } from '../types/learning';

const baseUser: UserState = {
  id: 'user_local',
  name: 'അഹമ്മദ്',
  avatar: '👳‍♂️',
  xp: 0,
  streak: 1,
  hearts: 5,
  completedLessons: [],
  lastActiveDate: 'Fri Nov 20 2026',
  soundEnabled: true,
  onboarded: true,
};

test('curriculum contains 50 units and 486 winding nodes (9 per unit in Units 1-14, 10 with Video Call + Roleplay & Cloze in Units 15-50) with 28 Arabic letters', () => {
  assert.equal(UNITS.length, 50);
  assert.equal(getAllLessonIds().length, 486);
  assert.equal(ARABIC_ALPHABET.length, 28);

  const expectedIcons9 = ['⭐', '📖', '🧩', '🎁', '📖', '🎧', '🎭', '⚡', '🏆'];
  const expectedTypes9 = ['lesson', 'practice', 'wordbank', 'chest', 'story', 'listening', 'roleplay_cloze', 'hard', 'trophy'];
  const expectedIcons10 = ['⭐', '📖', '🧩', '🎁', '📖', '🎧', '📹', '🎭', '⚡', '🏆'];
  const expectedTypes10 = ['lesson', 'practice', 'wordbank', 'chest', 'story', 'listening', 'video_call', 'roleplay_cloze', 'hard', 'trophy'];

  for (const unit of UNITS) {
    const hasVideoCall = unit.number >= VIDEO_CALL_MIN_UNIT_NUMBER;
    const expectedIcons = hasVideoCall ? expectedIcons10 : expectedIcons9;
    const expectedTypes = hasVideoCall ? expectedTypes10 : expectedTypes9;

    assert.equal(
      unit.lessons.length,
      hasVideoCall ? 10 : 9,
      `${unit.id} must have ${hasVideoCall ? 10 : 9} nodes`
    );
    assert.ok(unit.guidebook && unit.guidebook.length >= 8, `${unit.id} must have >= 8 guidebook entries`);
    assert.ok(unit.guidebookTip && unit.guidebookTip.length > 0, `${unit.id} must have a guidebook tip`);
    unit.lessons.forEach((node, idx) => {
      assert.equal(node.icon, expectedIcons[idx], `${node.id} icon mismatch`);
      assert.equal(node.nodeType, expectedTypes[idx], `${node.id} nodeType mismatch`);
      if (node.nodeType === 'chest') {
        assert.equal(node.xpReward, 25);
        assert.equal(node.heartReward, 1);
        assert.equal(node.questions.length, 0);
      } else if (node.nodeType === 'video_call') {
        assert.equal(node.id, `${unit.id}_vc`);
        assert.equal(node.questions.length, 0);
        assert.ok(node.videoCall, `${node.id} must attach a VideoCallScenario`);
      } else if (node.nodeType === 'roleplay_cloze') {
        assert.equal(node.id, `${unit.id}_rc`);
        assert.equal(node.questions.length, 6, `${node.id} must have 6 Roleplay & Cloze questions`);
      } else {
        assert.ok(node.questions.length >= 3, `${node.id} must have interactive questions`);
      }
    });
  }
});

test('Units 5 to 50 quiz nodes have Harakat, Malayalam transliteration, and mixed question types', () => {
  const advanced = UNITS.slice(4);
  assert.equal(advanced.length, 46);
  for (const unit of advanced) {
    assert.equal(unit.lessons.length, unit.number >= VIDEO_CALL_MIN_UNIT_NUMBER ? 10 : 9);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call' || lesson.nodeType === 'roleplay_cloze') continue;
      assert.ok(lesson.questions.length >= 4, `${lesson.id} should have at least 4 questions`);
      for (const q of lesson.questions) {
        if ('arabic' in q && q.arabic) {
          assert.ok(q.translit && q.translit.length > 0, `${lesson.id} arabic prompt needs translit`);
        }
        if (q.type === 'pairs') {
          for (const pair of q.pairs) {
            assert.ok(pair.tr && pair.tr.length > 0, `${lesson.id} pair item needs Malayalam translit`);
          }
        }
        if ((q.type === 'mcq' || q.type === 'listen') && q.isArabicOption) {
          assert.ok(q.optionTranslits, `${lesson.id} Arabic MCQ needs optionTranslits`);
          for (const opt of q.options) {
            assert.ok(q.optionTranslits[opt], `${lesson.id} missing translit for option ${opt}`);
          }
        }
        if (q.type === 'wordbank' && q.isArabicWords) {
          assert.ok(q.wordTranslits, `${lesson.id} Arabic wordbank needs wordTranslits`);
          for (const w of q.words) {
            assert.ok(q.wordTranslits[w], `${lesson.id} missing translit for word ${w}`);
          }
        }
      }
    }
  }
});

test('lesson, treasure chest, and unit unlocking progresses sequentially across all 8 nodes', () => {
  assert.equal(isLessonUnlocked('u1_n1', []), true);
  assert.equal(isLessonUnlocked('u1_n2', []), false);
  assert.equal(isUnitUnlocked(0, []), true);
  assert.equal(isUnitUnlocked(1, []), false);

  assert.equal(isLessonUnlocked('u1_n2', ['u1_n1']), true);
  const allUnit1 = UNITS[0].lessons.map((l) => l.id);
  assert.equal(isUnitUnlocked(1, allUnit1.slice(0, 7)), false);
  assert.equal(isUnitUnlocked(1, allUnit1), true);

  // Claiming Node 4 Treasure Chest awards +25 XP and +1 Heart, unlocks Node 5, and is idempotent
  const afterChest = claimTreasureChest(
    { ...baseUser, xp: 45, hearts: 4, completedLessons: ['u1_n1', 'u1_n2', 'u1_n3'] },
    'u1_n4'
  );
  assert.equal(afterChest.alreadyClaimed, false);
  assert.equal(afterChest.earnedXp, 25);
  assert.equal(afterChest.earnedHearts, 1);
  assert.equal(afterChest.user.xp, 70);
  assert.equal(afterChest.user.hearts, 5);
  assert.equal(isLessonUnlocked('u1_n5', afterChest.user.completedLessons), true);

  const repeatChest = claimTreasureChest(afterChest.user, 'u1_n4');
  assert.equal(repeatChest.alreadyClaimed, true);
  assert.equal(repeatChest.user.xp, 70);
  assert.equal(repeatChest.user.hearts, 5);

  // Legacy lesson ID migration
  assert.deepEqual(migrateLegacyCompletedIds(['u1_l1', 'u1_l2', 'u2_n1']), ['u1_n1', 'u1_n2', 'u2_n1']);
});

test('unlockLessonsUpToUnit marks all 9 nodes of every preceding unit complete', () => {
  const unlocked = unlockLessonsUpToUnit([], 4);
  assert.equal(unlocked.length, 36);
  assert.equal(isUnitUnlocked(4, unlocked), true);
  assert.equal(isUnitUnlocked(5, unlocked), false);
});

test('getLetterDisplay returns accurate Arabic glyph and Malayalam transliteration for all vowel modes', () => {
  const ba = ARABIC_ALPHABET[1];
  assert.deepEqual(getLetterDisplay(ba, 'base'), { arabic: 'ب', translit: 'ബാ' });
  assert.deepEqual(getLetterDisplay(ba, 'fatha'), { arabic: 'بَ', translit: 'ബ' });
  assert.deepEqual(getLetterDisplay(ba, 'kasra'), { arabic: 'بِ', translit: 'ബി' });
  assert.deepEqual(getLetterDisplay(ba, 'damma'), { arabic: 'بُ', translit: 'ബു' });
  assert.deepEqual(getLetterDisplay(ba, 'tanween'), { arabic: 'بًا', translit: 'ബൻ' });
});

test('evaluateQuestionAnswer checks MCQ and order-sensitive wordbank accurately', () => {
  const mcq = UNITS[0].lessons[0].questions[0];
  assert.equal(evaluateQuestionAnswer(mcq, 'ബാ (Ba)', []).correct, true);
  assert.equal(evaluateQuestionAnswer(mcq, 'താ (Ta)', []).correct, false);

  const wb = UNITS[0].lessons[1].questions[4];
  assert.equal(evaluateQuestionAnswer(wb, null, ['ക', 'ത', 'ബ']).correct, true);
  assert.equal(evaluateQuestionAnswer(wb, null, ['ത', 'ക', 'ബ']).correct, false);
});

test('placement test outcome unlocks up to Unit 5 for 7-8/8 and Unit 3 for 4-6/8', () => {
  const high = evaluateSessionOutcome({
    mode: 'placement',
    lessonId: null,
    targetUnitIndex: null,
    score: 7,
    totalQuestions: 8,
  });
  assert.equal(high.earnedXp, 120);
  assert.equal(high.unlockedUpToUnitIndex, 4);

  const mid = evaluateSessionOutcome({
    mode: 'placement',
    lessonId: null,
    targetUnitIndex: null,
    score: 5,
    totalQuestions: 8,
  });
  assert.equal(mid.earnedXp, 50);
  assert.equal(mid.unlockedUpToUnitIndex, 2);

  const low = evaluateSessionOutcome({
    mode: 'placement',
    lessonId: null,
    targetUnitIndex: null,
    score: 2,
    totalQuestions: 8,
  });
  assert.equal(low.earnedXp, 10);
  assert.equal(low.unlockedUpToUnitIndex, null);

  const updated = applySessionResult(baseUser, high);
  assert.equal(updated.xp, 120);
  assert.equal(updated.completedLessons.length, 36);
  assert.equal(isUnitUnlocked(4, updated.completedLessons), true);
  assert.equal(isUnitUnlocked(5, updated.completedLessons), false);
});

test('unit jump test requires 12/15 (80%) to unlock target unit with 3 hearts', () => {
  assert.equal(JUMP_TEST_QUESTION_COUNT, 15);
  assert.equal(JUMP_TEST_PASS_SCORE, 12);
  assert.equal(JUMP_TEST_HEARTS, 3);

  const pass = evaluateSessionOutcome({
    mode: 'jump',
    lessonId: null,
    targetUnitIndex: 2,
    score: 12,
    totalQuestions: 15,
  });
  assert.equal(pass.earnedXp, 40);
  assert.equal(pass.unlockedUpToUnitIndex, 2);
  assert.ok(pass.subtitle.includes('15-ൽ 12 ശരി'));

  const perfect = evaluateSessionOutcome({
    mode: 'jump',
    lessonId: null,
    targetUnitIndex: 14,
    score: 15,
    totalQuestions: 15,
  });
  assert.equal(perfect.earnedXp, 40);
  assert.equal(perfect.unlockedUpToUnitIndex, 14);

  const fail = evaluateSessionOutcome({
    mode: 'jump',
    lessonId: null,
    targetUnitIndex: 2,
    score: 11,
    totalQuestions: 15,
  });
  assert.equal(fail.earnedXp, 5);
  assert.equal(fail.unlockedUpToUnitIndex, null);
  assert.ok(fail.subtitle.includes('15-ൽ 12 ശരിയുത്തരം ആവശ്യമാണ്'));
});

test('buildUnitJumpQuestions selects 15 unique varied questions mixing multiple choice, translation tiles, audio listening, and matching pairs from preceding units', () => {
  for (const targetUnitIndex of [1, 2, 4, 14, 19, 34]) {
    const qs = buildUnitJumpQuestions(targetUnitIndex);
    assert.equal(qs.length, 15, `Jump test for unit ${targetUnitIndex + 1} must contain 15 questions`);

    // All 15 questions must be unique
    const fps = new Set(qs.map((q) => getQuestionFingerprint(q)));
    assert.equal(fps.size, 15, `Jump test for unit ${targetUnitIndex + 1} must not repeat questions`);

    // Must not include speak questions (microphone shouldn't block entry tests)
    assert.equal(qs.some((q) => q.type === 'speak'), false);

    // Must mix all 4 requested formats: multiple choice, translation tiles, audio listening, and matching pairs
    const hasMc = qs.some((q) => q.type === 'mcq' || q.type === 'fill_blank');
    const hasTiles = qs.some((q) => q.type === 'wordbank');
    const hasAudio = qs.some(
      (q) =>
        q.type === 'listen' ||
        q.type === 'radio_tf' ||
        q.type === 'radio_mcq' ||
        q.type === 'radio_select3'
    );
    const hasPairs = qs.some((q) => isPairsQuestion(q));

    assert.equal(hasMc, true, `Jump test for unit ${targetUnitIndex + 1} must include multiple choice / fill-blank`);
    assert.equal(hasTiles, true, `Jump test for unit ${targetUnitIndex + 1} must include translation tiles (wordbank)`);
    assert.equal(hasAudio, true, `Jump test for unit ${targetUnitIndex + 1} must include audio listening`);
    assert.equal(hasPairs, true, `Jump test for unit ${targetUnitIndex + 1} must include matching pairs`);
  }
});

test('computeStreakUpdate increments consecutive day, refills hearts, and resets on gap', () => {
  const today = new Date('2026-11-21T10:00:00Z');
  const yesterdayStr = new Date(today.getTime() - 86_400_000).toDateString();
  const olderStr = new Date(today.getTime() - 3 * 86_400_000).toDateString();

  const sameDay = computeStreakUpdate(
    { streak: 4, hearts: 2, lastActiveDate: today.toDateString() },
    today
  );
  assert.equal(sameDay.changed, false);
  assert.equal(sameDay.streak, 4);
  assert.equal(sameDay.hearts, 2);

  const consecutive = computeStreakUpdate(
    { streak: 4, hearts: 1, lastActiveDate: yesterdayStr },
    today
  );
  assert.equal(consecutive.changed, true);
  assert.equal(consecutive.streak, 5);
  assert.equal(consecutive.hearts, 5);

  const broken = computeStreakUpdate(
    { streak: 7, hearts: 3, lastActiveDate: olderStr },
    today
  );
  assert.equal(broken.changed, true);
  assert.equal(broken.streak, 1);
  assert.equal(broken.hearts, 5);
});

test('real-user leaderboard has zero mock/seed fallbacks, strictly filters placeholder names, deduplicates cleanly, and preserves >30 learners', () => {
  // 1. Strict name & identity validation
  assert.equal(isValidRealLearnerName(''), false);
  assert.equal(isValidRealLearnerName('   '), false);
  assert.equal(isValidRealLearnerName('പഠിതാവ്'), false);
  assert.equal(isValidRealLearnerName('നിങ്ങൾ'), false);
  assert.equal(isValidRealLearnerName('Learner'), false);
  assert.equal(isValidRealLearnerName('Guest'), false);
  assert.equal(isValidRealLearnerName('Guest 123'), false);
  assert.equal(isValidRealLearnerName('Anonymous'), false);
  assert.equal(isValidRealLearnerName('12345'), false);
  assert.equal(isValidRealLearnerName('സജ്ജാദ്'), true);
  assert.equal(isValidRealLearnerName('Sajjad'), true);
  assert.equal(isValidRealLearnerName('ഫാത്തിമ'), true);

  assert.equal(isValidLeaderboardIdentity('seed_1'), false);
  assert.equal(isValidLeaderboardIdentity('mock_user'), false);
  assert.equal(isValidLeaderboardIdentity('local'), false);
  assert.equal(isValidLeaderboardIdentity('local_learner'), false);
  assert.equal(isValidLeaderboardIdentity('uid_real_abc123'), true);
  assert.equal(isValidLeaderboardIdentity('dev_abc12345'), true);

  // 2. Zero hardcoded/seed fallbacks when remote list is empty
  const unnamedResult = mergeAndSortLeaderboard({
    ...baseUser,
    id: 'uid_unnamed_1',
    uid: 'uid_unnamed_1',
    deviceId: 'dev_unnamed_1',
    name: 'പഠിതാവ്',
    xp: 2400,
  });
  assert.equal(unnamedResult.length, 0);

  const realUser = {
    ...baseUser,
    id: 'uid_ahmad_1',
    uid: 'uid_ahmad_1',
    deviceId: 'dev_ahmad_1',
    name: 'അഹമ്മദ്',
    xp: 15,
  };
  const soloReal = mergeAndSortLeaderboard(realUser);
  assert.equal(soloReal.length, 1);
  assert.equal(soloReal[0].isCurrentUser, true);
  assert.equal(soloReal[0].name, 'അഹമ്മദ്');

  // 3. Filter out dummy/placeholder/negative-XP remote docs & deduplicate cleanly
  const remoteMixed = [
    // Dummy/invalid docs that must be stripped
    { id: 'seed_1', name: 'ഫാത്തിമ', avatar: '🧕', xp: 2400, streak: 7, lessonsCount: 20 },
    { id: 'uid_bot1', uid: 'uid_bot1', name: 'പഠിതാവ്', avatar: '🧑', xp: 2400, streak: 7, lessonsCount: 5 },
    { id: 'uid_bot2', uid: 'uid_bot2', name: 'Guest', avatar: '🧑', xp: 1500, streak: 3, lessonsCount: 4 },
    { id: 'uid_bot3', uid: 'uid_bot3', name: 'Anonymous', avatar: '🧑', xp: 900, streak: 2, lessonsCount: 2 },
    { id: 'uid_neg', uid: 'uid_neg', name: 'കരീം', avatar: '👨', xp: -10, streak: 1, lessonsCount: 0 },
    // Duplicate entries for the same deviceId across two anonymous auth sessions -> collapse to highest XP
    { id: 'uid_sajjad_old', uid: 'uid_sajjad_old', deviceId: 'dev_sajjad_phone', name: 'Sajjad', avatar: '👨', xp: 120, streak: 2, lessonsCount: 4 },
    { id: 'uid_sajjad_new', uid: 'uid_sajjad_new', deviceId: 'dev_sajjad_phone', name: 'Sajjad', avatar: '👨', xp: 450, streak: 6, lessonsCount: 15 },
    // Legacy pre-deviceId duplicate for Sajjad -> collapse into active device keeping highest XP
    { id: 'uid_sajjad_legacy', uid: 'uid_sajjad_legacy', name: 'Sajjad', avatar: '👨', xp: 80, streak: 1, lessonsCount: 2 },
    // Two distinct real learners who happen to share the same name on DIFFERENT devices -> BOTH preserved!
    { id: 'uid_fathima_a', uid: 'uid_fathima_a', deviceId: 'dev_phone_a', name: 'ഫാത്തിമ', avatar: '👩', xp: 320, streak: 4, lessonsCount: 10 },
    { id: 'uid_fathima_b', uid: 'uid_fathima_b', deviceId: 'dev_phone_b', name: 'ഫാത്തിമ', avatar: '🧕', xp: 210, streak: 3, lessonsCount: 7 },
  ];

  const rankedLow = mergeAndSortLeaderboard({ ...realUser, xp: 15 }, remoteMixed);
  assert.equal(rankedLow.length, 4);
  assert.deepEqual(
    rankedLow.map((e) => [e.name, e.xp]),
    [
      ['Sajjad', 450],
      ['ഫാത്തിമ', 320],
      ['ഫാത്തിമ', 210],
      ['അഹമ്മദ്', 15],
    ]
  );
  assert.equal(rankedLow[rankedLow.length - 1].isCurrentUser, true);

  const rankedTop = mergeAndSortLeaderboard({ ...realUser, xp: 600 }, remoteMixed);
  assert.equal(rankedTop[0].isCurrentUser, true);
  assert.equal(rankedTop[0].name, 'അഹമ്മദ്');
  assert.equal(rankedTop[0].xp, 600);

  // 4. Verify no artificial 30-learner cap
  const fortyFiveLearners = Array.from({ length: 45 }, (_, idx) => ({
    id: `uid_real_${idx + 1}`,
    uid: `uid_real_${idx + 1}`,
    deviceId: `dev_real_${idx + 1}`,
    name: `പഠിതാവ് അല്ല ${idx + 1}`,
    avatar: '🧑',
    xp: (idx + 1) * 10,
    streak: 2,
    lessonsCount: idx + 1,
  }));
  const allRanked = deduplicateAndSortLeaderboard(fortyFiveLearners);
  assert.equal(allRanked.length, 45);
  assert.equal(allRanked[0].xp, 450);
  assert.equal(allRanked[44].xp, 10);

  // 5. Verify persistent deterministic getOrCreateDeviceId
  const mem = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  const d1 = getOrCreateDeviceId(mockStorage);
  const d2 = getOrCreateDeviceId(mockStorage);
  assert.equal(d1, d2);
  assert.equal(mem.get(DEVICE_ID_STORAGE_KEY), d1);
  assert.equal(isValidLeaderboardEntry({ id: d1, name: 'അനസ്', xp: 0 }), true);
});

test('fisherYatesShuffle preserves elements, does not mutate input, and distributes positions randomly', () => {
  const original = ['A', 'B', 'C', 'D'];
  const firstPosCounts = new Set<number>();
  for (let i = 0; i < 60; i++) {
    const shuffled = fisherYatesShuffle(original);
    assert.deepEqual([...shuffled].sort(), [...original].sort());
    assert.deepEqual(original, ['A', 'B', 'C', 'D']);
    firstPosCounts.add(shuffled.indexOf('A'));
  }
  assert.ok(
    firstPosCounts.size >= 3,
    `Expected answer to appear in at least 3 distinct positions across 60 trials, saw ${firstPosCounts.size}`
  );
});

test('no Malayalam-to-Arabic question across all 315 nodes or Placement Test leaks the Arabic answer in the prompt card', () => {
  const allQuestions: { label: string; q: LessonQuestion }[] = [
    ...UNITS.flatMap((u) =>
      u.lessons.flatMap((l) => l.questions.map((q, idx) => ({ label: `${l.id}#${idx + 1}`, q })))
    ),
    ...PLACEMENT_QUESTIONS.map((q, idx) => ({ label: `placement#${idx + 1}`, q })),
  ];

  for (const { label, q } of allQuestions) {
    if (q.type === 'mcq' && q.isArabicOption) {
      if (q.arabic) {
        assert.notEqual(
          q.arabic.trim(),
          q.answer.trim(),
          `${label} leaks target Arabic answer in prompt card`
        );
      }
    }
    if (q.type === 'wordbank' && q.isArabicWords) {
      assert.equal(
        shouldShowArabicPromptCard(q),
        false,
        `${label} Malayalam-to-Arabic wordbank must not show Arabic prompt card`
      );
    }
    if (q.type === 'listen') {
      assert.equal(
        shouldShowArabicPromptCard(q),
        true,
        `${label} listen question must show audio prompt card`
      );
    }
  }

  // Verify the defensive guard blocks a synthetic Malayalam-to-Arabic leaking MCQ
  const syntheticLeak: LessonQuestion = {
    type: 'mcq',
    prompt: "'ഞാൻ വായിക്കുന്നു' എന്നതിന്റെ അറബി വാക്ക്?",
    arabic: 'أَقْرَأُ',
    translit: 'അഖ്റഉ',
    options: ['أَقْرَأُ', 'أَكْتُبُ', 'أَذْهَبُ', 'أَشْرَبُ'],
    isArabicOption: true,
    answer: 'أَقْرَأُ',
  };
  assert.equal(shouldShowArabicPromptCard(syntheticLeak), false);

  // Verify Unit 9 Lesson 2 Q1 has Arabic options and no leaking Arabic prompt card
  const u9l2q1 = UNITS[8].lessons[1].questions[0];
  assert.equal(u9l2q1.type, 'mcq');
  if (u9l2q1.type === 'mcq') {
    assert.equal(u9l2q1.isArabicOption, true);
    assert.equal(u9l2q1.answer, 'أَقْرَأُ');
    assert.equal(shouldShowArabicPromptCard(u9l2q1), false);
  }
});

test('exclusive ar-SA-HamedNeural audio pipeline routes base letters, words, and sentences to Hamed Neural TTS without dead external MP3s', () => {
  assert.equal(PRIMARY_ARABIC_VOICE_ID, 'ar-SA-HamedNeural');
  assert.ok(PRIMARY_ARABIC_VOICE_LABEL.includes('Hamed'));

  // 1. All 28 base Arabic letters route directly to ar-SA-HamedNeural (avoiding dead 404 GitHub MP3s)
  ARABIC_ALPHABET.forEach((letter) => {
    assert.equal(getArabicLetterAudioUrl(letter.base), null);
    assert.equal(buildArabicTtsUrl(letter.base), buildHamedNeuralTtsUrl(letter.base));
    const sources = buildArabicAudioSources(letter.base);
    assert.equal(sources.length, 0);
  });

  // 2. Harakat syllables, single words, and multi-word sentences route directly to ar-SA-HamedNeural
  //    (zero broken external StreamElements/Youdao calls) using formatForArabicTTS
  for (const sample of ['بَ', 'الْمَسْجِدُ', 'السَّلَامُ عَلَيْكُمْ']) {
    assert.equal(getArabicLetterAudioUrl(sample), null);
    const ttsFormatted = formatForArabicTTS(sample);
    const sources = buildArabicAudioSources(sample);
    assert.equal(sources.length, 0);
    assert.equal(
      buildHamedNeuralTtsUrl(sample),
      `speech://ar-SA-HamedNeural?text=${encodeURIComponent(ttsFormatted)}`
    );
    assert.equal(buildArabicTtsUrl(sample), buildHamedNeuralTtsUrl(sample));
  }

  // 3. Normal (1.0) and slow turtle (0.65) playback rates & 800ms buffer timeout
  assert.equal(resolveArabicPlaybackRate(1.0), 1.0);
  assert.equal(resolveArabicPlaybackRate(0.9), 1.0);
  assert.equal(resolveArabicPlaybackRate(0.65), 0.65);
  assert.equal(resolveArabicPlaybackRate(0.5), 0.65);
  assert.equal(BUFFER_TIMEOUT_MS, 800);
});

test('collectQuestionArabicTexts extracts all Arabic prompt, option, wordbank, and matching pair strings', () => {
  // Arabic MCQ options
  const u1l1q2 = UNITS[0].lessons[0].questions[1];
  assert.deepEqual(collectQuestionArabicTexts(u1l1q2), ['ا', 'ب', 'ت', 'ث']);

  // Matching pairs
  const u1l1q3 = UNITS[0].lessons[0].questions[2];
  assert.deepEqual(collectQuestionArabicTexts(u1l1q3), ['ا', 'ب', 'ت', 'ث']);

  // Listen question
  const u1l1q4 = UNITS[0].lessons[0].questions[3];
  assert.deepEqual(collectQuestionArabicTexts(u1l1q4), ['تَ']);

  // Arabic wordbank question (Unit 4 Lesson 1 Q3 or synthetic)
  const wbArabic: LessonQuestion = {
    type: 'wordbank',
    prompt: 'അറബിയിൽ വാക്യം നിർമ്മിക്കുക',
    words: ['أَنَا', 'طَالِبٌ', 'جَدِيدٌ'],
    isArabicWords: true,
    answer: ['أَنَا', 'طَالِبٌ'],
  };
  assert.deepEqual(collectQuestionArabicTexts(wbArabic), ['أَنَا', 'طَالِبٌ', 'جَدِيدٌ']);
});

test('preloadArabicAudio caches HTMLAudioElement instances in audioCache Map and deduplicates loads', () => {
  const OriginalAudio = (globalThis as unknown as { Audio?: unknown }).Audio;
  const created: { src: string; preload: string; crossOrigin: string | null; loadCalls: number }[] = [];

  class MockAudio {
    src = '';
    preload = '';
    crossOrigin: string | null = null;
    readyState = 0;
    loadCalls = 0;
    onerror: (() => void) | null = null;
    private listeners = new Map<string, (() => void)[]>();
    constructor() {
      created.push(this);
    }
    addEventListener(evt: string, fn: () => void) {
      const list = this.listeners.get(evt) ?? [];
      list.push(fn);
      this.listeners.set(evt, list);
    }
    load() {
      this.loadCalls += 1;
    }
    pause() {}
  }

  clearArabicAudioCache();
  (globalThis as unknown as { Audio: unknown }).Audio = MockAudio;
  try {
    const first = preloadArabicAudio('غفرانك');
    const second = preloadArabicAudio(' غفرانك ');
    assert.ok(first);
    assert.equal(first, second, 'Repeated preload must return the exact cached HTMLAudioElement');
    assert.equal(audioCache.size, 1);
    assert.equal(audioCache.get('غفرانك'), first);
    assert.equal(created.length, 1);
    assert.equal(created[0].preload, 'auto');
    assert.equal(created[0].crossOrigin, 'anonymous');
    assert.equal(created[0].loadCalls, 1);
    assert.equal(
      created[0].src,
      'https://www.hisnmuslim.com/audio/ar/11.mp3'
    );
  } finally {
    clearArabicAudioCache();
    if (OriginalAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      (globalThis as unknown as { Audio: unknown }).Audio = OriginalAudio;
    }
  }
});

test('prepareSessionQuestions shuffles mcq and listen options via shuffleArray while preserving exact q.answer match', () => {
  const allSets: LessonQuestion[][] = [
    ...UNITS.flatMap((u) => u.lessons.map((l) => l.questions)),
    PLACEMENT_QUESTIONS,
  ];

  // Verify exact answer integrity across every mcq & listen question after shuffling
  for (const questions of allSets) {
    const prepared = prepareSessionQuestions(questions);
    assert.equal(prepared.length, questions.length);
    for (let i = 0; i < prepared.length; i++) {
      const q = prepared[i];
      const orig = questions[i];
      if ((q.type === 'mcq' || q.type === 'listen') && (orig.type === 'mcq' || orig.type === 'listen')) {
        assert.equal(q.options.length, orig.options.length);
        assert.deepEqual([...q.options].sort(), [...orig.options].sort());
        assert.equal(q.answer, orig.answer);
        assert.ok(
          q.options.includes(q.answer),
          `Expected shuffled options to contain exact answer "${q.answer}"`
        );
      }
    }
  }

  // Verify the specific listen question ("ശബ്ദം കേട്ട് ശരിയായ നേരം തിരഞ്ഞെടുക്കുക") places its answer in varied indices
  const u5l2 = UNITS[4].lessons[1].questions;
  const listenQ = u5l2.find((q) => q.type === 'listen');
  assert.ok(listenQ && listenQ.type === 'listen');
  const seenIndices = new Set<number>();
  for (let t = 0; t < 40; t++) {
    const shuffled = shuffleArray(listenQ.options);
    seenIndices.add(shuffled.indexOf(listenQ.answer));
  }
  assert.ok(
    seenIndices.size >= 3,
    `Expected listen question correct answer across >= 3 positions, saw ${seenIndices.size}`
  );
});

test('enqueueMistakeForReview appends isReview copy only in lesson mode and preserves answer integrity', () => {
  const sampleMcq: LessonQuestion = {
    type: 'mcq',
    prompt: 'ഈ അക്ഷരത്തിന്റെ പേര് എന്ത്?',
    arabic: 'ب',
    options: ['അലിഫ്', 'ബാ', 'താ', 'ഥാ'],
    answer: 'ബാ',
  };
  const sampleWb: LessonQuestion = {
    type: 'wordbank',
    prompt: "'പള്ളി വീടിന് മുന്നിലാണ്' എന്ന് അറബിയിൽ ക്രമീകരിക്കുക",
    words: ['اَلْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ', 'خَلْفَ'],
    isArabicWords: true,
    answer: ['اَلْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ'],
  };

  // In lesson mode, missed MCQ is cloned with isReview: true at the end of the queue
  const initialQueue: LessonQuestion[] = [sampleMcq, sampleWb];
  const afterMiss1 = enqueueMistakeForReview(initialQueue, sampleMcq, 'lesson');
  assert.equal(afterMiss1.length, 3);
  assert.equal(sampleMcq.isReview, undefined, 'original question must not be mutated');
  assert.equal(afterMiss1[2].isReview, true);
  assert.equal(afterMiss1[2].type, 'mcq');
  if (afterMiss1[2].type === 'mcq') {
    assert.equal(afterMiss1[2].answer, 'ബാ');
    assert.ok(afterMiss1[2].options.includes('ബാ'));
  }

  // If missed again during review, it re-queues again so lesson cannot finish until corrected
  const afterMiss2 = enqueueMistakeForReview(afterMiss1, afterMiss1[2], 'lesson');
  assert.equal(afterMiss2.length, 4);
  assert.equal(afterMiss2[3].isReview, true);

  // In placement and jump modes, missed questions are NOT re-queued
  assert.equal(enqueueMistakeForReview(initialQueue, sampleMcq, 'placement').length, 2);
  assert.equal(enqueueMistakeForReview(initialQueue, sampleMcq, 'jump').length, 2);

  // Verify required Duolingo banner text
  assert.equal(
    MISTAKE_REVIEW_BANNER_TEXT,
    "🔄 തെറ്റിയവ ശരിയാക്കാം! (Let's correct the ones you missed)"
  );
});

test('diacritic-tolerant Word Bank matching validates RTL Arabic cleanly and rejects wrong order', () => {
  // Exact RTL Arabic phrase from Unit 7
  const expected = ['اَلْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ'];

  // Exact match
  assert.equal(areWordBankAnswersEqual(['اَلْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ'], expected), true);

  // Tolerates optional Alif Fatha (الْمَسْجِدُ vs اَلْمَسْجِدُ) and accidental spaces
  assert.equal(areWordBankAnswersEqual([' الْـمَسْجِدُ ', 'أَمَامَ', ' الْبَيْتِ'], expected), true);

  // Tolerates subtle Unicode Harakat ordering differences (Shadda+Fatha vs Fatha+Shadda)
  const shaddaThenFatha = 'اَلْمَسْجِدُ';
  const fathaThenShadda = 'مُحَم\u064E\u0651دٌ';
  const normalShadda = 'مُحَم\u0651\u064Eدٌ';
  assert.equal(normalizeWordBankText(fathaThenShadda), normalizeWordBankText(normalShadda));
  assert.equal(areWordBankAnswersEqual([shaddaThenFatha, 'أَمَامَ', 'الْبَيْتِ'], expected), true);

  // Strictly rejects reversed / wrong RTL word order or wrong words
  assert.equal(areWordBankAnswersEqual(['الْبَيْتِ', 'أَمَامَ', 'اَلْمَسْجِدُ'], expected), false);
  assert.equal(areWordBankAnswersEqual(['اَلْمَسْجِدُ', 'خَلْفَ', 'الْبَيْتِ'], expected), false);
  assert.equal(areWordBankAnswersEqual([], expected), false);

  // Works through evaluateQuestionAnswer as well
  const wbQ: LessonQuestion = {
    type: 'wordbank',
    prompt: "'പള്ളി വീടിന് മുന്നിലാണ്' എന്ന് അറബിയിൽ ക്രമീകരിക്കുക",
    words: ['اَلْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ', 'خَلْفَ'],
    isArabicWords: true,
    answer: expected,
  };
  assert.equal(evaluateQuestionAnswer(wbQ, null, ['الْمَسْجِدُ', 'أَمَامَ', 'الْبَيْتِ']).correct, true);
  assert.equal(evaluateQuestionAnswer(wbQ, null, ['الْبَيْتِ', 'أَمَامَ', 'الْمَسْجِدُ']).correct, false);
});

test('all 35 units include fill_blank questions in Lessons 2, 4, 5, and 7 (nodes n2, n5, n6, n7) with 3 vocalized options and Malayalam hints', () => {
  const targetNodeSuffixes = ['_n2', '_n5', '_n6', '_n7'];
  let totalFillBlank = 0;

  for (const unit of UNITS) {
    for (const suffix of targetNodeSuffixes) {
      const node = unit.lessons.find((l) => l.id === `${unit.id}${suffix}`);
      assert.ok(node, `${unit.id}${suffix} must exist`);
      const fbQuestions = node.questions.filter((q) => q.type === 'fill_blank');
      assert.ok(
        fbQuestions.length >= 1,
        `${node.id} must include at least one fill_blank question`
      );
      for (const q of fbQuestions) {
        if (q.type !== 'fill_blank') continue;
        totalFillBlank += 1;
        assert.ok(q.sentence.includes('______'), `${node.id} fill_blank sentence must contain ______`);
        assert.ok(q.hintMl.trim().length > 0, `${node.id} fill_blank must have Malayalam hintMl`);
        assert.equal(q.options.length, 3, `${node.id} fill_blank must have 3 options`);
        assert.ok(q.options.includes(q.answer), `${node.id} fill_blank answer must be in options`);
        assert.ok(q.optionTranslits, `${node.id} fill_blank must include optionTranslits`);
        for (const opt of q.options) {
          assert.ok(
            q.optionTranslits?.[opt],
            `${node.id} fill_blank missing Malayalam transliteration for ${opt}`
          );
        }
        assert.equal(
          shouldShowArabicPromptCard(q),
          false,
          `${node.id} fill_blank uses its own speech bubble UI instead of generic Arabic prompt card`
        );
      }
    }
  }

  assert.equal(totalFillBlank, 200, 'Expected 200 fill_blank questions (4 per unit across 50 units)');

  // Verify Unit 7 includes the canonical masjid preposition sentence
  const u7n5 = UNITS[6].lessons.find((l) => l.id === 'u7_n5');
  assert.ok(u7n5);
  const masjidQ = u7n5.questions.find(
    (q) => q.type === 'fill_blank' && q.sentence === 'أَنَا أَذْهَبُ ______ الْمَسْجِدِ'
  );
  assert.ok(masjidQ && masjidQ.type === 'fill_blank');
  assert.equal(masjidQ.answer, 'إِلَى');
  assert.equal(masjidQ.hintMl, 'ഞാൻ പള്ളിയിലേക്ക് പോകുന്നു');
});

test('Units 11 to 15 have exact theme colors, key vocabulary, 8-node progression, and Unit 15 Jump Here / unlock math', () => {
  const masteryUnits = UNITS.slice(10, 15);
  assert.equal(masteryUnits.length, 5);

  const expectedMeta = [
    { id: 'u11', color: 'bg-[#0D9488]', border: 'border-[#0F766E]' },
    { id: 'u12', color: 'bg-[#0284C7]', border: 'border-[#0369A1]' },
    { id: 'u13', color: 'bg-[#E11D48]', border: 'border-[#BE123C]' },
    { id: 'u14', color: 'bg-[#4F46E5]', border: 'border-[#4338CA]' },
    { id: 'u15', color: 'bg-[#D97706]', border: 'border-[#B45309]' },
  ];

  masteryUnits.forEach((unit, idx) => {
    assert.equal(unit.id, expectedMeta[idx].id);
    assert.equal(unit.theme.bg, expectedMeta[idx].color);
    assert.equal(unit.theme.border, expectedMeta[idx].border);
    assert.equal(unit.lessons.length, unit.number >= VIDEO_CALL_MIN_UNIT_NUMBER ? 10 : 9);
    assert.equal(unit.lessons[3].nodeType, 'chest');
    assert.equal(unit.lessons[unit.lessons.length - 1].nodeType, 'trophy');
    assert.ok(unit.guidebook && unit.guidebook.length === 8, `${unit.id} must have 8 guidebook entries`);
  });

  // Verify key vocabulary coverage across Units 11-15
  const serialized = JSON.stringify(masteryUnits);
  const requiredArabicTerms = [
    'مُعَلِّمٌ',
    'طَبِيبٌ',
    'مُهَنْدِسٌ',
    'مَكْتَبٌ',
    'كَيْفَ الْجَوُّ الْيَوْمَ؟',
    'قَمِيصٌ',
    'ثَوْبٌ',
    'حِذَاءٌ',
    'هَلْ يُوجَدُ لَوْنٌ آخَرُ؟',
    'هَاتِفٌ',
    'أَلُو، مَنْ مَعِي؟',
    'سَأَتَّصِلُ بِكَ لَاحِقًا',
    'جَوَازُ السَّفَرِ',
    'تَأْشِيرَةٌ',
    'أَيْنَ مَكْتَبُ الْجَوَازَاتِ؟',
    'سَفَرًا سَعِيدًا',
  ];
  for (const term of requiredArabicTerms) {
    assert.ok(serialized.includes(term), `Missing required Units 11–15 term: ${term}`);
  }

  // Unit 15 (index 14) unlock & jump test verification (14*9 = 126 nodes)
  const unlockedUpTo15 = unlockLessonsUpToUnit([], 14);
  assert.equal(unlockedUpTo15.length, 126);
  assert.equal(isUnitUnlocked(14, unlockedUpTo15), true);
  assert.equal(isLessonUnlocked('u15_n1', unlockedUpTo15), true);
  assert.equal(isLessonUnlocked('u15_n2', unlockedUpTo15), false);

  const jumpQs = buildUnitJumpQuestions(14);
  assert.equal(jumpQs.length, 15);
  assert.equal(jumpQs.some((q) => isPairsQuestion(q)), true);
});

test('Units 16 to 20 cover Grammar & Long-Sentence Mastery with exact colors, Malayalam grammar guidebooks, signature sentences, and Unit 20 Jump Here math', () => {
  const grammarUnits = UNITS.slice(15, 20);
  assert.equal(grammarUnits.length, 5);

  const expectedMeta = [
    { id: 'u16', color: 'bg-[#7C3AED]', border: 'border-[#6D28D9]' },
    { id: 'u17', color: 'bg-[#0891B2]', border: 'border-[#0E7490]' },
    { id: 'u18', color: 'bg-[#059669]', border: 'border-[#047857]' },
    { id: 'u19', color: 'bg-[#EA580C]', border: 'border-[#C2410C]' },
    { id: 'u20', color: 'bg-[#1D4ED8]', border: 'border-[#1E40AF]' },
  ];

  grammarUnits.forEach((unit, idx) => {
    assert.equal(unit.id, expectedMeta[idx].id);
    assert.equal(unit.theme.bg, expectedMeta[idx].color);
    assert.equal(unit.theme.border, expectedMeta[idx].border);
    assert.equal(unit.lessons.length, 10);
    assert.equal(unit.lessons[3].nodeType, 'chest');
    assert.equal(unit.lessons[6].nodeType, 'video_call');
    assert.equal(unit.lessons[7].nodeType, 'roleplay_cloze');
    assert.equal(unit.lessons[9].nodeType, 'trophy');
    assert.ok(unit.guidebook && unit.guidebook.length === 8, `${unit.id} must have 8 guidebook entries`);
    assert.ok(
      unit.guidebookTip && unit.guidebookTip.includes('വ്യാകരണ നിയമം'),
      `${unit.id} guidebookTip must clearly explain the grammar rule in Malayalam`
    );
  });

  // Verify signature sentences & grammar forms across Units 16-20
  const serialized = JSON.stringify(grammarUnits);
  const requiredGrammarSentences = [
    'هٰذِهِ طَالِبَةٌ مُجْتَهِدَةٌ',
    'عِنْدِي كِتَابَانِ جَدِيدَانِ',
    'أَمْسِ ذَهَبْتُ إِلَى السُّوقِ وَالْيَوْمَ أَذْهَبُ إِلَى الْمَكْتَبِ',
    'الْقَلَمُ الْأَزْرَقُ عَلَى الطَّاوِلَةِ بِجَانِبِ حَقِيبَتِكَ',
    'أَسْتَيْقِظُ مُبَكِّرًا كُلَّ يَوْمٍ لِأَنَّ عَمَلِي يَبْدَأُ فِي السَّاعَةِ الثَّامِنَةِ صَبَاحًا',
    'مُعَلِّمُونَ',
    'طَالِبَاتٌ',
    'كِتَابِي',
    'كِتَابُكَ',
    'كِتَابُهُ',
    'لِأَنَّ',
    'لٰكِنَّ',
    'عِنْدَمَا',
    'أُرِيدُ أَنْ',
  ];
  for (const term of requiredGrammarSentences) {
    assert.ok(serialized.includes(term), `Missing required Units 16–20 grammar term/sentence: ${term}`);
  }

  // Unit 20 (index 19) unlock & jump test verification (14*9 + 5*10 = 176 nodes)
  const unlockedUpTo20 = unlockLessonsUpToUnit([], 19);
  assert.equal(unlockedUpTo20.length, 176);
  assert.equal(isUnitUnlocked(19, unlockedUpTo20), true);
  assert.equal(isLessonUnlocked('u20_n1', unlockedUpTo20), true);
  assert.equal(isLessonUnlocked('u20_n2', unlockedUpTo20), false);

  const jumpQs = buildUnitJumpQuestions(19);
  assert.equal(jumpQs.length, 15);
  assert.equal(jumpQs.some((q) => isPairsQuestion(q)), true);
});

test('Units 21 to 25 cover Advanced Fluency, Gulf Expressions & Proverbs with exact colors, Malayalam guidebooks, required phrases, and Unit 25 Jump Here math', () => {
  const fluencyUnits = UNITS.slice(20, 25);
  assert.equal(fluencyUnits.length, 5);

  const expectedMeta = [
    { id: 'u21', color: 'bg-[#0F766E]', border: 'border-[#115E59]' },
    { id: 'u22', color: 'bg-[#BE123C]', border: 'border-[#9F1239]' },
    { id: 'u23', color: 'bg-[#6D28D9]', border: 'border-[#5B21B6]' },
    { id: 'u24', color: 'bg-[#047857]', border: 'border-[#065F46]' },
    { id: 'u25', color: 'bg-[#B45309]', border: 'border-[#92400E]' },
  ];

  fluencyUnits.forEach((unit, idx) => {
    assert.equal(unit.id, expectedMeta[idx].id);
    assert.equal(unit.theme.bg, expectedMeta[idx].color);
    assert.equal(unit.theme.border, expectedMeta[idx].border);
    assert.equal(unit.lessons.length, 10);
    assert.equal(unit.lessons[3].nodeType, 'chest');
    assert.equal(unit.lessons[6].nodeType, 'video_call');
    assert.equal(unit.lessons[7].nodeType, 'roleplay_cloze');
    assert.equal(unit.lessons[9].nodeType, 'trophy');
    assert.ok(unit.guidebook && unit.guidebook.length === 8, `${unit.id} must have 8 guidebook entries`);
    assert.ok(
      unit.guidebookTip && unit.guidebookTip.length > 40,
      `${unit.id} guidebookTip must clearly explain the rule or cultural expressions in Malayalam`
    );
  });

  const serialized = JSON.stringify(fluencyUnits);
  const requiredFluencyTerms = [
    'سَأُسَافِرُ غَدًا',
    'سَوْفَ نَلْتَقِي فِي الْمَسَاءِ',
    'الْأُسْبُوعَ الْقَادِمَ',
    'اِجْلِسْ',
    'اِفْتَحِ الْبَابَ',
    'اِكْتُبْ رِسَالَةً',
    'لَا تَقْلَقْ',
    'لَا تَتَأَخَّرْ',
    'أَكْبَرُ مِنْ',
    'أَجْمَلُ',
    'أَسْرَعُ',
    'هٰذَا الْهَاتِفُ أَرْخَصُ مِنْ ذٰلِكَ',
    'إِنْ شَاءَ اللّٰهُ',
    'مَا شَاءَ اللّٰهُ',
    'يَعْطِيكَ الْعَافِيَةَ',
    'مَا فِي مُشْكِلَة',
    'تَحْتَ أَمْرِكَ',
    'الْوَقْتُ كَالسَّيْفِ',
    'مَنْ جَدَّ وَجَدَ',
    'اَلصَّبْرُ مِفْتَاحُ الْفَرَجِ',
  ];
  for (const term of requiredFluencyTerms) {
    assert.ok(serialized.includes(term), `Missing required Units 21–25 fluency/proverb term: ${term}`);
  }

  // Unit 25 (index 24) unlock & jump test verification (14*9 + 10*10 = 226 nodes)
  const unlockedUpTo25 = unlockLessonsUpToUnit([], 24);
  assert.equal(unlockedUpTo25.length, 226);
  assert.equal(isUnitUnlocked(24, unlockedUpTo25), true);
  assert.equal(isLessonUnlocked('u25_n1', unlockedUpTo25), true);
  assert.equal(isLessonUnlocked('u25_n2', unlockedUpTo25), false);

  const jumpQs = buildUnitJumpQuestions(24);
  assert.equal(jumpQs.length, 15);
  assert.equal(jumpQs.some((q) => isPairsQuestion(q)), true);
});

test('Units 26 to 30 cover Core Arabic Grammar Mastery (Kaana, Inna, Passive, Participles, Conditionals) with exact colors, I-rab guidebooks, and Unit 30 Jump Here math', () => {
  const coreGrammarUnits = UNITS.slice(25, 30);
  assert.equal(coreGrammarUnits.length, 5);

  const expectedMeta = [
    { id: 'u26', color: 'bg-[#059669]', border: 'border-[#047857]' },
    { id: 'u27', color: 'bg-[#2563EB]', border: 'border-[#1D4ED8]' },
    { id: 'u28', color: 'bg-[#7C3AED]', border: 'border-[#6D28D9]' },
    { id: 'u29', color: 'bg-[#0D9488]', border: 'border-[#0F766E]' },
    { id: 'u30', color: 'bg-[#B45309]', border: 'border-[#92400E]' },
  ];

  coreGrammarUnits.forEach((unit, idx) => {
    assert.equal(unit.id, expectedMeta[idx].id);
    assert.equal(unit.theme.bg, expectedMeta[idx].color);
    assert.equal(unit.theme.border, expectedMeta[idx].border);
    assert.equal(unit.lessons.length, 10);
    assert.equal(unit.lessons[3].nodeType, 'chest');
    assert.equal(unit.lessons[6].nodeType, 'video_call');
    assert.equal(unit.lessons[7].nodeType, 'roleplay_cloze');
    assert.equal(unit.lessons[9].nodeType, 'trophy');
    assert.ok(unit.guidebook && unit.guidebook.length === 8, `${unit.id} must have 8 guidebook entries`);
    assert.ok(
      unit.guidebookTip && unit.guidebookTip.includes('വ്യാകരണ നിയമം'),
      `${unit.id} guidebookTip must clearly explain the grammar & I'rab rule in Malayalam`
    );
  });

  const serialized = JSON.stringify(coreGrammarUnits);
  const requiredCoreGrammarTerms = [
    'كَانَ الْبَيْتُ كَبِيرًا',
    'لَيْسَ الِامْتِحَانُ صَعْبًا',
    'أَصْبَحَ',
    'مَا زَالَ',
    'إِنَّ الصَّبْرَ جَمِيلٌ',
    'لَعَلَّ الْفَرَجَ قَرِيبٌ',
    'لٰكِنَّ',
    'لَيْتَ',
    'كَأَنَّ',
    'فُتِحَ الْبَابُ',
    'يُكْتَبُ الدَّرْسُ',
    'خُلِقَ الْإِنْسَانُ',
    'كَاتِبٌ',
    'مَكْتُوبٌ',
    'عَالِمٌ',
    'مَعْلُومٌ',
    'فَاتِحٌ',
    'مَفْتُوحٌ',
    'مَنْ يَجْتَهِدْ يَنْجَحْ',
    'إِذَا جَاءَ نَصْرُ اللّٰهِ',
  ];
  for (const term of requiredCoreGrammarTerms) {
    assert.ok(serialized.includes(term), `Missing required Units 26–30 grammar term: ${term}`);
  }

  // Unit 30 (index 29) unlock & jump test verification (14*9 + 15*10 = 276 nodes)
  const unlockedUpTo30 = unlockLessonsUpToUnit([], 29);
  assert.equal(unlockedUpTo30.length, 276);
  assert.equal(isUnitUnlocked(29, unlockedUpTo30), true);
  assert.equal(isLessonUnlocked('u30_n1', unlockedUpTo30), true);
  assert.equal(isLessonUnlocked('u30_n2', unlockedUpTo30), false);

  const jumpQs = buildUnitJumpQuestions(29);
  assert.equal(jumpQs.length, 15);
  assert.equal(jumpQs.some((q) => isPairsQuestion(q)), true);
});

test('Units 31 to 35 cover Classical & Modern Arabic Syntax (Relative Pronouns, Nasb, Jazm, Idafa/Naat, Numbers 11-100) with exact colors, I-rab guidebooks, and Unit 35 Jump Here math', () => {
  const syntaxUnits = UNITS.slice(30, 35);
  assert.equal(syntaxUnits.length, 5);

  const expectedMeta = [
    { id: 'u31', color: 'bg-[#4338CA]', border: 'border-[#3730A3]' },
    { id: 'u32', color: 'bg-[#BE123C]', border: 'border-[#9F1239]' },
    { id: 'u33', color: 'bg-[#0F766E]', border: 'border-[#115E59]' },
    { id: 'u34', color: 'bg-[#6D28D9]', border: 'border-[#5B21B6]' },
    { id: 'u35', color: 'bg-[#B45309]', border: 'border-[#92400E]' },
  ];

  syntaxUnits.forEach((unit, idx) => {
    assert.equal(unit.id, expectedMeta[idx].id);
    assert.equal(unit.theme.bg, expectedMeta[idx].color);
    assert.equal(unit.theme.border, expectedMeta[idx].border);
    assert.equal(unit.lessons.length, 10);
    assert.equal(unit.lessons[3].nodeType, 'chest');
    assert.equal(unit.lessons[6].nodeType, 'video_call');
    assert.equal(unit.lessons[7].nodeType, 'roleplay_cloze');
    assert.equal(unit.lessons[9].nodeType, 'trophy');
    assert.ok(unit.guidebook && unit.guidebook.length === 8, `${unit.id} must have 8 guidebook entries`);
    assert.ok(
      unit.guidebookTip && unit.guidebookTip.includes('വ്യാകരണ നിയമം'),
      `${unit.id} guidebookTip must clearly explain the syntax & I'rab rule in Malayalam`
    );
  });

  const serialized = JSON.stringify(syntaxUnits);
  const requiredSyntaxTerms = [
    'اَلطَّالِبُ الَّذِي يَجْتَهِدُ يَنْجَحُ',
    'اَلْمَدْرَسَةُ الَّتِي أَدْرُسُ فِيهَا كَبِيرَةٌ',
    'الَّذِينَ',
    'اللَّاتِي',
    'أُرِيدُ أَنْ أَتَعَلَّمَ اللُّغَةَ الْعَرَبِيَّةَ',
    'لَنْ أَنْسَى هٰذَا الْيَوْمَ',
    'كَيْ',
    'لِكَيْ',
    'لَمْ يَحْضُرِ الطَّالِبُ أَمْسِ',
    'لَا تَكْذِبْ أَبَدًا',
    'لَمَّا',
    'بَابُ الْمَسْجِدِ مَفْتُوحٌ',
    'اَلْبَابُ الْكَبِيرُ مَفْتُوحٌ',
    'أَحَدَ عَشَرَ كَوْكَبًا',
    'عِشْرُونَ طَالِبًا',
    'مِائَةُ كِتَابٍ',
  ];
  for (const term of requiredSyntaxTerms) {
    assert.ok(serialized.includes(term), `Missing required Units 31–35 syntax term: ${term}`);
  }

  // Unit 35 (index 34) unlock & jump test verification (14*9 + 20*10 = 326 nodes)
  const unlockedUpTo35 = unlockLessonsUpToUnit([], 34);
  assert.equal(unlockedUpTo35.length, 326);
  assert.equal(isUnitUnlocked(34, unlockedUpTo35), true);
  assert.equal(isLessonUnlocked('u35_n1', unlockedUpTo35), true);
  assert.equal(isLessonUnlocked('u35_n2', unlockedUpTo35), false);

  const jumpQs = buildUnitJumpQuestions(34);
  assert.equal(jumpQs.length, 15);
  assert.equal(jumpQs.some((q) => isPairsQuestion(q)), true);
});

test('fill_blank supports buildFilledSentence, Fisher-Yates shuffling, audio preloading, and Mistake Review re-queue', () => {
  const sampleFb: LessonQuestion = {
    type: 'fill_blank',
    prompt: 'വിട്ടുപോയ ഭാഗം പൂരിപ്പിക്കുക',
    sentence: 'أَنَا أَذْهَبُ ______ الْمَسْجِدِ',
    hintMl: 'ഞാൻ പള്ളിയിലേക്ക് പോകുന്നു',
    avatar: '🦉',
    options: ['إِلَى', 'مِنْ', 'فِي'],
    optionTranslits: { 'إِلَى': 'ഇല', 'مِنْ': 'മിൻ', 'فِي': 'ഫീ' },
    answer: 'إِلَى',
  };

  // 1. Complete filled sentence construction & answer evaluation
  assert.equal(
    buildFilledSentence(sampleFb.sentence, sampleFb.answer),
    'أَنَا أَذْهَبُ إِلَى الْمَسْجِدِ'
  );
  const goodEval = evaluateQuestionAnswer(sampleFb, 'إِلَى', []);
  assert.equal(goodEval.correct, true);
  assert.equal(goodEval.expectedDisplay, 'أَنَا أَذْهَبُ إِلَى الْمَسْجِدِ');
  const badEval = evaluateQuestionAnswer(sampleFb, 'مِنْ', []);
  assert.equal(badEval.correct, false);
  assert.equal(badEval.expectedDisplay, 'أَنَا أَذْهَبُ إِلَى الْمَسْجِدِ');

  // 2. Audio preloader collects all 3 choices + the complete filled Arabic sentence
  const audioTexts = collectQuestionArabicTexts(sampleFb);
  assert.deepEqual(audioTexts, ['إِلَى', 'مِنْ', 'فِي', 'أَنَا أَذْهَبُ إِلَى الْمَسْجِدِ']);

  // 3. prepareSessionQuestions shuffles all 3 options across all positions while keeping answer intact
  const seenPositions = new Set<number>();
  for (let i = 0; i < 40; i++) {
    const [prepared] = prepareSessionQuestions([sampleFb]);
    assert.equal(prepared.type, 'fill_blank');
    if (prepared.type === 'fill_blank') {
      assert.equal(prepared.options.length, 3);
      assert.ok(prepared.options.includes('إِلَى'));
      seenPositions.add(prepared.options.indexOf('إِلَى'));
    }
  }
  assert.equal(seenPositions.size, 3, 'Expected fill_blank answer to shuffle across all 3 positions');

  // 4. Mistake Review Queue re-queues missed fill_blank with isReview: true only in lesson mode
  const requeued = enqueueMistakeForReview([sampleFb], sampleFb, 'lesson');
  assert.equal(requeued.length, 2);
  assert.equal(requeued[1].isReview, true);
  assert.equal(requeued[1].type, 'fill_blank');
  if (requeued[1].type === 'fill_blank') {
    assert.equal(requeued[1].answer, 'إِلَى');
    assert.ok(requeued[1].options.includes('إِلَى'));
  }
  assert.equal(enqueueMistakeForReview([sampleFb], sampleFb, 'placement').length, 1);
  assert.equal(enqueueMistakeForReview([sampleFb], sampleFb, 'jump').length, 1);
});

test('buildLessonSessionQuestions delivers 10-12 unique balanced 5-type questions across all 350 non-chest nodes in all 50 units', () => {
  let deterministicSeed = 42;
  const seededRng = () => {
    deterministicSeed = (deterministicSeed * 1664525 + 1013904223) % 4294967296;
    return deterministicSeed / 4294967296;
  };

  let checkedNodes = 0;
  for (let uIdx = 0; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const priorCompleted = unlockLessonsUpToUnit([], uIdx);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call' || lesson.nodeType === 'roleplay_cloze') continue;
      checkedNodes += 1;

      const session = buildLessonSessionQuestions(lesson, priorCompleted, UNITS, seededRng);
      assert.ok(
        session.length >= 10 && session.length <= 12,
        `${lesson.id} expected 10-12 questions, got ${session.length}`
      );
      if (lesson.nodeType === 'trophy') {
        assert.equal(session.length, 12, `${lesson.id} trophy node must deliver exactly 12 questions`);
      }

      // Zero duplicate questions inside the same session
      const fingerprints = new Set(session.map((q) => getQuestionFingerprint(q)));
      assert.equal(
        fingerprints.size,
        session.length,
        `${lesson.id} session contains duplicate questions`
      );

      // All 5 question types must be present
      const presentTypes = new Set(session.map((q) => q.type));
      for (const t of ALL_QUESTION_TYPES) {
        assert.ok(
          presentTypes.has(t),
          `${lesson.id} session is missing question type "${t}" (has: ${[...presentTypes].join(', ')})`
        );
      }

      // Spaced Repetition: 2 earlier-unit review questions whenever prior units are completed
      const srQuestions = session.filter((q) => q.isSpacedRepetition === true);
      if (uIdx > 0) {
        assert.equal(
          srQuestions.length,
          2,
          `${lesson.id} should include 2 Spaced-Repetition review questions from earlier completed units`
        );
        for (const sr of srQuestions) {
          assert.equal(sr.isReview, undefined, `${lesson.id} SR question must not be marked as isReview`);
        }
      } else {
        assert.equal(srQuestions.length, 0, `${lesson.id} in Unit 1 has no earlier units for SR`);
      }

      // Zero prompt/option mismatch or answer-spoiling prompt cards (handcrafted + dynamic)
      for (const q of session) {
        if (q.type === 'mcq' || q.type === 'listen' || q.type === 'fill_blank') {
          assert.ok(
            q.options.includes(q.answer),
            `${lesson.id} shuffled options must include exact answer "${q.answer}"`
          );
        }
        if (q.type === 'mcq') {
          if (q.isArabicOption && q.arabic) {
            assert.notEqual(
              q.arabic.trim(),
              q.answer.trim(),
              `${lesson.id} spoils Arabic answer in prompt card`
            );
          }
          // Verify no question asks for Arabic phrase while offering the exact prompt quote as option
          const quotedMatch = q.prompt.match(/'([^']+)'/);
          if (quotedMatch && q.prompt.includes('എങ്ങനെ') && !q.isArabicOption) {
            assert.equal(
              q.options.some((o) => o.trim() === quotedMatch[1].trim()),
              false,
              `${lesson.id} duplicates quoted prompt "${quotedMatch[1]}" as Malayalam option`
            );
          }
        }
      }
    }
  }
  assert.equal(checkedNodes, 350, 'Expected 350 non-chest lesson nodes across 50 units');

  // Verify the exact Unit 8 price question and Unit 6 green tree question have Arabic options and no spoiling prompt card
  const u8n2 = UNITS[7].lessons[1];
  const priceQ = u8n2.questions.find((q) => q.prompt.includes('ഇതിന് എത്ര വിലയാണ്'));
  assert.ok(priceQ && priceQ.type === 'mcq');
  assert.equal(priceQ.isArabicOption, true);
  assert.equal(priceQ.answer, 'بِكَمْ هٰذَا؟');
  assert.equal(shouldShowArabicPromptCard(priceQ), false);

  const u6n5 = UNITS[5].lessons[4];
  const greenTreeQ = u6n5.questions.find((q) => q.prompt.includes('പച്ച മരം'));
  assert.ok(greenTreeQ && greenTreeQ.type === 'mcq');
  assert.equal(greenTreeQ.isArabicOption, true);
  assert.equal(greenTreeQ.answer, 'شَجَرَةٌ خَضْرَاءُ');
  assert.equal(shouldShowArabicPromptCard(greenTreeQ), false);
});

test('all 50 units have Interactive Arabic Story on Node 5 with 5-6 vocalized lines, 2 checks, audio extraction, and Unit 15 Missing Passport story', () => {
  assert.equal(Object.keys(UNIT_STORIES).length, 50);

  for (const unit of UNITS) {
    const node5 = unit.lessons[4];
    assert.equal(node5.id, `${unit.id}_n5`);
    assert.equal(node5.nodeType, 'story');
    assert.equal(node5.icon, '📖');
    assert.ok(node5.story, `${node5.id} must attach a UnitStory`);

    const story = node5.story;
    assert.equal(story.characters.length, 2, `${unit.id} story must have 2 named characters`);
    assert.ok(story.titleAr.trim().length > 0 && /[\u0600-\u06FF]/.test(story.titleAr));
    assert.ok(story.titleMl.trim().length > 0);
    assert.ok(story.titleTr.trim().length > 0);

    const lines = story.steps.filter((s) => s.kind === 'line');
    const checks = story.steps.filter((s) => s.kind === 'check');
    assert.ok(
      lines.length >= 5 && lines.length <= 6,
      `${unit.id} story must have 5-6 dialogue lines, got ${lines.length}`
    );
    assert.equal(checks.length, 2, `${unit.id} story must have 2 mid-story comprehension checks`);

    for (const line of lines) {
      if (line.kind !== 'line') continue;
      assert.ok(line.speaker === 0 || line.speaker === 1);
      assert.ok(/[\u0600-\u06FF]/.test(line.ar), `${unit.id} story line must contain Arabic script`);
      assert.ok(line.tr.trim().length > 0, `${unit.id} story line must include Malayalam transliteration`);
      assert.ok(line.ml.trim().length > 0, `${unit.id} story line must include Malayalam meaning`);
    }

    for (const check of checks) {
      if (check.kind !== 'check') continue;
      assert.ok(check.options.length >= 3, `${unit.id} story check needs >= 3 options`);
      assert.ok(check.options.includes(check.answer), `${unit.id} story check answer must be in options`);
      assert.equal(evaluateStoryCheckAnswer(check, check.answer).correct, true);
      const wrongOpt = check.options.find((o) => o !== check.answer) ?? '__wrong__';
      assert.equal(evaluateStoryCheckAnswer(check, wrongOpt).correct, false);
    }

    // Audio preloader collects story title and dialogue lines
    const texts = collectStoryArabicTexts(story);
    assert.ok(texts.includes(story.titleAr));
    assert.ok(texts.length >= 6);
  }

  // Unit 15 signature Missing Passport story
  const u15Story = UNIT_STORIES.u15;
  assert.equal(u15Story.titleAr, 'جَوَازُ السَّفَرِ الْمَفْقُودُ');
  assert.equal(u15Story.titleMl, 'കാണാതായ പാസ്പോർട്ട്');

  // prepareStorySteps shuffles check options without mutating original story
  const origCheck = u15Story.steps.find((s) => s.kind === 'check');
  assert.ok(origCheck && origCheck.kind === 'check');
  const seenPos = new Set<number>();
  for (let i = 0; i < 40; i++) {
    const prepared = prepareStorySteps(u15Story);
    const prepCheck = prepared.find((s) => s.kind === 'check');
    assert.ok(prepCheck && prepCheck.kind === 'check');
    assert.ok(prepCheck.options.includes(prepCheck.answer));
    seenPos.add(prepCheck.options.indexOf(prepCheck.answer));
  }
  assert.ok(seenPos.size >= 2, 'Story check options should shuffle across positions');
});

test('Review (+5 XP, 5 questions) and Legendary (+40 XP, 10 zero-hint questions, 3 hearts, crown persistence) work cleanly', () => {
  assert.equal(REVIEW_XP_REWARD, 5);
  assert.equal(REVIEW_QUESTION_COUNT, 5);
  assert.equal(LEGENDARY_XP_REWARD, 40);
  assert.equal(LEGENDARY_QUESTION_COUNT, 10);
  assert.equal(LEGENDARY_HEARTS, 3);
  assert.equal(STORY_XP_REWARD, 15);

  const sampleNode = UNITS[14].lessons[1]; // u15_n2
  const reviewQs = buildReviewSessionQuestions(sampleNode, UNITS);
  assert.equal(reviewQs.length, 5);
  assert.equal(new Set(reviewQs.map((q) => getQuestionFingerprint(q))).size, 5);

  const legendaryQs = buildLegendarySessionQuestions(sampleNode, UNITS);
  assert.equal(legendaryQs.length, 10);
  assert.equal(new Set(legendaryQs.map((q) => getQuestionFingerprint(q))).size, 10);

  // Story outcome awards +15 XP and marks node complete
  const storyOutcome = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'story',
    lessonId: 'u15_n5',
    targetUnitIndex: null,
    score: 2,
    totalQuestions: 2,
    xpReward: STORY_XP_REWARD,
  });
  assert.equal(storyOutcome.earnedXp, 15);
  const afterStory = applySessionResult(baseUser, storyOutcome);
  assert.equal(afterStory.xp, 15);
  assert.ok(afterStory.completedLessons.includes('u15_n5'));

  // Review outcome awards +5 XP and does not mark legendary
  const reviewOutcome = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'review',
    lessonId: 'u15_n2',
    targetUnitIndex: null,
    score: 5,
    totalQuestions: 5,
    xpReward: REVIEW_XP_REWARD,
  });
  assert.equal(reviewOutcome.earnedXp, 5);
  assert.equal(Boolean(reviewOutcome.markLegendary), false);
  const afterReview = applySessionResult(afterStory, reviewOutcome);
  assert.equal(afterReview.xp, 20);
  assert.deepEqual(afterReview.legendaryLessons ?? [], []);

  // Legendary outcome awards +40 XP and persists legendaryLessons crown idempotently
  const legendaryOutcome = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'legendary',
    lessonId: 'u15_n2',
    targetUnitIndex: null,
    score: 10,
    totalQuestions: 10,
    xpReward: LEGENDARY_XP_REWARD,
  });
  assert.equal(legendaryOutcome.earnedXp, 40);
  assert.equal(legendaryOutcome.markLegendary, true);
  assert.equal(legendaryOutcome.emoji, '👑');
  const afterLegendary = applySessionResult(afterReview, legendaryOutcome);
  assert.equal(afterLegendary.xp, 60);
  assert.deepEqual(afterLegendary.legendaryLessons, ['u15_n2']);

  // Repeating Legendary doesn't duplicate the lessonId in legendaryLessons
  const afterLegendaryAgain = applySessionResult(afterLegendary, legendaryOutcome);
  assert.equal(afterLegendaryAgain.xp, 100);
  assert.deepEqual(afterLegendaryAgain.legendaryLessons, ['u15_n2']);
});

test('formatForArabicTTS preserves single-word final Harakat and applies Sun-letter assimilation, Hamzat al-Wasl elision, and multi-word pausal Sukoon', () => {
  // 1. Single-word taps preserve exact final Harakat ("Al-masjidu") while applying Sun-letter assimilation
  assert.equal(formatForArabicTTS('الْمَسْجِدُ'), 'الْمَسْجِدُ');
  assert.equal(formatForArabicTTS('كَالْمَاءِ'), 'كَالْمَاءِ');
  assert.equal(formatForArabicTTS('كَالْبَيْتِ'), 'كَالْبَيْتِ');
  assert.equal(formatForArabicTTS('كَالسَّيْفِ'), 'كَسَّيْفِ');
  assert.equal(formatForArabicTTS('بِالسَّيَّارَةِ'), 'بِسَّيَّارَةِ');
  assert.equal(formatForArabicTTS('وَالشَّمْسُ'), 'وَشَّمْسُ');
  assert.equal(formatForArabicTTS('فَالسَّفَرُ'), 'فَسَّفَرُ');
  assert.equal(formatForArabicTTS('لِلسَّفَرِ'), 'لِسَّفَرِ');

  // 2. Full multi-word sentences apply Sun-letter assimilation, Hamzat al-Wasl elision, and end-of-sentence pausal Sukoon
  assert.equal(formatForArabicTTS('السَّلَامُ عَلَيْكُمْ'), 'اسَّلَامُ عَلَيْكُمْ');
  assert.equal(formatForArabicTTS('أَيْنَ الْمَسْجِدُ؟'), 'أَيْنَ الْمَسْجِدْ؟');
  assert.equal(formatForArabicTTS('الْوَقْتُ كَالسَّيْفِ'), 'الْوَقْتُ كَسَّيْفْ');
  assert.equal(
    formatForArabicTTS('الْوَقْتُ كَالسَّيْفِ إِنْ لَمْ تَقْطَعْهُ قَطَعَكَ'),
    'الْوَقْتُ كَسَّيْفِ إِنْ لَمْ تَقْطَعْهُ قَطَعَكْ'
  );

  // 3. Tanween Fath (-an) stays intact
  assert.equal(formatForArabicTTS('شُكْرًا'), 'شُكْرًا');
  assert.equal(formatForArabicTTS('مَرْحَبًا'), 'مَرْحَبًا');
  assert.equal(formatForArabicTTS('سَفَرًا سَعِيدًا'), 'سَفَرًا سَعِيدًا');

  // 4. Single-letter Harakat syllables stay intact for Alphabet & Unit 1
  assert.equal(formatForArabicTTS('ب'), 'ب');
  assert.equal(formatForArabicTTS('بَ'), 'بَ');
  assert.equal(formatForArabicTTS('جِ'), 'جِ');
  assert.equal(formatForArabicTTS('تُ'), 'تُ');

  // 5. Divine Name Allah is never stripped of its Lam
  assert.equal(formatForArabicTTS('إِنْ شَاءَ اللّٰهُ'), 'إِنْ شَاءَ اللّٰهْ');
  assert.equal(formatForArabicTTS('الْحَمْدُ لِلّٰهِ'), 'الْحَمْدُ لِلّٰهْ');

  // 6. Hamed Neural URL encodes the formatted pronunciation while UI keeps original Arabic
  assert.equal(
    buildHamedNeuralTtsUrl('الْوَقْتُ كَالسَّيْفِ'),
    `speech://ar-SA-HamedNeural?text=${encodeURIComponent('الْوَقْتُ كَسَّيْفْ')}`
  );
  assert.equal(
    buildHamedNeuralTtsUrl('الْمَسْجِدُ'),
    `speech://ar-SA-HamedNeural?text=${encodeURIComponent('الْمَسْجِدُ')}`
  );

  // 7. Verify Malayalam transliterations for كَالسَّيْفِ / كَالْمَاءِ / كَالْبَيْتِ match natural spoken Arabic
  const u25n2 = UNITS[24].lessons[1];
  const swordFb = u25n2.questions.find(
    (q) => q.type === 'fill_blank' && q.options.includes('كَالسَّيْفِ')
  );
  assert.ok(swordFb && swordFb.type === 'fill_blank');
  assert.equal(swordFb.optionTranslits?.['كَالسَّيْفِ'], 'കസ്സയ്ഫ്');
  assert.equal(swordFb.optionTranslits?.['كَالْمَاءِ'], 'കൽമാഅ്');
  assert.equal(swordFb.optionTranslits?.['كَالْبَيْتِ'], 'കൽബയ്ത്');

  // 8. Connected Hamzatul Wasl prepositions before ال
  assert.equal(formatForArabicTTS('فِي الْمَسْجِدِ'), 'فِلْمَسْجِدْ');
  assert.equal(formatForArabicTTS('فِي السُّوقِ'), 'فِسُّوقْ');
  assert.equal(formatForArabicTTS('أَنَا أَذْهَبُ إِلَى الْمَسْجِدِ'), 'أَنَا أَذْهَبُ إِلَلْمَسْجِدْ');
  assert.equal(formatForArabicTTS('الْكِتَابُ عَلَى الطَّاوِلَةِ'), 'الْكِتَابُ عَلَطَّاوِلَةْ');
  assert.equal(formatForArabicTTS('أَنَا مِنَ الْهِنْدِ'), 'أَنَا مِنَلْهِنْدْ');
  assert.equal(formatForArabicTTS('فِي اللّٰهِ'), 'فِي اللّٰهْ');
});

test('hisnmuslim.com Du-a MP3 routing and exclusive ar-SA-HamedNeural prioritization with ar-SA offline fallback work accurately', () => {
  // 1. Direct MP3 endpoints from hisnmuslim.com for Du'as & Dhikr
  const duaExpectations: Array<[string, string]> = [
    ['بِسْمِ اللّٰهِ تَوَكَّلْتُ عَلَى اللّٰهِ', 'https://www.hisnmuslim.com/audio/ar/16.mp3'],
    ['جَزَاكَ اللّٰهُ خَيْرًا', 'https://www.hisnmuslim.com/audio/ar/198.mp3'],
    ['غُفْرَانَكَ', 'https://www.hisnmuslim.com/audio/ar/11.mp3'],
    ['اَلْحَمْدُ لِلّٰهِ الَّذِي أَحْيَانَا', 'https://www.hisnmuslim.com/audio/ar/1.mp3'],
    ['سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ', 'https://www.hisnmuslim.com/audio/ar/91.mp3'],
    ['اللّٰهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبْثِ وَالْخَبَائِثِ', 'https://www.hisnmuslim.com/audio/ar/10.mp3'],
  ];

  for (const [duaText, expectedUrl] of duaExpectations) {
    assert.ok(normalizeDuaLookupKey(duaText).length > 0);
    assert.equal(getDuaAudioUrl(duaText), expectedUrl);
    assert.equal(buildArabicTtsUrl(duaText), expectedUrl);

    const sources = buildArabicAudioSources(duaText);
    assert.equal(sources.length, 1);
    assert.equal(sources[0].provider, 'hisnmuslim');
    assert.equal(sources[0].url, expectedUrl);
    assert.equal(sources[0].crossOrigin, true);
  }

  // Non-Du'a lesson sentence must NOT accidentally match HisnMuslim MP3
  assert.equal(getDuaAudioUrl('كَالسَّيْفِ'), null);
  assert.equal(getDuaAudioUrl('أَيْنَ الْمَسْجِدُ؟'), null);

  // 2. Exclusive Hamed Neural primary voice + ar-SA offline fallback
  const espeakVoice = { name: 'Arabic eSpeak', lang: 'ar' };
  const googleVoice = { name: 'Google العربية', lang: 'ar-SA' };
  const magedVoice = { name: 'Maged', lang: 'ar-SA' };
  const hamedVoice = { name: 'Microsoft Hamed Online (Natural) - Arabic (Saudi Arabia)', lang: 'ar-SA' };
  const englishVoice = { name: 'Microsoft Aria Online (Natural) - English', lang: 'en-US' };

  assert.equal(selectBestArabicVoice([englishVoice]), null);
  assert.equal(selectBestArabicVoice([englishVoice, espeakVoice]), espeakVoice);
  assert.equal(isHamedNeuralVoice(espeakVoice), false);
  assert.equal(isHamedNeuralVoice(googleVoice), false);
  assert.equal(isHamedNeuralVoice(magedVoice), false);
  assert.equal(isHamedNeuralVoice(hamedVoice), true);
  assert.equal(isPremiumNeuralArabicVoice(hamedVoice), true);
  assert.equal(isPremiumNeuralArabicVoice(magedVoice), false);

  // When offline / Hamed unavailable, gracefully falls back to ar-SA voices
  assert.equal(selectBestArabicVoice([espeakVoice, googleVoice]), googleVoice);
  assert.equal(selectBestArabicVoice([espeakVoice, magedVoice]), magedVoice);

  // Whenever Hamed Neural is available, Hamed wins exclusively over all other voices
  assert.equal(selectBestArabicVoice([espeakVoice, googleVoice, magedVoice, hamedVoice]), hamedVoice);
});

test('all 35 units include all 3 Arabic Radio / Podcast formats (radio_tf, radio_select3, radio_mcq) on Node 6 with valid clips, distractors, and Audio-Only First gating', () => {
  let trueCount = 0;
  let falseCount = 0;

  for (const unit of UNITS) {
    const node6 = unit.lessons[5];
    assert.equal(node6.id, `${unit.id}_n6`);
    assert.equal(node6.nodeType, 'listening');

    const tfQ = node6.questions.find((q) => q.type === 'radio_tf');
    const select3Q = node6.questions.find((q) => q.type === 'radio_select3');
    const mcqQ = node6.questions.find((q) => q.type === 'radio_mcq');

    assert.ok(tfQ && tfQ.type === 'radio_tf', `${node6.id} must include radio_tf`);
    assert.ok(select3Q && select3Q.type === 'radio_select3', `${node6.id} must include radio_select3`);
    assert.ok(mcqQ && mcqQ.type === 'radio_mcq', `${node6.id} must include radio_mcq`);

    if (tfQ.answer) trueCount += 1;
    else falseCount += 1;

    // Audio-Only First + pure vocalized Arabic + non-empty transcript/translation for all 3 formats
    for (const pq of [tfQ, select3Q, mcqQ]) {
      assert.equal(isPodcastQuestion(pq), true);
      assert.equal(
        shouldShowArabicPromptCard(pq),
        false,
        `${node6.id} ${pq.type} must be Audio-Only First (no standard Arabic prompt card)`
      );
      assert.ok(/[\u0621-\u064A]/.test(pq.arabic), `${node6.id} ${pq.type} needs Arabic audio text`);
      assert.equal(
        /[\u0D00-\u0D7F]/.test(pq.arabic),
        false,
        `${node6.id} ${pq.type} spoken Arabic clip must not contain Malayalam characters`
      );
      assert.ok(pq.translit.trim().length > 0, `${node6.id} ${pq.type} needs Malayalam translit`);
      assert.ok(pq.transcriptAr.trim().length > 0, `${node6.id} ${pq.type} needs transcriptAr`);
      assert.ok(pq.transcriptMl.trim().length > 0, `${node6.id} ${pq.type} needs transcriptMl`);
      assert.ok(
        pq.callerAvatar === '🧕' || pq.callerAvatar === '🧔',
        `${node6.id} ${pq.type} callerAvatar must be 🧕 or 🧔`
      );
      const audioClips = collectQuestionArabicTexts(pq);
      assert.ok(audioClips.includes(pq.arabic.trim()), `${node6.id} ${pq.type} must preload spoken audio`);
    }

    // radio_tf checks
    assert.ok(tfQ.statementMl.trim().length > 0);
    assert.equal(typeof tfQ.answer, 'boolean');

    // radio_select3 checks: 5 unique chips (3 spoken in audio + 2 non-overlapping distractors)
    assert.equal(select3Q.words.length, 5, `${node6.id} radio_select3 must have 5 word chips`);
    assert.equal(select3Q.answers.length, 3, `${node6.id} radio_select3 must have 3 spoken answers`);
    const normalizedWords = select3Q.words.map((w) => normalizeWordBankText(w));
    assert.equal(new Set(normalizedWords).size, 5, `${node6.id} radio_select3 word chips must be unique`);
    const clipNorm = normalizeWordBankText(select3Q.arabic);
    for (const ans of select3Q.answers) {
      assert.ok(select3Q.words.includes(ans), `${node6.id} radio_select3 answer "${ans}" must be in words`);
      assert.ok(
        clipNorm.includes(normalizeWordBankText(ans)),
        `${node6.id} radio_select3 answer "${ans}" must appear in spoken clip "${select3Q.arabic}"`
      );
    }
    const answerSet = new Set(select3Q.answers.map((a) => normalizeWordBankText(a)));
    const distractors = select3Q.words.filter((w) => !answerSet.has(normalizeWordBankText(w)));
    assert.equal(distractors.length, 2, `${node6.id} radio_select3 must have exactly 2 distractors`);

    // radio_mcq checks: 3 unique Malayalam choices containing exact answer
    assert.equal(mcqQ.options.length, 3, `${node6.id} radio_mcq must have 3 vertically stacked options`);
    assert.equal(new Set(mcqQ.options).size, 3, `${node6.id} radio_mcq options must be unique`);
    assert.ok(mcqQ.options.includes(mcqQ.answer), `${node6.id} radio_mcq options must include exact answer`);
  }

  assert.ok(trueCount >= 15 && falseCount >= 15, `Expected balanced True/False mix across 35 units, got ${trueCount}T/${falseCount}F`);
});

test('Podcast evaluation, Fisher-Yates shuffling, Mistake Review Queue, and 10-12 session weaving work accurately', () => {
  const u2n6 = UNITS[1].lessons[5];
  const tfQ = u2n6.questions.find((q) => q.type === 'radio_tf')!;
  const select3Q = u2n6.questions.find((q) => q.type === 'radio_select3')!;
  const mcqQ = u2n6.questions.find((q) => q.type === 'radio_mcq')!;
  assert.equal(tfQ.type, 'radio_tf');
  assert.equal(select3Q.type, 'radio_select3');
  assert.equal(mcqQ.type, 'radio_mcq');

  // 1. Evaluation: radio_tf
  assert.equal(evaluateQuestionAnswer(tfQ, String(tfQ.answer), []).correct, true);
  assert.equal(evaluateQuestionAnswer(tfQ, String(!tfQ.answer), []).correct, false);

  // 2. Evaluation: radio_select3 (order-independent, diacritic-tolerant, requires exactly 3)
  assert.equal(areRadioSelect3AnswersEqual([...select3Q.answers].reverse(), select3Q.answers), true);
  assert.equal(evaluateQuestionAnswer(select3Q, null, [...select3Q.answers].reverse()).correct, true);
  assert.equal(evaluateQuestionAnswer(select3Q, null, select3Q.answers.slice(0, 2)).correct, false);
  const wrongChip = select3Q.words.find((w) => !select3Q.answers.includes(w))!;
  assert.equal(
    evaluateQuestionAnswer(select3Q, null, [select3Q.answers[0], select3Q.answers[1], wrongChip]).correct,
    false
  );

  // 3. Evaluation: radio_mcq
  assert.equal(evaluateQuestionAnswer(mcqQ, mcqQ.answer, []).correct, true);
  const wrongMcqOpt = mcqQ.options.find((o) => o !== mcqQ.answer)!;
  assert.equal(evaluateQuestionAnswer(mcqQ, wrongMcqOpt, []).correct, false);

  // 4. Shuffling via prepareSessionQuestions preserves all chips/options and exact answers
  const [prepTf, prepS3, prepMcq] = prepareSessionQuestions([tfQ, select3Q, mcqQ]);
  assert.equal(prepTf.type, 'radio_tf');
  assert.equal(prepS3.type, 'radio_select3');
  assert.equal(prepMcq.type, 'radio_mcq');
  if (prepS3.type === 'radio_select3') {
    assert.equal(prepS3.words.length, 5);
    assert.deepEqual([...prepS3.words].sort(), [...select3Q.words].sort());
  }
  if (prepMcq.type === 'radio_mcq') {
    assert.equal(prepMcq.options.length, 3);
    assert.ok(prepMcq.options.includes(prepMcq.answer));
  }

  // 5. Mistake Review Queue re-queues missed podcast questions in lesson mode only
  const queued = enqueueMistakeForReview([select3Q, mcqQ], select3Q, 'lesson');
  assert.equal(queued.length, 3);
  assert.equal(queued[2].isReview, true);
  assert.equal(queued[2].type, 'radio_select3');
  assert.equal(enqueueMistakeForReview([select3Q], select3Q, 'placement').length, 1);

  // 6. Node 6 session includes all 3 podcast formats AND regular lessons weave in podcast questions
  const node6Session = buildLessonSessionQuestions(u2n6, unlockLessonsUpToUnit([], 1), UNITS);
  assert.equal(node6Session.length, 12);
  assert.ok(node6Session.some((q) => q.type === 'radio_tf'));
  assert.ok(node6Session.some((q) => q.type === 'radio_select3'));
  assert.ok(node6Session.some((q) => q.type === 'radio_mcq'));

  const regularLesson = UNITS[1].lessons[1]; // u2_n2
  const regularSession = buildLessonSessionQuestions(regularLesson, unlockLessonsUpToUnit([], 1), UNITS);
  assert.ok(regularSession.length >= 10 && regularSession.length <= 12);
  assert.ok(regularSession.some(isPodcastQuestion), 'Regular 10-12 question lessons should weave in at least 1 Podcast question');
});

test('Dictation ("Type What You Hear") Harakat-insensitive normalization, quick-key set, Audio-Only gating, Mistake Review Queue, and 35-unit weaving work accurately', () => {
  // 1. Mini Arabic Quick-Key Helper contains all 35 required Arabic letters
  const expectedKeys = 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي ة ى أ إ آ ئ ؤ'.split(' ');
  assert.deepEqual([...ARABIC_QUICK_KEYS], expectedKeys);
  assert.equal(ARABIC_QUICK_KEYS.length, 35);

  // 2. Smart Harakat-insensitive normalization & Alef/Yaa/Tatweel/Punctuation handling
  assert.equal(normalizeArabicDictation('السَّلَامُ عَلَيْكُمْ'), 'السلام عليكم');
  assert.equal(normalizeArabicDictation('أَيْنَ الْمَسْجِدُ؟'), 'اين المسجد');
  assert.equal(normalizeArabicDictation('إِلَى الْمَسْجِدِ'), 'الي المسجد');
  assert.equal(normalizeArabicDictation('اللّٰهُ أَكْبَرُ!'), 'الله اكبر');
  assert.equal(normalizeArabicDictation('مَرْحَـبًا!'), 'مرحبا');
  assert.equal(normalizeArabicDictation('هٰذَا كِتَابٌ.'), 'هذا كتاب');

  assert.equal(areDictationAnswersEqual('السلام عليكم', 'السَّلَامُ عَلَيْكُمْ'), true);
  assert.equal(areDictationAnswersEqual('اين المسجد', 'أَيْنَ الْمَسْجِدُ؟'), true);
  assert.equal(areDictationAnswersEqual('الى المسجد', 'إِلَى الْمَسْجِدِ'), true);
  assert.equal(areDictationAnswersEqual('الي المسجد', 'إِلَى الْمَسْجِدِ'), true);
  assert.equal(areDictationAnswersEqual('شكرا', 'شُكْرًا'), true);
  assert.equal(areDictationAnswersEqual('آمين', 'أَمِين'), true);
  assert.equal(areDictationAnswersEqual('مرحبـا', 'مَرْحَبًا!'), true);
  assert.equal(areDictationAnswersEqual('هذا كتاب', 'هٰذَا كِتَابٌ.'), true);

  // Rejects empty or wrong answers
  assert.equal(areDictationAnswersEqual('', 'السَّلَامُ عَلَيْكُمْ'), false);
  assert.equal(areDictationAnswersEqual('   ', 'السَّلَامُ عَلَيْكُمْ'), false);
  assert.equal(areDictationAnswersEqual('مكتب', 'كِتَابٌ'), false);
  assert.equal(areDictationAnswersEqual('مساء الخير', 'صَبَاحُ الْخَيْرِ'), false);

  // 3. Evaluation, Audio-Only First gating, audio preloading, and Mistake Review Queue
  const sampleDict: LessonQuestion = {
    type: 'dictation',
    prompt: 'ശബ്ദം കേട്ട് അറബിയിൽ ടൈപ്പ് ചെയ്യുക',
    arabic: 'السَّلَامُ عَلَيْكُمْ',
    translit: 'അസ്സലാമു അലൈക്കും',
    meaningMl: 'നിങ്ങൾക്ക് സമാധാനം ഉണ്ടാകട്ടെ',
    avatar: '🧕',
  };
  assert.equal(shouldShowArabicPromptCard(sampleDict), false);
  assert.ok(collectQuestionArabicTexts(sampleDict).includes('السَّلَامُ عَلَيْكُمْ'));
  assert.equal(evaluateQuestionAnswer(sampleDict, 'السلام عليكم', []).correct, true);
  assert.equal(evaluateQuestionAnswer(sampleDict, 'السَّلَامُ عَلَيْكُمْ', []).correct, true);
  assert.equal(evaluateQuestionAnswer(sampleDict, 'مرحبا', []).correct, false);
  assert.equal(evaluateQuestionAnswer(sampleDict, 'مرحبا', []).expectedDisplay, 'السَّلَامُ عَلَيْكُمْ');

  const queued = enqueueMistakeForReview([sampleDict], sampleDict, 'lesson');
  assert.equal(queued.length, 2);
  assert.equal(queued[1].type, 'dictation');
  assert.equal(queued[1].isReview, true);
  assert.equal(enqueueMistakeForReview([sampleDict], sampleDict, 'placement').length, 1);

  // 4. All 35 units weave 1-2 dictation questions into regular lessons and 2 into Hard Practice nodes
  let seed = 101;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let uIdx = 0; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const priorCompleted = unlockLessonsUpToUnit([], uIdx);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call' || lesson.nodeType === 'roleplay_cloze') continue;
      const session = buildLessonSessionQuestions(lesson, priorCompleted, UNITS, rng);
      const dictations = session.filter((q) => q.type === 'dictation');
      assert.ok(
        dictations.length >= 1 && dictations.length <= 2,
        `${lesson.id} (${lesson.nodeType}) should include 1-2 dictation questions, got ${dictations.length}`
      );
      if (lesson.nodeType === 'hard') {
        assert.equal(
          dictations.length,
          2,
          `${lesson.id} Hard Practice node must include 2 dictation questions, got ${dictations.length}`
        );
      }
      for (const dq of dictations) {
        if (dq.type !== 'dictation') continue;
        assert.equal(shouldShowArabicPromptCard(dq), false);
        assert.ok(/[\u0621-\u064A]/.test(dq.arabic), `${lesson.id} dictation needs Arabic text`);
        assert.equal(/[\u0D00-\u0D7F]/.test(dq.arabic), false, `${lesson.id} dictation arabic must not contain Malayalam`);
        assert.ok(dq.meaningMl.trim().length > 0, `${lesson.id} dictation needs Malayalam meaning`);
        assert.ok(dq.avatar === '🧕' || dq.avatar === '👳‍♂️');
      }
    }
  }

  // 5. Legendary mode includes dictation challenges
  const u2n2 = UNITS[1].lessons[1];
  const legQs = buildLegendarySessionQuestions(u2n2, UNITS, rng);
  assert.equal(legQs.length, LEGENDARY_QUESTION_COUNT);
  assert.ok(legQs.some((q) => q.type === 'dictation'), 'Legendary mode should include dictation questions');
});

test('Auto-scroll progress helpers accurately resolve active lesson node, sticky unit banner index, and floating jump direction', () => {
  const allIds = getAllLessonIds();
  assert.equal(allIds.length, 486);

  // 1. Fresh learner starts on u1_n1
  assert.equal(getActiveNodeTargetId([], UNITS), 'u1_n1');

  // 2. Completing Units 1-11 lands directly on Unit 12 Node 1 (u12_n1)
  const completed11Units = unlockLessonsUpToUnit([], 11);
  assert.equal(completed11Units.length, 99);
  assert.equal(getActiveNodeTargetId(completed11Units, UNITS), 'u12_n1');

  // 3. Completing partial nodes in Unit 12 advances to the exact next incomplete node
  assert.equal(
    getActiveNodeTargetId([...completed11Units, 'u12_n1', 'u12_n2'], UNITS),
    'u12_n3'
  );

  // 4. Completing all 486 nodes falls back safely to the final capstone trophy node u50_n8
  assert.equal(getActiveNodeTargetId(allIds, UNITS), 'u50_n8');

  // 5. Sticky Unit Banner index tracks whichever unit intersects the top anchor line (anchorY = 140)
  const sampleRects = [
    { unitIndex: 0, top: -900, bottom: -120 },
    { unitIndex: 1, top: -100, bottom: 720 },
    { unitIndex: 2, top: 760, bottom: 1580 },
  ];
  assert.equal(computeVisibleUnitIndex(sampleRects, 140), 1);
  // Scrolled near top -> Unit 0
  assert.equal(
    computeVisibleUnitIndex(
      [
        { unitIndex: 0, top: 180, bottom: 980 },
        { unitIndex: 1, top: 1020, bottom: 1820 },
      ],
      140
    ),
    0
  );
  // Scrolled deep down into Unit 24 -> Unit 24
  assert.equal(
    computeVisibleUnitIndex(
      [
        { unitIndex: 23, top: -820, bottom: 40 },
        { unitIndex: 24, top: 80, bottom: 920 },
        { unitIndex: 25, top: 960, bottom: 1800 },
      ],
      140
    ),
    24
  );

  // 6. Floating "Jump to Current Lesson" button direction ('up' | 'down' | null)
  // Active node centered in viewport (900px tall) -> hidden (null)
  assert.equal(computeJumpButtonDirection({ top: 380, bottom: 520 }, 900, 120, 92), null);
  // User scrolled far down (active node is above top offset) -> 'up'
  assert.equal(computeJumpButtonDirection({ top: -400, bottom: -260 }, 900, 120, 92), 'up');
  // User scrolled far up (active node is below bottom offset) -> 'down'
  assert.equal(computeJumpButtonDirection({ top: 1200, bottom: 1340 }, 900, 120, 92), 'down');
  // Partially intersecting safe zone remains hidden so it never flickers while centered
  assert.equal(computeJumpButtonDirection({ top: 100, bottom: 240 }, 900, 120, 92), null);
  assert.equal(computeJumpButtonDirection({ top: 740, bottom: 860 }, 900, 120, 92), null);
});

test('Speaking Exercise (speak) strips Harakat/punctuation with 70% word-match threshold and appears EXCLUSIVELY in Units 20 to 35', () => {
  assert.equal(SPEAK_MIN_UNIT_NUMBER, 20);
  assert.equal(SPEAK_MATCH_THRESHOLD, 0.7);

  // 1. Harakat/Tashkeel, punctuation, Alef/Yaa/Taa-Marbuta normalization
  assert.equal(normalizeArabicSpeech('الْمَدْرَسَةُ الْكَبِيرَةُ!'), 'المدرسه الكبيره');
  assert.equal(normalizeArabicSpeech('إِلَى الْمَسْجِدِ؟'), 'الي المسجد');

  // 2. 70% word-match acceptance & rejection
  // 4-word sentence: 3/4 = 75% >= 70% -> PASS; 2/4 = 50% < 70% -> FAIL
  const target4 = 'أُرِيدُ أَنْ أَتَعَلَّمَ الْعَرَبِيَّةَ';
  const pass75 = evaluateSpeechMatch('اريد ان اتعلم', target4);
  assert.equal(pass75.matched, true);
  assert.equal(pass75.matchedCount, 3);
  assert.equal(pass75.totalWords, 4);
  assert.equal(pass75.wordStatuses[3].matched, false);

  const fail50 = evaluateSpeechMatch('اريد ان', target4);
  assert.equal(fail50.matched, false);
  assert.equal(fail50.matchedCount, 2);

  // Repeating one word 4 times must NOT pass the 70% threshold
  const repeatCheat = evaluateSpeechMatch('اريد اريد اريد اريد', target4);
  assert.equal(repeatCheat.matched, false);
  assert.equal(repeatCheat.matchedCount, 1);

  // Exact full vocalized vs unvocalized match with Taa Marbuta -> Haa
  const taaMatch = evaluateSpeechMatch('المدرسه الكبيره جميله', 'الْمَدْرَسَةُ الْكَبِيرَةُ جَمِيلَةٌ.');
  assert.equal(taaMatch.matched, true);
  assert.equal(taaMatch.ratio, 1);

  // Empty transcript -> rejected
  assert.equal(evaluateSpeechMatch('', target4).matched, false);

  // 3. Question evaluation & audio preloading
  const sampleSpeak: LessonQuestion = {
    type: 'speak',
    prompt: 'കേട്ട ശേഷം ഉറക്കെ വായിക്കുക',
    arabic: 'بَابُ الْمَسْجِدِ مَفْتُوحٌ',
    translit: 'ബാബുൽ മസ്ജിദി മഫ്തൂഹുൻ',
    meaningMl: 'പള്ളിയുടെ വാതിൽ തുറന്നിരിക്കുന്നു',
    avatar: '🧕',
  };
  assert.equal(shouldShowArabicPromptCard(sampleSpeak), false);
  assert.ok(collectQuestionArabicTexts(sampleSpeak).includes('بَابُ الْمَسْجِدِ مَفْتُوحٌ'));
  assert.equal(evaluateQuestionAnswer(sampleSpeak, 'باب المسجد مفتوح', []).correct, true);
  assert.equal(evaluateQuestionAnswer(sampleSpeak, 'باب المسجد', []).correct, false); // 2/3 = 66.7% < 70%

  // 4. Exclusive Unit 20–35 gating across ALL 35 units (245 non-chest nodes)
  let seed = 2026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let uIdx = 0; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const priorCompleted = unlockLessonsUpToUnit([], uIdx);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call' || lesson.nodeType === 'roleplay_cloze') continue;
      const session = buildLessonSessionQuestions(lesson, priorCompleted, UNITS, rng);
      const speakQs = session.filter((q) => q.type === 'speak');

      if (unit.number < 20) {
        assert.equal(
          speakQs.length,
          0,
          `Unit ${unit.number} (${lesson.id}) must have 0 speaking exercises, got ${speakQs.length}`
        );
      } else {
        assert.ok(
          speakQs.length >= 1 && speakQs.length <= 2,
          `Unit ${unit.number} (${lesson.id}) must include 1-2 speaking exercises, got ${speakQs.length}`
        );
        for (const sq of speakQs) {
          if (sq.type !== 'speak') continue;
          assert.ok(/[\u0621-\u064A]/.test(sq.arabic), `${lesson.id} speak needs Arabic sentence`);
          assert.equal(/[\u0D00-\u0D7F]/.test(sq.arabic), false, `${lesson.id} speak arabic must not contain Malayalam`);
          assert.ok(sq.meaningMl.trim().length > 0, `${lesson.id} speak needs Malayalam meaning`);
          assert.ok(sq.avatar === '🧕' || sq.avatar === '👳‍♂️');
        }
      }
    }
  }

  // 5. Legendary & Review sessions in Units 1-19 stay free of speaking prompts
  const u19Leg = buildLegendarySessionQuestions(UNITS[18].lessons[1], UNITS, rng);
  assert.equal(u19Leg.filter((q) => q.type === 'speak').length, 0);
  const u20Leg = buildLegendarySessionQuestions(UNITS[19].lessons[1], UNITS, rng);
  assert.ok(u20Leg.some((q) => q.type === 'speak'), 'Unit 20 Legendary should include speaking challenges');
});

test('Instant synchronous localStorage persistence, pre-render hydration, and monotonic cloud merge prevent refresh progress resets', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  const key = 'arabic_ml_app_state_v3';

  // 1. Synchronous persistence writes completedLessons, xp, streak, hearts, activeTab, and currentUnitId immediately
  const completed14 = unlockLessonsUpToUnit([], 14);
  const saved = persistUserStateSync(mockStorage, key, {
    ...baseUser,
    xp: 640,
    streak: 9,
    hearts: 4,
    completedLessons: [...completed14, 'u15_n1', 'u15_n2'],
    activeTab: 'alphabet',
    currentUnitId: 'u15',
  });
  assert.equal(saved.activeTab, 'alphabet');
  assert.equal(saved.currentUnitId, 'u15');
  assert.ok(store.has(key));

  // 2. Pre-render hydration restores exact progress, tab, and active unit without jumping back to Unit 1
  const hydrated = hydratePersistedUserState(mockStorage, key, baseUser, {
    now: new Date('2026-11-20T12:00:00Z'),
  });
  assert.equal(hydrated.xp, 640);
  assert.equal(hydrated.streak, 9);
  assert.equal(hydrated.hearts, 4);
  assert.equal(hydrated.activeTab, 'alphabet');
  assert.equal(hydrated.currentUnitId, 'u15');
  assert.equal(getActiveNodeTargetId(hydrated.completedLessons, UNITS), 'u15_n3');
  assert.equal(resolveCurrentUnitId(hydrated.completedLessons, UNITS), 'u15');
  assert.equal(normalizeAppTab('invalid_tab'), 'path');

  // 3. Monotonic cloud merge never regresses local progress when cloud snapshot is stale
  const staleCloud = {
    xp: 200,
    streak: 3,
    completedLessons: ['u1_n1', 'u1_n2'],
  };
  const staleMerge = mergeCloudUserState(hydrated, staleCloud);
  assert.equal(staleMerge.changed, false);
  assert.equal(staleMerge.state.xp, 640);
  assert.equal(staleMerge.state.completedLessons.length, hydrated.completedLessons.length);

  // 4. Newer cloud progress merges cleanly without losing local completions or activeTab
  const newerCloud = {
    xp: 720,
    streak: 11,
    completedLessons: [...hydrated.completedLessons, 'u15_n3'],
    legendaryLessons: ['u15_n1'],
  };
  const newerMerge = mergeCloudUserState(hydrated, newerCloud);
  assert.equal(newerMerge.changed, true);
  assert.equal(newerMerge.state.xp, 720);
  assert.equal(newerMerge.state.streak, 11);
  assert.equal(newerMerge.state.activeTab, 'alphabet');
  assert.equal(newerMerge.state.currentUnitId, 'u15');
  assert.ok(newerMerge.state.completedLessons.includes('u15_n3'));
  assert.deepEqual(newerMerge.state.legendaryLessons, ['u15_n1']);
});

test('Video Call Roleplay (video_call) appears EXCLUSIVELY in Units 15 to 50 as open-topic Tariq calls with unified title, open greeting, and word-count bonus XP', () => {
  assert.equal(VIDEO_CALL_MIN_UNIT_NUMBER, 15);
  assert.equal(VIDEO_CALL_BASE_XP, 15);
  assert.equal(VIDEO_CALL_XP_PER_WORD, 2);
  assert.equal(VIDEO_CALL_MAX_BONUS_XP, 35);
  assert.equal(Object.keys(UNIT_VIDEO_CALLS).length, 36);

  // 1. Units 1-14 must have ZERO video_call nodes; Units 15-50 must each have 1 open-topic Tariq video_call node
  for (const unit of UNITS) {
    const vcNodes = unit.lessons.filter((l) => l.nodeType === 'video_call');
    if (unit.number < 15) {
      assert.equal(vcNodes.length, 0, `${unit.id} must NOT have a video_call node`);
    } else {
      assert.equal(vcNodes.length, 1, `${unit.id} must have exactly 1 video_call node`);
      const vcNode = vcNodes[0];
      assert.equal(vcNode.id, `${unit.id}_vc`);
      assert.equal(vcNode.icon, '📹');
      assert.equal(vcNode.title, VIDEO_CALL_NODE_TITLE_ML);
      assert.equal(vcNode.title, 'വീഡിയോ കോൾ: താരിഖുമായി സംസാരിക്കാം');
      assert.ok(vcNode.videoCall, `${vcNode.id} must attach VideoCallScenario`);

      const scenario = vcNode.videoCall;
      assert.equal(scenario.characterKey, 'tariq', `${vcNode.id} must feature Tariq`);
      assert.equal(scenario.characterAvatar, '👳‍♂️');
      assert.equal(scenario.sceneTitleMl, 'വീഡിയോ കോൾ: താരിഖുമായി സംസാരിക്കാം');
      assert.equal(scenario.turns.length, 5, `${vcNode.id} must have 5 conversational turns`);
      assert.equal(
        scenario.turns[0].characterAr,
        TARIQ_OPENING_GREETING_AR,
        `${vcNode.id} must open with Tariq open-topic greeting`
      );
      assert.equal(
        scenario.turns[0].characterAr,
        'أَهْلًا وَسَهْلًا يَا صَدِيقِي! كَيْفَ حَالُكَ الْيَوْمَ؟ وَمَاذَا تُحِبُّ أَنْ نَتَحَدَّثَ عَنْهُ؟'
      );

      for (const turn of scenario.turns) {
        assert.ok(/[\u0621-\u064A]/.test(turn.characterAr), `${vcNode.id} turn needs Arabic question`);
        assert.ok(/[\u064B-\u0652]/.test(turn.characterAr), `${vcNode.id} turn must include Harakat`);
        assert.ok(turn.characterTr.trim().length > 0);
        assert.ok(turn.characterMl.trim().length > 0);
        assert.ok(/[\u0621-\u064A]/.test(turn.reactionAr), `${vcNode.id} turn needs Arabic reaction`);
        assert.ok(turn.suggestedReplies.length >= 2, `${vcNode.id} turn needs quick-reply suggestions`);
      }

      const audioLines = collectVideoCallArabicTexts(scenario);
      assert.ok(audioLines.length >= 5, `${vcNode.id} must collect Arabic lines for preloading`);
    }
  }

  // 2. Spoken Arabic word counting ignores English/Malayalam/punctuation and strips Harakat
  assert.equal(countSpokenArabicWords('أَنَا مُسَافِرٌ إِلَى دُبَي الْيَوْمَ!'), 5);
  assert.equal(countSpokenArabicWords('مَرْحَبًا يَا طَارِقُ'), 3);
  assert.equal(countSpokenArabicWords('hello 123'), 0);
  assert.equal(countSpokenArabicWords(''), 0);

  // 3. Proportional XP: Base 15 + 2 XP/word, capped at +35 bonus (50 XP max)
  assert.deepEqual(calculateVideoCallXp(0), { baseXp: 15, bonusXp: 0, totalXp: 15, spokenWords: 0 });
  assert.deepEqual(calculateVideoCallXp(10), { baseXp: 15, bonusXp: 20, totalXp: 35, spokenWords: 10 });
  assert.deepEqual(calculateVideoCallXp(25), { baseXp: 15, bonusXp: 35, totalXp: 50, spokenWords: 25 });

  // 4. Session outcome & persistence for completing u15_vc
  const xpCalc = calculateVideoCallXp(12); // 15 + 24 = 39 XP
  const outcome = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'video_call',
    lessonId: 'u15_vc',
    targetUnitIndex: null,
    score: 5,
    totalQuestions: 5,
    xpReward: xpCalc.totalXp,
  });
  assert.equal(outcome.earnedXp, 39);
  assert.equal(outcome.emoji, '📹');
  assert.equal(outcome.lessonId, 'u15_vc');

  const updated = applySessionResult(baseUser, outcome);
  assert.equal(updated.xp, 39);
  assert.ok(updated.completedLessons.includes('u15_vc'));
});

test('Open-topic Video Call direct REST gemini-2.5-flash engine strips quote echoing, merges continuous speech across pauses, and routes static/server hosts cleanly', async () => {
  const tariqScenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(tariqScenario);

  // 1. Server route /api/video-call-reply returns vocalized Arabic text with zero «...» echoing
  let capturedUrl = '';
  const capturedBodies: Array<Record<string, unknown>> = [];
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    const parsed = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    capturedBodies.push(parsed);
    const bodyObj = parsed as { turnIndex?: number; totalTurns?: number };
    const isFinal = (bodyObj.turnIndex ?? 0) + 1 >= (bodyObj.totalTurns ?? 5);
    return new Response(
      JSON.stringify({
        available: true,
        model: 'gemini-2.5-flash',
        replyArabic: 'يَا سَلَامُ! الْقَهْوَةُ الْعَرَبِيَّةُ «مُمْتَازَةٌ» جِدًّا! هَلْ تُحِبُّهَا مَعَ التَّمْرِ؟',
        replyTransliteration: '',
        replyMalayalam: 'കൊള്ളാം! അറബി കാപ്പി വളരെ മികച്ചതാണ്! ഈന്തപ്പഴത്തോടൊപ്പം ഇഷ്ടമാണോ?',
        xpEarned: 10,
        isFinalTurn: isFinal,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const foodReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'أريد قهوة عربية مع التمر',
      scenario: tariqScenario,
      turnIndex: 0,
      history: [{ speaker: 'character', text: tariqScenario.turns[0].characterAr }],
    },
    {
      fetchImpl: mockFetch,
      location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
      online: true,
    }
  );

  assert.equal(capturedUrl, '/api/video-call-reply');
  assert.ok(capturedBodies.length >= 1);
  assert.equal(capturedBodies[0].userSpokenText, 'أريد قهوة عربية مع التمر');
  assert.equal(foodReply.source, 'gemini_server');
  assert.equal(foodReply.isFinalTurn, false);
  assert.equal(foodReply.replyArabic.includes('«'), false, 'Tariq must NEVER parrot/quote user words with «...»');
  assert.equal(foodReply.replyArabic.includes('»'), false, 'Tariq must NEVER parrot/quote user words with «...»');
  assert.ok(/[\u064B-\u0652]/.test(foodReply.replyArabic), 'Tariq reply must contain Harakat diacritics');
  assert.ok(foodReply.replyArabic.includes('؟'), 'Non-final reply must include a directly related follow-up question');
  assert.ok(foodReply.replyMalayalam.includes('അറബി കാപ്പി'), 'Must parse concise Malayalam translation/help note');
  assert.equal(foodReply.nextHints.length, 3, 'Must supply 3 instant local Arabic follow-up hints');
  assert.equal(foodReply.xpEarned, 10);

  // 2. Final turn returns empty nextHints and isFinalTurn: true
  const finalReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'شُكْرًا جَزِيلًا يَا طَارِقُ',
      scenario: tariqScenario,
      turnIndex: tariqScenario.turns.length - 1,
      history: [],
    },
    {
      fetchImpl: mockFetch,
      location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
      online: true,
    }
  );
  assert.equal(finalReply.isFinalTurn, true);
  assert.deepEqual(finalReply.nextHints, []);

  // 3. Continuous recording transcript merging across pauses + echo sanitizer
  assert.equal(
    mergeSpeechTranscripts('أَنَا بِخَيْرٍ', 'وَالْحَمْدُ لِلّٰهِ', 'أُحِبُّ السَّفَرَ'),
    'أَنَا بِخَيْرٍ وَالْحَمْدُ لِلّٰهِ أُحِبُّ السَّفَرَ'
  );
  assert.equal(mergeSpeechTranscripts('  أَهْلًا  ', '', '  يَا طَارِقُ '), 'أَهْلًا يَا طَارِقُ');
  assert.equal(stripQuotedEcho('جَمِيلٌ «قَهْوَة» جِدًّا'), 'جَمِيلٌ قَهْوَة جِدًّا');

  // 4. Automatic environment routing: GitHub Pages & Android APK skip server endpoint; AI Studio / localhost use it
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'user.github.io' }), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'file:', hostname: '' }), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'capacitor:', hostname: 'localhost' }), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'http:', hostname: 'localhost' }), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'myapp.run.app' }), true);
});

test('Matching Pairs (pairs & audio_pairs) selection switches cleanly within a column, deselects on re-tap, matches pairs, and recovers from mismatch flash', () => {
  const baseState = {
    selectedLeft: null,
    selectedRight: null,
    matchedPairIndices: [] as number[],
    wrongPairFlash: null,
  };

  // 1. Selecting a left card highlights it and speaks Arabic
  const t1 = resolvePairTapSelection(baseState, 'left', 0, 4);
  assert.equal(t1.action, 'select');
  assert.equal(t1.selectedLeft, 0);
  assert.equal(t1.selectedRight, null);
  assert.equal(t1.shouldSpeakArabic, true);

  // 2. Tapping another card in the SAME column switches cleanly
  const t2 = resolvePairTapSelection(t1, 'left', 2, 4);
  assert.equal(t2.action, 'switch');
  assert.equal(t2.selectedLeft, 2);
  assert.equal(t2.selectedRight, null);
  assert.equal(t2.shouldSpeakArabic, true);

  // 3. Tapping the already-selected left card again deselects it without re-speaking
  const t3 = resolvePairTapSelection(t2, 'left', 2, 4);
  assert.equal(t3.action, 'deselect');
  assert.equal(t3.selectedLeft, null);
  assert.equal(t3.selectedRight, null);
  assert.equal(t3.shouldSpeakArabic, false);

  // 4. Right column: select -> switch -> deselect
  const r1 = resolvePairTapSelection(t3, 'right', 1, 4);
  assert.equal(r1.action, 'select');
  assert.equal(r1.selectedRight, 1);
  assert.equal(r1.shouldSpeakArabic, false);

  const r2 = resolvePairTapSelection(r1, 'right', 3, 4);
  assert.equal(r2.action, 'switch');
  assert.equal(r2.selectedRight, 3);
  assert.equal(r2.selectedLeft, null);

  const r3 = resolvePairTapSelection(r2, 'right', 3, 4);
  assert.equal(r3.action, 'deselect');
  assert.equal(r3.selectedRight, null);

  // 5. Matching pair marks index as matched and clears both selections
  const mStart = resolvePairTapSelection(r3, 'left', 1, 4);
  const mDone = resolvePairTapSelection(mStart, 'right', 1, 4);
  assert.equal(mDone.action, 'match');
  assert.deepEqual(mDone.matchedPairIndices, [1]);
  assert.equal(mDone.selectedLeft, null);
  assert.equal(mDone.selectedRight, null);
  assert.equal(mDone.allMatched, false);

  // 6. Tapping an already-matched card is a no-op
  const noopTap = resolvePairTapSelection(mDone, 'left', 1, 4);
  assert.equal(noopTap.action, 'noop');
  assert.deepEqual(noopTap.matchedPairIndices, [1]);

  // 7. Mismatch flashes wrongPairFlash; tapping a new card mid-flash clears flash and selects cleanly
  const wStart = resolvePairTapSelection(mDone, 'left', 0, 4);
  const wFlash = resolvePairTapSelection(wStart, 'right', 2, 4);
  assert.equal(wFlash.action, 'mismatch');
  assert.deepEqual(wFlash.wrongPairFlash, { left: 0, right: 2 });

  const recover = resolvePairTapSelection(wFlash, 'left', 3, 4);
  assert.equal(recover.action, 'select');
  assert.equal(recover.wrongPairFlash, null);
  assert.equal(recover.selectedLeft, 3);
  assert.equal(recover.selectedRight, null);

  // 8. Final pair completes the question
  const almostDone = {
    selectedLeft: 3,
    selectedRight: null,
    matchedPairIndices: [0, 1, 2],
    wrongPairFlash: null,
  };
  const finalMatch = resolvePairTapSelection(almostDone, 'right', 3, 4);
  assert.equal(finalMatch.action, 'match');
  assert.equal(finalMatch.allMatched, true);
  assert.deepEqual(finalMatch.matchedPairIndices, [0, 1, 2, 3]);

  // 9. Both `pairs` and `audio_pairs` are recognized and preload Arabic audio cleanly
  const pairsQ = {
    type: 'pairs' as const,
    prompt: 'ജോഡികൾ യോജിപ്പിക്കുക',
    pairs: [
      { ar: 'بَابٌ', tr: 'ബാബുൻ', ml: 'വാതിൽ' },
      { ar: 'كِتَابٌ', tr: 'കിതാബുൻ', ml: 'പുസ്തകം' },
    ],
  };
  const audioPairsQ = {
    type: 'audio_pairs' as const,
    prompt: 'ശബ്ദവും അർത്ഥവും യോജിപ്പിക്കുക',
    pairs: [
      { ar: 'بَابٌ', tr: 'ബാബുൻ', ml: 'വാതിൽ' },
      { ar: 'كِتَابٌ', tr: 'കിതാബുൻ', ml: 'പുസ്തകം' },
    ],
  };
  assert.equal(isPairsQuestion(pairsQ), true);
  assert.equal(isPairsQuestion(audioPairsQ), true);
  assert.notEqual(getQuestionFingerprint(pairsQ), getQuestionFingerprint(audioPairsQ));
  assert.deepEqual(collectQuestionArabicTexts(audioPairsQ), ['بَابٌ', 'كِتَابٌ']);
});

test('Grammar Cheat Sheet visualizes Past, Present, Future, Imperative, and Passive Voice verb conjugations across recent units with valid vocalized Arabic, affix splits, toggles, filtering, mastery math, and tab persistence', () => {
  // 1. 'grammar' tab is valid and persists cleanly
  assert.equal(normalizeAppTab('grammar'), 'grammar');
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  const persisted = persistUserStateSync(storage, 'grammar_tab_test', { ...baseUser, activeTab: 'grammar' }, UNITS);
  assert.equal(persisted.activeTab, 'grammar');
  const hydrated = hydratePersistedUserState(storage, 'grammar_tab_test', baseUser, { units: UNITS });
  assert.equal(hydrated.activeTab, 'grammar');

  // 2. All 10 curriculum verbs × 7 pronouns have complete vocalized Past, Present, Future, Imperative (2nd person), and Passive (Past & Present) conjugations
  assert.equal(VERB_CONJUGATIONS.length, 10);
  assert.equal(PRONOUN_ROWS.length, 7);
  assert.equal(TENSE_FORMULAS.length, 5);
  assert.deepEqual(
    TENSE_FORMULAS.map((f) => f.key),
    ['past', 'present', 'future', 'imperative', 'passive']
  );

  for (const verb of VERB_CONJUGATIONS) {
    assert.ok(/[\u064B-\u0652]/.test(verb.baseAr), `${verb.id} baseAr needs Harakat`);
    assert.ok(verb.unitNumbers.length >= 2, `${verb.id} must map to curriculum units`);
    assert.ok(
      verb.examples.past.ar &&
        verb.examples.present.ar &&
        verb.examples.futureSa.ar &&
        verb.examples.futureSawfa.ar &&
        verb.examples.imperative.ar &&
        verb.examples.passivePast.ar &&
        verb.examples.passivePresent.ar,
      `${verb.id} must include all 7 example sentences (past, present, futureSa, futureSawfa, imperative, passivePast, passivePresent)`
    );

    for (const pronoun of PRONOUN_ROWS) {
      const row = verb.rows[pronoun.key];
      assert.ok(row, `${verb.id} missing pronoun ${pronoun.key}`);
      assert.equal(
        `${row.past.prefix}${row.past.stem}${row.past.suffix}`,
        row.past.ar,
        `${verb.id}.${pronoun.key}.past affix split must reconstruct exact Arabic form`
      );
      assert.equal(
        `${row.present.prefix}${row.present.stem}${row.present.suffix}`,
        row.present.ar,
        `${verb.id}.${pronoun.key}.present affix split must reconstruct exact Arabic form`
      );
      assert.ok(/[\u064B-\u0652]/.test(row.past.ar), `${verb.id}.${pronoun.key}.past needs Harakat`);
      assert.ok(/[\u064B-\u0652]/.test(row.present.ar), `${verb.id}.${pronoun.key}.present needs Harakat`);

      const futureSa = buildFutureConjugation(row, 'sa');
      const futureSawfa = buildFutureConjugation(row, 'sawfa');
      assert.ok(futureSa.ar.startsWith('سَ'), `${verb.id}.${pronoun.key} near future must start with سَ`);
      assert.equal(`${futureSa.prefix}${futureSa.stem}${futureSa.suffix}`, futureSa.ar);
      assert.ok(futureSawfa.ar.startsWith('سَوْفَ '), `${verb.id}.${pronoun.key} far future must start with سَوْفَ`);
      assert.equal(`${futureSawfa.prefix}${futureSawfa.stem}${futureSawfa.suffix}`, futureSawfa.ar);
      assert.equal(futureSa.ml, row.futureMl);
      assert.equal(futureSawfa.ml, row.futureMl);

      // Imperative (الْأَمْر): direct imperative only on 2nd person (anta, anti)
      const imp = getImperativeConjugation(verb, pronoun.key);
      if (pronoun.key === 'anta' || pronoun.key === 'anti') {
        assert.ok(imp, `${verb.id}.${pronoun.key} must have a direct Imperative form`);
        assert.equal(
          `${imp.prefix}${imp.stem}${imp.suffix}`,
          imp.ar,
          `${verb.id}.${pronoun.key}.imperative affix split must reconstruct exact Arabic form`
        );
        assert.ok(/[\u064B-\u0652]/.test(imp.ar), `${verb.id}.${pronoun.key}.imperative needs Harakat`);
      } else {
        assert.equal(imp, null, `${verb.id}.${pronoun.key} should not have a direct 2nd-person Imperative`);
      }

      // Passive Voice (الْمَجْهُول): Past (فُعِلَ) & Present (يُفْعَلُ) on all 7 pronouns
      const passivePast = buildPassiveConjugation(verb, pronoun.key, 'past');
      const passivePresent = buildPassiveConjugation(verb, pronoun.key, 'present');
      assert.equal(
        `${passivePast.prefix}${passivePast.stem}${passivePast.suffix}`,
        passivePast.ar,
        `${verb.id}.${pronoun.key}.passivePast affix split must reconstruct exact Arabic form`
      );
      assert.equal(
        `${passivePresent.prefix}${passivePresent.stem}${passivePresent.suffix}`,
        passivePresent.ar,
        `${verb.id}.${pronoun.key}.passivePresent affix split must reconstruct exact Arabic form`
      );
      assert.ok(/[\u064B-\u0652]/.test(passivePast.ar), `${verb.id}.${pronoun.key}.passivePast needs Harakat`);
      assert.ok(/[\u064B-\u0652]/.test(passivePresent.ar), `${verb.id}.${pronoun.key}.passivePresent needs Harakat`);
    }
  }

  // Spot-check key irregular & Form III/V Imperative and Passive Arabic orthography
  const byId = new Map(VERB_CONJUGATIONS.map((v) => [v.id, v]));
  assert.equal(getImperativeConjugation(byId.get('kataba')!, 'anta')?.ar, 'اُكْتُبْ');
  assert.equal(getImperativeConjugation(byId.get('akala')!, 'anta')?.ar, 'كُلْ');
  assert.equal(getImperativeConjugation(byId.get('akala')!, 'anti')?.ar, 'كُلِي');
  assert.equal(getImperativeConjugation(byId.get('safara')!, 'anta')?.ar, 'سَافِرْ');
  assert.equal(getImperativeConjugation(byId.get('taallama')!, 'anta')?.ar, 'تَعَلَّمْ');
  assert.equal(getImperativeConjugation(byId.get('darasa')!, 'anta')?.ar, 'اُدْرُسْ');
  assert.equal(buildPassiveConjugation(byId.get('kataba')!, 'huwa', 'past').ar, 'كُتِبَ');
  assert.equal(buildPassiveConjugation(byId.get('kataba')!, 'huwa', 'present').ar, 'يُكْتَبُ');
  assert.equal(buildPassiveConjugation(byId.get('safara')!, 'huwa', 'past').ar, 'سُوفِرَ');
  assert.equal(buildPassiveConjugation(byId.get('taallama')!, 'huwa', 'past').ar, 'تُعُلِّمَ');
  assert.equal(buildPassiveConjugation(byId.get('akala')!, 'ana', 'present').ar, 'أُوكَلُ');
  assert.equal(buildPassiveConjugation(byId.get('qaraa')!, 'hum', 'present').ar, 'يُقْرَؤُونَ');

  // 3. Filtering works by unit group and diacritic-insensitive Arabic / Malayalam / English search
  assert.equal(filterVerbEntries(VERB_CONJUGATIONS, { unitGroup: 'all' }).length, 10);
  assert.equal(filterVerbEntries(VERB_CONJUGATIONS, { unitGroup: 'core' }).length, 6);
  assert.equal(filterVerbEntries(VERB_CONJUGATIONS, { unitGroup: 'advanced' }).length, 4);
  assert.deepEqual(
    filterVerbEntries(VERB_CONJUGATIONS, { query: 'ذهب' }).map((v) => v.id),
    ['dhahaba']
  );
  assert.deepEqual(
    filterVerbEntries(VERB_CONJUGATIONS, { query: 'യാത്ര' }).map((v) => v.id),
    ['safara']
  );
  assert.deepEqual(
    filterVerbEntries(VERB_CONJUGATIONS, { query: 'write' }).map((v) => v.id),
    ['kataba']
  );
  assert.equal(filterVerbEntries(VERB_CONJUGATIONS, { query: 'zzzz_none' }).length, 0);

  // 4. Mastery computation accurately tracks verb curriculum units (Units 9, 18, 21, 22, 28, 32, 33)
  const unit18 = UNITS.find((u) => u.number === 18);
  assert.ok(unit18);
  const halfUnit18Ids = unit18.lessons.slice(0, 4).map((l) => l.id);
  const mastery = computeVerbUnitMastery(halfUnit18Ids, UNITS);
  assert.equal(mastery.length, 7);
  const row18 = mastery.find((m) => m.unitNumber === 18);
  assert.ok(row18);
  assert.equal(row18.completedCount, 4);
  assert.equal(row18.totalCount, unit18.lessons.length);
  assert.equal(row18.percent, Math.round((4 / unit18.lessons.length) * 100));
});

test('basic Alphabet and single-letter Harakat recognition questions are strictly restricted to Units 1-4 across all lessons, Hard Practice, Mistake Review, Placement, and Unit 5-35 Jump-Ahead Entry Tests', () => {
  assert.equal(ALPHABET_MAX_UNIT_NUMBER, 4);
  assert.equal(getUnitNumberFromLessonId('u1_n1'), 1);
  assert.equal(getUnitNumberFromLessonId('u5_n7'), 5);
  assert.equal(getUnitNumberFromLessonId('u21_n8'), 21);
  assert.equal(getUnitNumberFromLessonId(null), null);

  // 1. Classifier catches basic Alphabet & single-letter Harakat questions accurately
  const sampleDuQuestion = {
    type: 'mcq' as const,
    prompt: "'ദു' (Du) എന്ന ശബ്ദം നൽകുന്ന അക്ഷരം ഏതാണ്?",
    options: ['دَ', 'دِ', 'دُ', 'رُ'],
    isArabicOption: true,
    answer: 'دُ',
  };
  const sampleJiQuestion = {
    type: 'mcq' as const,
    prompt: "ചോദ്യം 1/8: 'ജി' (Ji) എന്ന ശബ്ദമുള്ള അക്ഷരം ഏതാണ്?",
    options: ['جَ', 'جِ', 'جُ', 'حِ'],
    isArabicOption: true,
    answer: 'جِ',
  };
  assert.equal(isBasicAlphabetOrHarakatQuestion(sampleDuQuestion), true);
  assert.equal(isBasicAlphabetOrHarakatQuestion(sampleJiQuestion), true);

  // Unit 1 still preserves its Alphabet & Harakat curriculum
  const u1AlphabetCount = UNITS[0].lessons
    .flatMap((l) => l.questions)
    .filter((q) => isBasicAlphabetOrHarakatQuestion(q)).length;
  assert.ok(u1AlphabetCount >= 15, `Unit 1 must retain basic alphabet & Harakat questions (found ${u1AlphabetCount})`);

  // Zero false positives across all handcrafted Units 5-35 questions (including I'rab grammar in Units 27, 32-35)
  for (let uIdx = 4; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    for (const lesson of unit.lessons) {
      for (const q of lesson.questions) {
        assert.equal(
          isBasicAlphabetOrHarakatQuestion(q),
          false,
          `Unit ${unit.number} (${lesson.id}) handcrafted question should not be classified as basic alphabet: ${q.prompt}`
        );
      }
    }
  }

  // 2. Placement Test (Unit 5 placement jump) has ZERO basic Alphabet/Harakat questions
  assert.equal(PLACEMENT_QUESTIONS.length, 8);
  for (const q of PLACEMENT_QUESTIONS) {
    assert.equal(
      isBasicAlphabetOrHarakatQuestion(q),
      false,
      `Placement Test (Unit 5 jump) must not contain basic alphabet/Harakat question: ${q.prompt}`
    );
  }

  // Build fingerprint lookup maps per unit range
  const unit1to4Fps = new Set<string>();
  const unit1Fps = new Set<string>();
  for (let i = 0; i < 4; i++) {
    for (const l of UNITS[i].lessons) {
      for (const q of l.questions) {
        const fp = getQuestionFingerprint(q);
        unit1to4Fps.add(fp);
        if (i === 0) unit1Fps.add(fp);
      }
    }
  }

  // 3. Jump-Ahead Entry Tests from Unit 5 through Unit 35:
  //    - Zero basic alphabet/Harakat questions for ALL N = 5..35
  //    - For N = 6..35 (including Unit 21 & Unit 35), every question is sampled strictly from Units 5..N-1
  //    - For N = 5 (targetUnitIndex = 4), every question comes from Units 2..4 (zero Unit 1 alphabet)
  for (let targetUnitIndex = 4; targetUnitIndex < UNITS.length; targetUnitIndex++) {
    const targetUnitNumber = targetUnitIndex + 1;
    const jumpQs = buildUnitJumpQuestions(targetUnitIndex, UNITS, JUMP_TEST_QUESTION_COUNT);
    assert.equal(jumpQs.length, 15, `Unit ${targetUnitNumber} Jump Test must have 15 questions`);

    const allowedRangeFps = new Set<string>();
    const startIdx = targetUnitNumber >= 6 ? 4 : 1;
    for (let i = startIdx; i < targetUnitIndex; i++) {
      for (const l of UNITS[i].lessons) {
        if (l.nodeType === 'chest' || l.nodeType === 'video_call') continue;
        for (const q of l.questions) {
          if (q.type === 'speak') continue;
          allowedRangeFps.add(getQuestionFingerprint(q));
        }
      }
    }

    for (const q of jumpQs) {
      assert.equal(
        isBasicAlphabetOrHarakatQuestion(q),
        false,
        `Unit ${targetUnitNumber} Entry Test leaked alphabet/Harakat question: ${q.prompt}`
      );
      const fp = getQuestionFingerprint(q);
      assert.equal(
        allowedRangeFps.has(fp),
        true,
        `Unit ${targetUnitNumber} Entry Test question must come strictly from Units ${startIdx + 1}-${targetUnitNumber - 1}: ${q.prompt}`
      );
      if (targetUnitNumber >= 6) {
        assert.equal(
          unit1to4Fps.has(fp),
          false,
          `Unit ${targetUnitNumber} Entry Test must NEVER sample from Units 1-4: ${q.prompt}`
        );
      } else {
        assert.equal(
          unit1Fps.has(fp),
          false,
          `Unit 5 Entry Test must NEVER sample from Unit 1: ${q.prompt}`
        );
      }
    }
  }

  // 4. All Lessons, Hard Practice, Trophy, Review, and Legendary sessions in Units 5-35
  //    with all preceding units (including Unit 1) marked completed must have ZERO alphabet/Harakat questions
  let seed = 9137;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let uIdx = 4; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const priorCompleted = unlockLessonsUpToUnit([], uIdx, UNITS);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call') continue;
      const sessionQs = buildLessonSessionQuestions(lesson, priorCompleted, UNITS, rng);
      for (const q of sessionQs) {
        assert.equal(
          isBasicAlphabetOrHarakatQuestion(q),
          false,
          `Unit ${unit.number} (${lesson.id} ${lesson.nodeType}) session leaked alphabet/Harakat question: ${q.prompt}`
        );
        if (q.isSpacedRepetition) {
          if (unit.number >= 6) {
            assert.equal(
              unit1to4Fps.has(getQuestionFingerprint(q)),
              false,
              `Unit ${unit.number} (${lesson.id}) Spaced Repetition must not pull from Units 1-4: ${q.prompt}`
            );
          } else {
            assert.equal(
              unit1Fps.has(getQuestionFingerprint(q)),
              false,
              `Unit 5 (${lesson.id}) Spaced Repetition must not pull from Unit 1: ${q.prompt}`
            );
          }
        }
      }
      if (lesson.nodeType === 'hard' || lesson.nodeType === 'trophy') {
        const revQs = buildReviewSessionQuestions(lesson, UNITS, rng);
        const legQs = buildLegendarySessionQuestions(lesson, UNITS, rng);
        for (const q of [...revQs, ...legQs]) {
          assert.equal(
            isBasicAlphabetOrHarakatQuestion(q),
            false,
            `Unit ${unit.number} (${lesson.id}) review/legendary leaked alphabet/Harakat question: ${q.prompt}`
          );
        }
      }
    }
  }

  // 5. Mistake Review refuses to enqueue basic alphabet/Harakat questions in Units 5-35,
  //    while continuing to re-queue normally in Units 1-4 and for vocabulary/grammar in Units 5-35
  const u5VocabQ = UNITS[4].lessons[0].questions[0];
  assert.equal(
    enqueueMistakeForReview([u5VocabQ], sampleDuQuestion, 'lesson', rng, 5).length,
    1,
    'Unit 5 Mistake Review must reject basic alphabet/Harakat questions'
  );
  assert.equal(
    enqueueMistakeForReview([u5VocabQ], sampleDuQuestion, 'lesson', rng, 21).length,
    1,
    'Unit 21 Mistake Review must reject basic alphabet/Harakat questions'
  );
  assert.equal(
    enqueueMistakeForReview([u5VocabQ], u5VocabQ, 'lesson', rng, 5).length,
    2,
    'Unit 5 Mistake Review must still re-queue normal Unit 5 vocabulary/grammar questions'
  );
  assert.equal(
    enqueueMistakeForReview([sampleDuQuestion], sampleDuQuestion, 'lesson', rng, 1).length,
    2,
    'Unit 1 Mistake Review must still re-queue Unit 1 Harakat questions'
  );
});

test('every lesson, Hard Practice, Review, Legendary, and 15-question Entry Test deduplicates core Arabic sentences across all exercise types and never repeats consecutive exercise formats', () => {
  // 1. Normalization strips extra whitespace, punctuation, and Harakat on phrases while preserving single-letter Harakat drills
  assert.equal(
    normalizeArabicSentenceKey('  السَّلَامُ   عَلَيْكُمْ!  '),
    normalizeArabicSentenceKey('السلام عليكم')
  );
  assert.notEqual(
    normalizeArabicSentenceKey('بَ'),
    normalizeArabicSentenceKey('بِ'),
    'Single-letter Harakat drills in Units 1-4 must remain distinct'
  );

  // 2. Same Arabic sentence across different exercise types (mcq, listen, wordbank, fill_blank, dictation) collapses to 1 question
  const duplicateCrossTypeQueue: LessonQuestion[] = [
    {
      type: 'mcq',
      prompt: 'ഈ അറബി പ്രയോഗത്തിന്റെ ശരിയായ മലയാളം അർത്ഥം ഏതാണ്?',
      arabic: 'كَتَبَ   الْوَلَدُ الدَّرْسَ',
      options: ['കുട്ടി പാഠം എഴുതി', 'കുട്ടി പുസ്തകം വായിച്ചു', 'കുട്ടി സ്കൂളിൽ പോയി', 'കുട്ടി ഭക്ഷണം കഴിച്ചു'],
      answer: 'കുട്ടി പാഠം എഴുതി',
    },
    {
      type: 'listen',
      prompt: 'ശബ്ദം കേട്ട് ശരിയായ മലയാളം അർത്ഥം തിരഞ്ഞെടുക്കുക',
      arabic: 'كَتَبَ الْوَلَدُ الدَّرْسَ.',
      options: ['കുട്ടി പാഠം എഴുതി', 'കുട്ടി പുസ്തകം വായിച്ചു', 'കുട്ടി സ്കൂളിൽ പോയി', 'കുട്ടി ഭക്ഷണം കഴിച്ചു'],
      answer: 'കുട്ടി പാഠം എഴുതി',
    },
    {
      type: 'fill_blank',
      prompt: 'ശരിയായ ക്രിയ തിരഞ്ഞെടുക്കുക',
      sentence: '___ الْوَلَدُ الدَّرْسَ',
      hintMl: 'കുട്ടി പാഠം എഴുതി',
      options: ['كَتَبَ', 'قَرَأَ', 'ذَهَبَ'],
      answer: 'كَتَبَ',
    },
    {
      type: 'dictation',
      prompt: 'ശബ്ദം കേട്ട് അറബിയിൽ ടൈപ്പ് ചെയ്യുക',
      arabic: 'كَتَبَ الْوَلَدُ الدَّرْسَ',
      meaningMl: 'കുട്ടി പാഠം എഴുതി',
    },
    {
      type: 'wordbank',
      prompt: "'ഞാൻ വെള്ളം കുടിക്കുന്നു' എന്ന് അറബിയിൽ ക്രമീകരിക്കുക",
      words: ['أَنَا', 'أَشْرَبُ', 'الْمَاءَ', 'الْقَهْوَةَ'],
      isArabicWords: true,
      answer: ['أَنَا', 'أَشْرَبُ', 'الْمَاءَ'],
    },
  ];
  const deduped = deduplicateSessionQuestions(duplicateCrossTypeQueue);
  assert.equal(
    deduped.length,
    2,
    'Only 1 question per core Arabic sentence may survive across mcq/listen/fill_blank/dictation'
  );
  assert.notEqual(
    getQuestionArabicSourceKey(deduped[0]),
    getQuestionArabicSourceKey(deduped[1])
  );
  assert.notEqual(deduped[0].type, deduped[1].type);

  // 3. Interleaver guarantees distinct consecutive exercise formats
  const interleaved = interleaveDistinctQuestionTypes([
    { type: 'mcq', prompt: 'p1', arabic: 'بَيْتٌ', options: ['a', 'b'], answer: 'a' },
    { type: 'mcq', prompt: 'p2', arabic: 'قَلَمٌ', options: ['a', 'b'], answer: 'a' },
    { type: 'listen', prompt: 'p3', arabic: 'كِتَابٌ', options: ['a', 'b'], answer: 'a' },
    { type: 'listen', prompt: 'p4', arabic: 'بَابٌ', options: ['a', 'b'], answer: 'a' },
  ]);
  for (let i = 1; i < interleaved.length; i++) {
    assert.notEqual(interleaved[i].type, interleaved[i - 1].type);
  }

  // 4. Exhaustive verification across ALL 35 units (all lessons, Hard Practice, Review, Legendary)
  let seed = 20261126;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let uIdx = 0; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const priorCompleted = unlockLessonsUpToUnit([], uIdx, UNITS);
    for (const lesson of unit.lessons) {
      if (lesson.nodeType === 'chest' || lesson.nodeType === 'video_call' || lesson.nodeType === 'story') continue;

      const session = buildLessonSessionQuestions(lesson, priorCompleted, UNITS, rng);
      const usedAr = new Set<string>();
      for (let i = 0; i < session.length; i++) {
        const key = getQuestionArabicSourceKey(session[i]);
        if (key) {
          assert.equal(
            usedAr.has(key),
            false,
            `${lesson.id} (${lesson.nodeType}) repeated Arabic sentence "${key}" across questions`
          );
          usedAr.add(key);
        }
        if (i > 0) {
          assert.notEqual(
            session[i].type,
            session[i - 1].type,
            `${lesson.id} placed consecutive "${session[i].type}" questions at indices ${i - 1} and ${i}`
          );
        }
      }

      if (lesson.nodeType === 'hard' || lesson.nodeType === 'lesson') {
        const review = buildReviewSessionQuestions(lesson, UNITS, rng);
        const revKeys = review.map((q) => getQuestionArabicSourceKey(q)).filter(Boolean);
        assert.equal(new Set(revKeys).size, revKeys.length, `${lesson.id} Review has duplicate Arabic sentences`);
        for (let i = 1; i < review.length; i++) {
          assert.notEqual(review[i].type, review[i - 1].type, `${lesson.id} Review repeated consecutive format`);
        }

        const legendary = buildLegendarySessionQuestions(lesson, UNITS, rng);
        const legKeys = legendary.map((q) => getQuestionArabicSourceKey(q)).filter(Boolean);
        assert.equal(new Set(legKeys).size, legKeys.length, `${lesson.id} Legendary has duplicate Arabic sentences`);
        for (let i = 1; i < legendary.length; i++) {
          assert.notEqual(legendary[i].type, legendary[i - 1].type, `${lesson.id} Legendary repeated consecutive format`);
        }
      }
    }
  }

  // 5. Exhaustive verification across ALL 34 Jump-Ahead Entry Tests (Units 2 through 35)
  for (let targetUnitIndex = 1; targetUnitIndex < UNITS.length; targetUnitIndex++) {
    const jumpQs = buildUnitJumpQuestions(targetUnitIndex, UNITS, JUMP_TEST_QUESTION_COUNT);
    assert.equal(jumpQs.length, 15, `Unit ${targetUnitIndex + 1} Entry Test must have 15 questions`);
    const usedAr = new Set<string>();
    for (let i = 0; i < jumpQs.length; i++) {
      const key = getQuestionArabicSourceKey(jumpQs[i]);
      if (key) {
        assert.equal(
          usedAr.has(key),
          false,
          `Unit ${targetUnitIndex + 1} Entry Test repeated Arabic sentence "${key}"`
        );
        usedAr.add(key);
      }
      if (i > 0) {
        assert.notEqual(
          jumpQs[i].type,
          jumpQs[i - 1].type,
          `Unit ${targetUnitIndex + 1} Entry Test placed consecutive "${jumpQs[i].type}" questions`
        );
      }
    }
  }
});

test('all 35 units include dedicated Roleplay & Cloze (🎭) node with zero duplicate sentences, Audio-Only Roleplay Choice, and Drum-Picker Grammar Cloze', () => {
  let seed = 777;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let uIdx = 0; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const rcNode = unit.lessons.find((l) => l.nodeType === 'roleplay_cloze');
    assert.ok(rcNode, `${unit.id} must contain a dedicated roleplay_cloze node`);
    assert.equal(rcNode.id, `${unit.id}_rc`);
    assert.equal(rcNode.icon, '🎭');
    assert.equal(rcNode.title, 'സംഭാഷണവും വ്യാകരണവും');

    // Positioned directly before Hard Practice (_n7)
    const rcIdx = unit.lessons.findIndex((l) => l.id === `${unit.id}_rc`);
    const hardIdx = unit.lessons.findIndex((l) => l.id === `${unit.id}_n7`);
    assert.equal(rcIdx, hardIdx - 1, `${unit.id}_rc must sit directly before ${unit.id}_n7`);

    const session = buildLessonSessionQuestions(rcNode, unlockLessonsUpToUnit([], uIdx), UNITS, rng);
    assert.equal(session.length, 6, `${rcNode.id} session must deliver 6 questions`);

    const seenArKeys = new Set<string>();
    let rpCount = 0;
    let drumCount = 0;

    session.forEach((q, idx) => {
      assert.equal(
        shouldShowArabicPromptCard(q),
        false,
        `${rcNode.id}#${idx} must not render generic Arabic prompt card`
      );
      const arKey = getQuestionArabicSourceKey(q);
      assert.ok(arKey.length > 0, `${rcNode.id}#${idx} must have non-empty Arabic key`);
      assert.equal(seenArKeys.has(arKey), false, `${rcNode.id} duplicated Arabic sentence "${arKey}"`);
      seenArKeys.add(arKey);
      if (idx > 0) {
        assert.notEqual(q.type, session[idx - 1].type, `${rcNode.id} must alternate roleplay_choice and drum_cloze`);
      }

      if (q.type === 'roleplay_choice') {
        rpCount += 1;
        assert.ok(q.options.length >= 2 && q.options.length <= 3, `${rcNode.id} roleplay_choice needs 2-3 options`);
        assert.ok(q.options.some((o) => o.ar === q.answer), `${rcNode.id} roleplay_choice answer must exist in options`);
        assert.ok(/[\u0621-\u064A]/.test(q.tariqAr), `${rcNode.id} Tariq line must be Arabic`);
        assert.ok(q.tariqMl.trim().length > 0 && q.tariqTr.trim().length > 0);

        const audioTexts = collectQuestionArabicTexts(q);
        assert.ok(audioTexts.includes(q.tariqAr.trim()), `${rcNode.id} must preload Tariq spoken line`);
        for (const opt of q.options) {
          assert.ok(audioTexts.includes(opt.ar.trim()), `${rcNode.id} must preload response option`);
        }

        // Evaluation
        assert.equal(evaluateQuestionAnswer(q, q.answer, []).correct, true);
        const wrongOpt = q.options.find((o) => o.ar !== q.answer)!;
        assert.equal(evaluateQuestionAnswer(q, wrongOpt.ar, []).correct, false);
      } else if (q.type === 'drum_cloze') {
        drumCount += 1;
        assert.ok(q.sentence.includes('______'), `${rcNode.id} drum_cloze must include blank ______`);
        assert.ok(q.options.length >= 3 && q.options.length <= 4, `${rcNode.id} drum_cloze needs 3-4 wheel options`);
        assert.ok(q.options.includes(q.answer), `${rcNode.id} drum_cloze answer must be in options`);
        assert.ok(q.grammarTipMl.trim().length > 0, `${rcNode.id} drum_cloze needs Malayalam grammar tip`);
        assert.ok(q.meaningMl.trim().length > 0, `${rcNode.id} drum_cloze needs Malayalam meaning`);

        const audioTexts = collectQuestionArabicTexts(q);
        assert.ok(audioTexts.includes(buildFilledSentence(q.sentence, q.answer)));

        // Evaluation
        assert.equal(evaluateQuestionAnswer(q, q.answer, []).correct, true);
        const wrongChoice = q.options.find((o) => o !== q.answer)!;
        assert.equal(evaluateQuestionAnswer(q, wrongChoice, []).correct, false);
      } else {
        assert.fail(`${rcNode.id} unexpected question type: ${q.type}`);
      }
    });

    assert.equal(rpCount, 3, `${rcNode.id} must have 3 roleplay_choice questions`);
    assert.equal(drumCount, 3, `${rcNode.id} must have 3 drum_cloze questions`);
  }

  // Speech recognition option matcher matches unvocalized Arabic cleanly and rejects unrelated speech
  const u18Rc = UNITS[17].lessons.find((l) => l.id === 'u18_rc')!;
  const rpSample = u18Rc.questions.find((q) => q.type === 'roleplay_choice')!;
  assert.equal(rpSample.type, 'roleplay_choice');
  const correctOption = rpSample.options.find((o) => o.ar === rpSample.answer)!;
  const unvocalizedSpoken = normalizeArabicSpeech(correctOption.ar);
  const matched = matchRoleplaySpeechToOption(unvocalizedSpoken, rpSample.options);
  assert.ok(matched, 'Unvocalized spoken Arabic must match its corresponding roleplay card');
  assert.equal(matched.option.ar, correctOption.ar);
  assert.equal(matchRoleplaySpeechToOption('تفاحة برتقال موزة سيارة', rpSample.options), null);

  // Mistake review re-queues missed roleplay_choice and drum_cloze cleanly in lesson mode
  const drumSample = u18Rc.questions.find((q) => q.type === 'drum_cloze')!;
  assert.equal(enqueueMistakeForReview([rpSample], rpSample, 'lesson').length, 2);
  assert.equal(enqueueMistakeForReview([drumSample], drumSample, 'lesson').length, 2);
});

test('Read and Respond bank covers Units 11-50 with 135 unique vocalized paragraphs, dotted word hints, and 3 summary options', () => {
  assert.equal(READ_RESPOND_GRADUAL_MIN_UNIT, 11);
  assert.equal(READ_RESPOND_CORE_MIN_UNIT, 16);
  assert.equal(READ_RESPOND_ADVANCED_MIN_UNIT, 36);

  const unitIds = Object.keys(UNIT_READ_RESPOND_QUESTIONS);
  assert.equal(unitIds.length, 40, 'Units 11-50 must all have Read & Respond banks');

  const globalParagraphKeys = new Set<string>();
  let totalParagraphs = 0;

  for (let num = 11; num <= 50; num++) {
    const unitId = `u${num}`;
    const qs = getUnitReadRespondQuestions(unitId);
    const expectedBankSize = num >= READ_RESPOND_ADVANCED_MIN_UNIT ? 4 : 3;
    assert.equal(
      qs.length,
      expectedBankSize,
      `${unitId} must have ${expectedBankSize} unique Read & Respond paragraphs`
    );

    for (const q of qs) {
      totalParagraphs += 1;
      assert.equal(q.type, 'read_respond');
      assert.ok(q.avatar.trim().length > 0, `${unitId} needs character avatar`);
      assert.ok(q.speakerNameMl.trim().length > 0, `${unitId} needs speakerNameMl`);
      assert.ok(/[\u064B-\u0652]/.test(q.paragraphAr), `${unitId} paragraphAr must include Harakat`);
      assert.ok(q.questionAr && /[\u064B-\u0652]/.test(q.questionAr), `${unitId} questionAr must include Harakat`);
      assert.ok(q.paragraphMl.trim().length > 10, `${unitId} needs full Malayalam paragraph translation`);
      assert.ok(q.questionMl.trim().length > 5, `${unitId} needs Malayalam comprehension question`);
      assert.equal(q.options.length, 3, `${unitId} must provide exactly 3 summary options`);
      assert.equal(new Set(q.options).size, 3, `${unitId} summary options must be distinct`);
      assert.ok(q.options.includes(q.answer), `${unitId} exact answer must be in options`);

      const sentenceCount = q.paragraphAr
        .split(/[.؟!]+/)
        .map((s) => s.trim())
        .filter(Boolean).length;
      if (num <= 15) {
        assert.ok(
          sentenceCount >= 2 && sentenceCount <= 3,
          `${unitId} gradual paragraph should have 2 short sentences (got ${sentenceCount})`
        );
      } else if (num <= 35) {
        assert.ok(
          sentenceCount >= 2 && sentenceCount <= 4,
          `${unitId} core paragraph should have 2-3 rich sentences (got ${sentenceCount})`
        );
      } else {
        assert.ok(
          sentenceCount >= 3 && sentenceCount <= 5,
          `${unitId} advanced mastery paragraph should have 3-4 extended sentences (got ${sentenceCount})`
        );
      }

      // Dotted word-by-word Malayalam tap hints must match tokens inside the paragraph
      assert.ok(q.wordHints.length >= 4, `${unitId} must include at least 4 wordHints`);
      const tokens = tokenizeParagraphWithHints(q.paragraphAr, q.wordHints);
      const tappableCount = tokens.filter((t) => Boolean(t.hint)).length;
      assert.ok(
        tappableCount >= 3,
        `${unitId} paragraph "${q.paragraphAr}" matched only ${tappableCount} dotted word hints`
      );

      // Zero duplicate paragraphs globally
      const arKey = getQuestionArabicSourceKey(q);
      assert.ok(arKey.length > 0);
      assert.equal(globalParagraphKeys.has(arKey), false, `Duplicate Read & Respond paragraph in ${unitId}`);
      globalParagraphKeys.add(arKey);

      // Uses dedicated speech-bubble UI, preloads paragraph TTS, evaluates accurately
      assert.equal(shouldShowArabicPromptCard(q), false);
      assert.ok(collectQuestionArabicTexts(q).includes(q.paragraphAr.trim()));
      assert.equal(evaluateQuestionAnswer(q, q.answer, []).correct, true);
      const wrongOpt = q.options.find((o) => o !== q.answer)!;
      assert.equal(evaluateQuestionAnswer(q, wrongOpt, []).correct, false);
    }
  }

  assert.equal(totalParagraphs, 135);
});

test('Read and Respond exercises start gradually in Units 11-15 (1/session), become core in Units 16-35 (2/session), intensify in Units 36-50 (3/session), never appear in Units 1-10, and never duplicate paragraphs', () => {
  let seed = 2026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Units 1-10: zero read_respond questions
  for (let uIdx = 0; uIdx < 10; uIdx++) {
    const unit = UNITS[uIdx];
    const lesson = unit.lessons.find((l) => l.nodeType === 'lesson')!;
    const qs = buildLessonSessionQuestions(lesson, unlockLessonsUpToUnit([], uIdx), UNITS, rng);
    assert.equal(
      qs.some((q) => q.type === 'read_respond'),
      false,
      `Unit ${unit.number} must not include read_respond`
    );
  }

  // Units 11-15: gradual introduction (1 per regular lesson, zero duplicates)
  for (let uIdx = 10; uIdx < 15; uIdx++) {
    const unit = UNITS[uIdx];
    const lesson = unit.lessons.find((l) => l.nodeType === 'lesson')!;
    const qs = buildLessonSessionQuestions(lesson, unlockLessonsUpToUnit([], uIdx), UNITS, rng);
    const rr = qs.filter((q) => q.type === 'read_respond');
    assert.equal(rr.length, 1, `Unit ${unit.number} lesson should include 1 gradual read_respond exercise`);
  }

  // Units 16-35: core (2/lesson, 1/listening); Units 36-40: advanced mastery (3/lesson, 1/listening)
  for (let uIdx = 15; uIdx < UNITS.length; uIdx++) {
    const unit = UNITS[uIdx];
    const isAdvanced = unit.number >= READ_RESPOND_ADVANCED_MIN_UNIT;
    const expectedLessonRr = isAdvanced ? 3 : 2;
    const expectedListenRr = 1;
    const unlocked = unlockLessonsUpToUnit([], uIdx);
    const lesson = unit.lessons.find((l) => l.nodeType === 'lesson')!;
    const qs = buildLessonSessionQuestions(lesson, unlocked, UNITS, rng);
    const rr = qs.filter((q) => q.type === 'read_respond');
    assert.equal(
      rr.length,
      expectedLessonRr,
      `Unit ${unit.number} lesson should include ${expectedLessonRr} read_respond exercises`
    );

    // Zero duplicate paragraphs and never adjacent
    const rrKeys = new Set(rr.map((q) => getQuestionArabicSourceKey(q)));
    assert.equal(rrKeys.size, rr.length, `Unit ${unit.number} duplicated a read_respond paragraph`);
    for (let i = 1; i < qs.length; i++) {
      if (qs[i].type === 'read_respond') {
        assert.notEqual(
          qs[i - 1].type,
          'read_respond',
          `Unit ${unit.number} placed two read_respond exercises back-to-back`
        );
      }
    }

    const listeningNode = unit.lessons.find((l) => l.nodeType === 'listening')!;
    const listenQs = buildLessonSessionQuestions(listeningNode, unlocked, UNITS, rng);
    const listenRr = listenQs.filter((q) => q.type === 'read_respond');
    assert.equal(
      listenRr.length,
      expectedListenRr,
      `Unit ${unit.number} listening node should include ${expectedListenRr} read_respond exercises`
    );
  }

  // Mistake review & option shuffling preserve answer integrity
  const sampleRr = getUnitReadRespondQuestions('u16')[0];
  const prepared = prepareSessionQuestions([sampleRr], rng);
  assert.equal(prepared[0].type, 'read_respond');
  if (prepared[0].type === 'read_respond') {
    assert.ok(prepared[0].options.includes(prepared[0].answer));
  }
  const requeued = enqueueMistakeForReview([sampleRr], sampleRr, 'lesson', rng, 16);
  assert.equal(requeued.length, 2);
  assert.equal(requeued[1].isReview, true);
});

test('Grammar Cheat Sheet enhancements: derived nouns, prohibition, dual conjugations, prepositions & attached pronouns, and 5-question quick verb drill', () => {
  const byId = new Map(VERB_CONJUGATIONS.map((v) => [v.id, v]));

  // 1. Prohibition formula card & Dual pronoun definitions
  assert.equal(PROHIBITION_FORMULA_CARD.key, 'prohibition');
  assert.equal(PROHIBITION_FORMULA_CARD.titleAr, 'النَّهْي');
  assert.deepEqual(
    DUAL_PRONOUN_ROWS.map((p) => p.key),
    ['antuma', 'huma']
  );

  // 2. All 10 verbs have Derived Nouns, Prohibition forms, and Dual rows (Past, Present, Future, Imperative, Passive)
  for (const verb of VERB_CONJUGATIONS) {
    const { activeParticiple, passiveParticiple, verbalNoun } = verb.derivedNouns;
    for (const [label, item] of [
      ['activeParticiple', activeParticiple],
      ['passiveParticiple', passiveParticiple],
      ['verbalNoun', verbalNoun],
    ] as const) {
      assert.ok(/[\u064B-\u0652]/.test(item.ar), `${verb.id}.${label} needs Harakat`);
      assert.ok(item.ml.trim().length > 0, `${verb.id}.${label} needs Malayalam meaning`);
      assert.ok(item.tr.trim().length > 0, `${verb.id}.${label} needs transliteration`);
    }

    for (const pKey of ['anta', 'anti', 'antum'] as const) {
      const proh = verb.prohibition[pKey];
      assert.ok(proh.ar.startsWith('لَا '), `${verb.id}.prohibition.${pKey} must start with لَا `);
      assert.equal(
        `${proh.prefix}${proh.stem}${proh.suffix}`,
        proh.ar,
        `${verb.id}.prohibition.${pKey} affix split must reconstruct exact Arabic form`
      );
      assert.ok(/[\u064B-\u0652]/.test(proh.ar), `${verb.id}.prohibition.${pKey} needs Harakat`);
      assert.ok(proh.ml.trim().length > 0, `${verb.id}.prohibition.${pKey} needs Malayalam meaning`);
    }

    for (const dual of DUAL_PRONOUN_ROWS) {
      const row = getVerbPronounRow(verb, dual.key);
      assert.ok(row, `${verb.id} missing dual row ${dual.key}`);
      assert.equal(`${row.past.prefix}${row.past.stem}${row.past.suffix}`, row.past.ar);
      assert.equal(`${row.present.prefix}${row.present.stem}${row.present.suffix}`, row.present.ar);
      assert.ok(/[\u064B-\u0652]/.test(row.past.ar), `${verb.id}.${dual.key}.past needs Harakat`);
      assert.ok(/[\u064B-\u0652]/.test(row.present.ar), `${verb.id}.${dual.key}.present needs Harakat`);

      const futSa = buildFutureConjugation(row, 'sa');
      const futSawfa = buildFutureConjugation(row, 'sawfa');
      assert.equal(`${futSa.prefix}${futSa.stem}${futSa.suffix}`, futSa.ar);
      assert.equal(`${futSawfa.prefix}${futSawfa.stem}${futSawfa.suffix}`, futSawfa.ar);

      const imp = getImperativeConjugation(verb, dual.key);
      if (dual.key === 'antuma') {
        assert.ok(imp, `${verb.id}.antuma must have a direct Imperative form`);
        assert.equal(`${imp.prefix}${imp.stem}${imp.suffix}`, imp.ar);
        assert.ok(/[\u064B-\u0652]/.test(imp.ar));
      } else {
        assert.equal(imp, null, `${verb.id}.huma should not have a direct 2nd-person Imperative`);
      }

      const passPast = buildPassiveConjugation(verb, dual.key, 'past');
      const passPresent = buildPassiveConjugation(verb, dual.key, 'present');
      assert.equal(`${passPast.prefix}${passPast.stem}${passPast.suffix}`, passPast.ar);
      assert.equal(`${passPresent.prefix}${passPresent.stem}${passPresent.suffix}`, passPresent.ar);
      assert.ok(/[\u064B-\u0652]/.test(passPast.ar));
      assert.ok(/[\u064B-\u0652]/.test(passPresent.ar));
    }
  }

  // Spot-check key Derived Nouns, Prohibitions, and Dual Passive orthography
  const kataba = byId.get('kataba')!;
  assert.equal(kataba.derivedNouns.activeParticiple.ar, 'كَاتِبٌ');
  assert.equal(kataba.derivedNouns.passiveParticiple.ar, 'مَكْتُوبٌ');
  assert.equal(kataba.derivedNouns.verbalNoun.ar, 'كِتَابَةٌ');

  const dhahaba = byId.get('dhahaba')!;
  assert.equal(dhahaba.prohibition.anta.ar, 'لَا تَذْهَبْ');
  assert.equal(dhahaba.prohibition.anti.ar, 'لَا تَذْهَبِي');
  assert.equal(dhahaba.prohibition.antum.ar, 'لَا تَذْهَبُوا');

  assert.equal(buildPassiveConjugation(kataba, 'huma', 'past').ar, 'كُتِبَا');
  assert.equal(buildPassiveConjugation(kataba, 'antuma', 'present').ar, 'تُكْتَبَانِ');
  const qaraa = byId.get('qaraa')!;
  assert.equal(buildPassiveConjugation(qaraa, 'antuma', 'present').ar, 'تُقْرَآنِ');
  assert.equal(buildPassiveConjugation(qaraa, 'huma', 'present').ar, 'يُقْرَآنِ');

  // 3. Prepositions (8 core) & Attached Possessive Pronouns (3 nouns × 7 pronouns)
  assert.deepEqual(
    GRAMMAR_PREPOSITIONS.map((p) => p.ar),
    ['فِي', 'عَلَى', 'إِلَى', 'مِنْ', 'عَنْ', 'مَعَ', 'لِـ', 'بِـ']
  );
  for (const prep of GRAMMAR_PREPOSITIONS) {
    assert.ok(/[\u064B-\u0652]/.test(prep.exampleAr), `Preposition ${prep.id} example needs Harakat`);
    assert.ok(prep.ml.trim().length > 0 && prep.exampleMl.trim().length > 0);
  }

  assert.deepEqual(
    ATTACHED_PRONOUN_NOUNS.map((n) => n.id),
    ['kitab', 'bayt', 'qalam']
  );
  const kitabForms = ATTACHED_PRONOUN_ROWS.map((r) => r.forms.kitab.ar);
  for (const expected of ['كِتَابِي', 'كِتَابُكَ', 'كِتَابُكِ', 'كِتَابُهُ', 'كِتَابُهَا']) {
    assert.ok(kitabForms.includes(expected), `Attached pronouns must include ${expected}`);
  }
  for (const row of ATTACHED_PRONOUN_ROWS) {
    for (const noun of ATTACHED_PRONOUN_NOUNS) {
      const form = row.forms[noun.id];
      assert.equal(`${form.stem}${form.suffix}`, form.ar, `Attached pronoun ${row.key}.${noun.id} stem+suffix mismatch`);
      assert.ok(/[\u064B-\u0652]/.test(form.exampleAr), `Attached pronoun ${row.key}.${noun.id} example needs Harakat`);
      assert.ok(form.ml.trim().length > 0 && form.exampleMl.trim().length > 0);
    }
  }

  // 4. 5-Question Quick Verb Drill generator across all 10 verbs
  let seed = 4242;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (const verb of VERB_CONJUGATIONS) {
    const questions = buildVerbQuickDrillQuestions(verb, rng);
    assert.equal(questions.length, 5, `${verb.id} quick drill must generate exactly 5 questions`);
    for (const q of questions) {
      if (q.type === 'mcq' || q.type === 'listen' || q.type === 'fill_blank') {
        assert.ok(q.options.length >= 3, `${verb.id} quick drill question needs >= 3 options`);
        assert.equal(
          new Set(q.options).size,
          q.options.length,
          `${verb.id} quick drill options must be unique: ${q.options.join(', ')}`
        );
        assert.ok(q.options.includes(q.answer), `${verb.id} quick drill options must include answer`);
        if (q.type === 'fill_blank') {
          assert.ok(q.sentence.includes('______'), `${verb.id} fill_blank must contain blank marker`);
        }
      }
    }
  }

  // 5. Completing a Grammar Quick Verb Drill awards +10 XP without modifying completedLessons
  const outcome = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'review',
    lessonId: null,
    targetUnitIndex: null,
    score: 5,
    totalQuestions: 5,
    xpReward: 10,
  });
  assert.equal(outcome.earnedXp, 10);
  assert.equal(outcome.title, 'ക്രിയ പരിശീലനം പൂർത്തിയായി! ⚡');
  assert.equal(outcome.emoji, '⚡');

  const baseUser = {
    id: 'grammar-drill-tester',
    name: 'Test',
    avatar: '🦁',
    xp: 50,
    streak: 1,
    hearts: 5,
    soundEnabled: true,
    onboarded: true,
    completedLessons: ['u1_n1'],
    legendaryLessons: [],
    completedStories: [],
    completedVideoCalls: [],
    claimedChests: [],
    lessonMistakes: [],
    dailyXp: 0,
    lastActiveDate: '2026-12-01',
    activeTab: 'grammar' as const,
  };
  const updated = applySessionResult(baseUser, outcome, UNITS);
  assert.equal(updated.xp, 60);
  assert.deepEqual(updated.completedLessons, ['u1_n1']);
});

test('Sarf & Nahw Reference covers 6 Thulathi Mujarrad Abwab, 8 Thulathi Mazid forms, Rubai patterns, Sound vs Weak verbs, and Nominal/Verbal + Lazim/Mutaaddi syntax with exact Harakat token reconstruction', () => {
  // 1. Thulathi Mujarrad (6 classic Abwab)
  assert.equal(THULATHI_MUJARRAD_ABWAB.length, 6);
  assert.deepEqual(
    THULATHI_MUJARRAD_ABWAB.map((b) => b.pastAr),
    ['نَصَرَ', 'ضَرَبَ', 'فَتَحَ', 'سَمِعَ', 'كَرُمَ', 'حَسِبَ']
  );
  for (const bab of THULATHI_MUJARRAD_ABWAB) {
    assert.ok(/[\u064B-\u0652]/.test(bab.patternAr), `${bab.id} pattern needs Harakat`);
    assert.ok(/[\u064B-\u0652]/.test(bab.pastAr) && /[\u064B-\u0652]/.test(bab.presentAr));
    assert.ok(bab.imperativeAr && bab.masdarAr && bab.explanationMl.trim().length > 0);
    assert.equal(bab.moreExamples.length, 3);
  }

  // 2. Thulathi Mazid (8 major derived forms + meaning-shift chains including عَلِمَ -> عَلَّمَ -> تَعَلَّمَ)
  assert.deepEqual(
    THULATHI_MAZID_FORMS.map((f) => f.patternAr),
    ['أَفْعَلَ', 'فَعَّلَ', 'فَاعَلَ', 'اِنْفَعَلَ', 'اِفْتَعَلَ', 'تَفَعَّلَ', 'تَفَاعَلَ', 'اِسْتَفْعَلَ']
  );
  for (const form of THULATHI_MAZID_FORMS) {
    for (const val of [form.pastAr, form.presentAr, form.imperativeAr, form.masdarAr, form.exampleAr]) {
      assert.ok(/[\u064B-\u0652]/.test(val), `${form.id} form ${val} needs Harakat`);
    }
    assert.ok(form.meaningShiftMl.trim().length > 0 && form.exampleMl.trim().length > 0);
  }
  const ilmChain = MEANING_SHIFT_CHAINS.find((c) => c.id === 'chain_ilm');
  assert.ok(ilmChain);
  assert.deepEqual(
    ilmChain.steps.map((s) => s.ar),
    ['عَلِمَ', 'عَلَّمَ', 'تَعَلَّمَ']
  );

  // 3. Rubai Mujarrad & Mazid (فَعْلَلَ, تَفَعْلَلَ, اِفْعَلَلَّ)
  assert.equal(RUBAI_PATTERNS.length, 3);
  const rubaiPastVerbs = RUBAI_PATTERNS.flatMap((r) => r.examples.map((e) => e.pastAr));
  for (const expected of ['تَرْجَمَ', 'دَحْرَجَ', 'تَدَحْرَجَ', 'اِطْمَأَنَّ']) {
    assert.ok(rubaiPastVerbs.includes(expected), `Rubai patterns must include ${expected}`);
  }

  // 4. Sound vs Weak verbs (الصَّحِيح وَالمُعْتَلّ)
  const sahih = SOUND_WEAK_VERBS.filter((v) => v.group === 'sahih');
  const mutall = SOUND_WEAK_VERBS.filter((v) => v.group === 'mutall');
  assert.deepEqual(
    sahih.map((v) => v.typeAr),
    ['سَالِم', 'مَهْمُوز', 'مُضَاعَف']
  );
  assert.deepEqual(
    mutall.map((v) => v.typeAr),
    ['مِثَال', 'أَجْوَف', 'نَاقِص']
  );
  assert.deepEqual(
    SOUND_WEAK_VERBS.map((v) => v.examplePastAr),
    ['كَتَبَ', 'أَكَلَ', 'مَدَّ', 'وَجَدَ', 'قَالَ', 'دَعَا']
  );

  // 5. Sentence Syntax (Nominal vs Verbal) & Transitivity (Lazim vs Mutaaddi) with exact token reconstruction
  assert.deepEqual(
    IRAB_ENDING_LEGEND.map((i) => i.caseKind),
    ['raf', 'nasb', 'jarr']
  );
  assert.deepEqual(
    SENTENCE_TYPE_COMPARISONS.map((s) => s.id),
    ['ismiyyah', 'filiyyah']
  );
  assert.deepEqual(
    TRANSITIVITY_GROUPS.map((t) => t.id),
    ['lazim', 'mutaaddi']
  );

  const allSyntaxSentences = [
    ...SENTENCE_TYPE_COMPARISONS.flatMap((g) => g.examples),
    ...TRANSITIVITY_GROUPS.flatMap((g) => g.examples),
  ];
  for (const sent of allSyntaxSentences) {
    assert.ok(/[\u064B-\u0652]/.test(sent.ar), `Syntax sentence ${sent.id} needs Harakat`);
    const reconstructed = sent.tokens.map((t) => `${t.stem}${t.ending}`).join(' ');
    assert.equal(
      reconstructed,
      sent.ar,
      `Syntax sentence ${sent.id} color-coded tokens must reconstruct exact sentence text`
    );
    assert.ok(sent.ml.trim().length > 0 && sent.tr.trim().length > 0);
  }
});

test('Units 36-40 Advanced Mastery cover literature, economy, science/AI, heritage, and debate with grammar-trap MCQs, Unit 40 Jump-Ahead test, and offline +10 BONUS XP story writing challenges', () => {
  const eliteUnits = UNITS.slice(35, 40);
  assert.equal(eliteUnits.length, 5);
  assert.deepEqual(
    eliteUnits.map((u) => u.id),
    ['u36', 'u37', 'u38', 'u39', 'u40']
  );

  // Verify Units 36-40 have distinct, rich high-contrast banner colors for white text
  const expectedEliteHex = ['#581C87', '#881337', '#1E1B4B', '#115E59', '#78350F'];
  eliteUnits.forEach((unit, idx) => {
    const resolved = resolveUnitTheme(unit, 35 + idx);
    assert.equal(resolved.hex, expectedEliteHex[idx]);
    assert.ok(resolved.bg.includes(expectedEliteHex[idx]));
    assert.ok(resolved.border.startsWith('border-[#'));
  });
  // Modulo wrapping fallback for any unit index without explicit theme
  const wrapped = resolveUnitTheme(undefined, UNIT_BANNER_PALETTE.length + 35);
  assert.equal(wrapped.hex, '#581C87');
  assert.equal(wrapped.bg, 'bg-[#581C87]');

  // Verify Units 36-40 cover distinct advanced grammar & vocabulary themes
  const serialized = JSON.stringify(eliteUnits);
  const expectedTerms = [
    'غَيْرَ',
    'التَّضَخُّم',
    'الذَّكَاءُ الِاصْطِنَاعِيُّ',
    'اَلْمَمْنُوعُ مِنَ الصَّرْفِ',
    'الْمُنَاظَرَة',
    'تُنَاقَشُ',
    'مَسَاجِدَ',
    'يُقْنِعُوا',
  ];
  for (const term of expectedTerms) {
    assert.ok(serialized.includes(term), `Units 36-40 missing required advanced term: ${term}`);
  }

  // Unit 40 (index 39) Jump-Ahead unlock math: 14*9 + 25*10 = 376 nodes before Unit 40
  const unlockedUpTo40 = unlockLessonsUpToUnit([], 39);
  assert.equal(unlockedUpTo40.length, 376);
  assert.equal(isUnitUnlocked(39, unlockedUpTo40), true);
  assert.equal(isLessonUnlocked('u40_n1', unlockedUpTo40), true);
  assert.equal(isLessonUnlocked('u40_n2', unlockedUpTo40), false);

  const jumpTo40 = buildUnitJumpQuestions(39, UNITS);
  assert.equal(jumpTo40.length, JUMP_TEST_QUESTION_COUNT);

  // Units 1-15 stories stay unchanged without writingChallenge; Units 36-50 all include +10 BONUS XP writingChallenge
  for (let n = 1; n <= 15; n++) {
    assert.equal(UNIT_STORIES[`u${n}`].writingChallenge, undefined, `u${n} story must stay unchanged`);
  }
  assert.equal(STORY_WRITING_BONUS_XP, 10);
  for (let n = 36; n <= 50; n++) {
    const story = UNIT_STORIES[`u${n}`];
    assert.ok(story.writingChallenge, `u${n} story must include an end-of-story writingChallenge`);
    const ch = story.writingChallenge;
    assert.ok(/[\u064B-\u0652]/.test(ch.questionAr), `u${n} writingChallenge questionAr needs Harakat`);
    assert.ok(/[\u064B-\u0652]/.test(ch.modelAnswerAr), `u${n} writingChallenge modelAnswerAr needs Harakat`);
    assert.ok(ch.keywords.length >= 4);

    // Offline evaluation: model answer passes even without Harakat and awards +10 BONUS XP
    const strippedModel = ch.modelAnswerAr.replace(/[\u064B-\u065F\u0670]/g, '');
    const passResult = evaluateStoryWritingAnswer(strippedModel, ch);
    assert.equal(passResult.passed, true, `u${n} stripped model answer must pass offline check`);
    assert.equal(passResult.bonusXp, 10);
    assert.ok(passResult.matchedKeywords.length >= 1);

    // Too short (< 3 Arabic words) fails cleanly
    const shortResult = evaluateStoryWritingAnswer('نعم جيد', ch);
    assert.equal(shortResult.passed, false);
    assert.equal(shortResult.reason, 'too_short');
    assert.equal(shortResult.bonusXp, 0);

    // Unrelated 3+ Arabic words fail keyword check cleanly
    const offTopicResult = evaluateStoryWritingAnswer('قطة صغيرة تلعب هناك', ch);
    assert.equal(offTopicResult.passed, false);
    assert.equal(offTopicResult.reason, 'missing_keywords');
    assert.equal(offTopicResult.bonusXp, 0);
  }
});

test('Units 41-45 Expert & Classical Mastery cover Law, Medicine/Psychology, Rhetoric/Balagha, Classical Poetry, and Diplomacy with distinct themes and Unit 45 Jump-Ahead', () => {
  assert.equal(UNITS.length, 50);
  const expertUnits = UNITS.slice(40, 45);
  assert.equal(expertUnits.length, 5);
  assert.deepEqual(
    expertUnits.map((u) => u.id),
    ['u41', 'u42', 'u43', 'u44', 'u45']
  );

  // Verify Units 41-45 have distinct, rich high-contrast banner colors for crisp white text
  const expectedExpertHex = ['#0F172A', '#4A044E', '#064E3B', '#7C2D12', '#312E81'];
  expertUnits.forEach((unit, idx) => {
    const resolved = resolveUnitTheme(unit, 40 + idx);
    assert.equal(resolved.hex, expectedExpertHex[idx]);
    assert.ok(resolved.bg.includes(expectedExpertHex[idx]));
    assert.ok(resolved.border.startsWith('border-[#'));
  });

  // Verify Units 41-45 cover distinct expert syntax & domain themes
  const serialized = JSON.stringify(expertUnits);
  const expectedExpertTerms = [
    'كِلَاهُمَا',
    'كِلَيْهِمَا',
    'هَيْهَاتَ',
    'شَتَّانَ',
    'إِنَّمَا',
    'التَّشْبِيه',
    'أَيُّهَا',
    'الدِّبْلُومَاسِيِّينَ',
  ];
  for (const term of expectedExpertTerms) {
    assert.ok(serialized.includes(term), `Units 41-45 missing required expert term: ${term}`);
  }

  // Unit 45 (index 44) Jump-Ahead unlock math: 14*9 + 30*10 = 426 nodes before Unit 45
  const unlockedUpTo45 = unlockLessonsUpToUnit([], 44);
  assert.equal(unlockedUpTo45.length, 426);
  assert.equal(isUnitUnlocked(44, unlockedUpTo45), true);
  assert.equal(isLessonUnlocked('u45_n1', unlockedUpTo45), true);
  assert.equal(isLessonUnlocked('u45_n2', unlockedUpTo45), false);

  const jumpTo45 = buildUnitJumpQuestions(44, UNITS);
  assert.equal(jumpTo45.length, JUMP_TEST_QUESTION_COUNT);

  // Verify Placement Test remains compact at 8 questions
  assert.equal(PLACEMENT_QUESTIONS.length, 8);
});

test('Units 46-50 Final Grand Mastery cover Architecture, Astronomy, Philosophy, Calligraphy, and Golden Capstone with 50 total units, Royal Gold-Bronze Unit 50 gradient, Unit 50 Jump-Ahead, and Golden Trophy outcome', () => {
  assert.equal(UNITS.length, 50);
  const finalUnits = UNITS.slice(45, 50);
  assert.equal(finalUnits.length, 5);
  assert.deepEqual(
    finalUnits.map((u) => u.id),
    ['u46', 'u47', 'u48', 'u49', 'u50']
  );

  const expectedFinalHex = ['#0F766E', '#1D4ED8', '#7F1D1D', '#3B0764', '#92400E'];
  finalUnits.forEach((unit, idx) => {
    const resolved = resolveUnitTheme(unit, 45 + idx);
    assert.equal(resolved.hex, expectedFinalHex[idx]);
    assert.ok(resolved.bg.includes(expectedFinalHex[idx]));
    if (unit.id === 'u50') {
      assert.equal(resolved.gradient, 'linear-gradient(135deg, #92400E 0%, #B45309 100%)');
    } else {
      assert.equal(resolved.gradient, undefined);
    }
  });

  const serialized = JSON.stringify(finalUnits);
  const expectedFinalTerms = [
    'بِالْمِسْطَرَةِ',
    'مَوْقِعِ',
    'مُتَنَاهٍ',
    'فَضِيلَةً',
    'لَا كَنْزَ',
    'اللُّغَةَ الْعَرَبِيَّةَ أَتْقَنْتَهَا',
    'خِرِّيجِي الْوَحَدَاتِ الْخَمْسِينَ',
  ];
  for (const term of expectedFinalTerms) {
    assert.ok(serialized.includes(term), `Units 46-50 missing required mastery term: ${term}`);
  }

  // Unit 50 (index 49) Jump-Ahead unlock math: 14*9 + 35*10 = 476 nodes before Unit 50
  const unlockedUpTo50 = unlockLessonsUpToUnit([], 49);
  assert.equal(unlockedUpTo50.length, 476);
  assert.equal(isUnitUnlocked(49, unlockedUpTo50), true);
  assert.equal(isLessonUnlocked('u50_n1', unlockedUpTo50), true);
  assert.equal(isLessonUnlocked('u50_n2', unlockedUpTo50), false);

  const jumpTo50 = buildUnitJumpQuestions(49, UNITS);
  assert.equal(jumpTo50.length, JUMP_TEST_QUESTION_COUNT);

  // Golden 50-Unit Graduation Trophy outcome for u50_n8
  const gradResult = evaluateSessionOutcome({
    mode: 'lesson',
    variant: 'standard',
    lessonId: 'u50_n8',
    targetUnitIndex: null,
    score: 12,
    totalQuestions: 12,
    xpReward: 25,
  });
  assert.equal(gradResult.lessonId, 'u50_n8');
  assert.ok(gradResult.title.includes('50-യൂണിറ്റ് ഗോൾഡൻ ഗ്രാജ്വേഷൻ ട്രോഫി'));
  assert.equal(gradResult.emoji, '🏆');
});





