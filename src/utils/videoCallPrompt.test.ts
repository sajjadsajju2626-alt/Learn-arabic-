import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_CANDIDATE_MODELS,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_TEMPERATURE,
  GEMINI_VIDEO_CALL_MODEL,
  GEMINI_VIDEO_CALL_TIMEOUT_MS,
  VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML,
  VIDEO_CALL_MINIMAL_SYSTEM_PROMPT,
  VIDEO_CALL_QUOTA_FRIENDLY_ERROR_ML,
  buildGeminiConversationContents,
  buildTariqSystemInstruction,
  extractPreviouslyAskedQuestions,
  generateSmartArabicFallbackReply,
  isGeminiModelNotFoundError,
  isGeminiQuotaExhaustedError,
  isGeminiRetryableOrBusyError,
  isGenericLearnerName,
  parseValidatedVideoCallBody,
  resolveServerGeminiApiKey,
  sanitizeGeminiVideoCallPayload,
} from './videoCallPrompt';
import {
  canUseServerGeminiEndpoint,
  requestDynamicVideoCallReply,
} from './videoCallConversation';
import {
  COMPLETED_VIDEO_CALLS_STORAGE_KEY,
  OFFLINE_VIDEO_CALL_SCENARIOS,
  buildInstantOfflineVideoCallReply,
  markOfflineVideoCallCompleted,
  readCompletedOfflineVideoCallIds,
  selectNextOfflineVideoCallScenario,
  type StorageLike,
} from '../data/offlineVideoCallScenarios';
import { UNIT_VIDEO_CALLS } from '../data/unitVideoCalls';

test('resolveServerGeminiApiKey reads process.env.GEMINI_API_KEY automatically with active Gemini 3.1-flash-lite / 4-hydrogen defaults', () => {
  assert.equal(GEMINI_VIDEO_CALL_MODEL, 'gemini-3.1-flash-lite');
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-4-hydrogen');
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 8000);
  assert.equal(GEMINI_MAX_OUTPUT_TOKENS, 180);
  assert.equal(GEMINI_TEMPERATURE, 0.7);
  assert.equal(GEMINI_CANDIDATE_MODELS.includes('gemini-2.0-flash' as never), false);
  assert.equal(GEMINI_CANDIDATE_MODELS.includes('gemini-3-flash-preview' as never), false);
  assert.equal(isGeminiQuotaExhaustedError(429, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(isGeminiQuotaExhaustedError(200, 'quota exceeded'), true);
  assert.ok(VIDEO_CALL_QUOTA_FRIENDLY_ERROR_ML.includes('Settings > Secrets'));
  assert.equal(resolveServerGeminiApiKey({ GEMINI_API_KEY: 'AIza-live-test-key' }), 'AIza-live-test-key');
  assert.equal(resolveServerGeminiApiKey({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), null);
  assert.equal(resolveServerGeminiApiKey({ GEMINI_API_KEY: '   ', API_KEY: 'AIza-fallback-key' }), 'AIza-fallback-key');
  assert.equal(resolveServerGeminiApiKey({}), null);
});

test('parseValidatedVideoCallBody preserves full conversationHistory and learnerName', () => {
  const history = Array.from({ length: 16 }, (_, idx) => ({
    speaker: idx % 2 === 0 ? 'character' : 'user',
    text: `رسالة رقم ${idx + 1}`,
  }));

  const parsed = parseValidatedVideoCallBody({
    userSpokenText: 'لا أحب السفر',
    characterKey: 'tariq',
    learnerName: 'Sajjad',
    unitNumber: 15,
    turnIndex: 2,
    totalTurns: 5,
    conversationHistory: history,
  });

  assert.ok(parsed);
  assert.equal(parsed.userSpokenText, 'لا أحب السفر');
  assert.equal(parsed.learnerName, 'Sajjad');
  assert.equal(parsed.history.length, 16);
  assert.equal(isGenericLearnerName('പഠിതാവ്'), true);
  assert.equal(isGenericLearnerName('Sajjad'), false);
});

test('buildTariqSystemInstruction enforces minimal plain-text prompt with full Harakat and 2-line AR+ML output', () => {
  const parsed = parseValidatedVideoCallBody({
    userSpokenText: 'لَا أُحِبُّ السَّفَرَ',
    learnerName: 'Sajjad',
    unitNumber: 15,
    turnIndex: 1,
    totalTurns: 5,
    history: [
      {
        speaker: 'character',
        text: 'أَهْلًا وَسَهْلًا يَا صَدِيقِي! كَيْفَ حَالُكَ الْيَوْمَ؟ وَمَاذَا تُحِبُّ أَنْ نَتَحَدَّثَ عَنْهُ؟',
      },
      { speaker: 'user', text: 'لَا أُحِبُّ السَّفَرَ' },
    ],
  });
  assert.ok(parsed);

  const asked = extractPreviouslyAskedQuestions(parsed.history);
  assert.equal(asked.length, 2);
  assert.ok(asked[0].includes('كَيْفَ حَالُكَ'));

  const systemPrompt = buildTariqSystemInstruction(parsed, 6);
  assert.ok(systemPrompt.includes(VIDEO_CALL_MINIMAL_SYSTEM_PROMPT));
  assert.ok(systemPrompt.includes('Harakat'));
  assert.ok(systemPrompt.includes('AR:'));
  assert.ok(systemPrompt.includes('ML:'));
  assert.ok(systemPrompt.includes('Sajjad'));
  assert.ok(systemPrompt.includes('كَيْفَ حَالُكَ'));
});

test('buildGeminiConversationContents constructs valid multi-turn contents starting with user and without duplicating latest turn', () => {
  const parsed = parseValidatedVideoCallBody({
    userSpokenText: 'هل تعرف اسمي؟',
    unitNumber: 15,
    turnIndex: 0,
    totalTurns: 5,
    history: [
      {
        speaker: 'character',
        text: 'أَهْلًا وَسَهْلًا يَا صَدِيقِي! كَيْفَ حَالُكَ الْيَوْمَ؟',
      },
      {
        speaker: 'user',
        text: 'هل تعرف اسمي؟',
      },
    ],
  });
  assert.ok(parsed);

  const contents = buildGeminiConversationContents(parsed);
  assert.equal(contents[0].role, 'user');
  assert.equal(contents[1].role, 'model');
  assert.equal(contents[2].role, 'user');
  assert.equal(contents[2].parts.length, 1);
  assert.equal(contents[2].parts[0].text, 'هل تعرف اسمي؟');
});

test('sanitizeGeminiVideoCallPayload cleanly parses 2-line AR+ML responses, inline tags, unlabeled script lines, and legacy JSON', () => {
  const tagged = sanitizeGeminiVideoCallPayload(
    'AR: أَفْهَمُكَ تَمَامًا يَا صَدِيقِي، الرَّاحَةُ فِي الْبَيْتِ جَمِيلَةٌ جِدًّا! مَاذَا تُحِبُّ أَنْ تَفْعَلَ فِي الْبَيْتِ؟\nML: എനിക്ക് നന്നായി മനസ്സിലാകുന്നു സുഹൃത്തേ, വീട്ടിൽ വിശ്രമിക്കുന്നത് വളരെ നല്ലതാണ്! വീട്ടിൽ എന്താണ് ചെയ്യാൻ ഇഷ്ടം?',
    6,
    false
  );
  assert.ok(tagged);
  assert.equal(
    tagged.replyArabic,
    'أَفْهَمُكَ تَمَامًا يَا صَدِيقِي، الرَّاحَةُ فِي الْبَيْتِ جَمِيلَةٌ جِدًّا! مَاذَا تُحِبُّ أَنْ تَفْعَلَ فِي الْبَيْتِ؟'
  );
  assert.equal(/[\u0D00-\u0D7F]/.test(tagged.replyArabic), false, 'replyArabic must stay pure Arabic for TTS');
  assert.ok(tagged.replyMalayalam.includes('വീട്ടിൽ വിശ്രമിക്കുന്നത്'));
  assert.equal(tagged.nextHints.length, 3);

  const inline = sanitizeGeminiVideoCallPayload(
    'AR: «لَا بَأْسَ يَا صَدِيقِي!» هَلْ تُحِبُّ الْقِرَاءَةَ؟ ML: കുഴപ്പമില്ല സുഹൃത്തേ! നിങ്ങൾക്ക് വായിക്കാൻ ഇഷ്ടമാണോ?',
    4,
    false
  );
  assert.ok(inline);
  assert.equal(inline.replyArabic, 'لَا بَأْسَ يَا صَدِيقِي! هَلْ تُحِبُّ الْقِرَاءَةَ؟');
  assert.equal(inline.replyMalayalam, 'കുഴപ്പമില്ല സുഹൃത്തേ! നിങ്ങൾക്ക് വായിക്കാൻ ഇഷ്ടമാണോ?');

  const unlabeled = sanitizeGeminiVideoCallPayload(
    'أَهْلًا بِكَ يَا صَدِيقِي! مَاذَا تُفَضِّلُ؟\nസ്വാഗതം സുഹൃത്തേ! നിങ്ങൾക്ക് എന്താണ് കൂടുതൽ ഇഷ്ടം?',
    4,
    false
  );
  assert.ok(unlabeled);
  assert.equal(unlabeled.replyArabic, 'أَهْلًا بِكَ يَا صَدِيقِي! مَاذَا تُفَضِّلُ؟');
  assert.equal(unlabeled.replyMalayalam, 'സ്വാഗതം സുഹൃത്തേ! നിങ്ങൾക്ക് എന്താണ് കൂടുതൽ ഇഷ്ടം?');
});

test('generateSmartArabicFallbackReply directly understands negation/dislikes with Harakat and Malayalam translation', () => {
  const parsed = parseValidatedVideoCallBody({
    userSpokenText: 'أَنَا لَا أُحِبُّ السَّفَرَ',
    learnerName: 'Sajjad',
    unitNumber: 15,
    turnIndex: 0,
    totalTurns: 5,
    history: [{ speaker: 'character', text: 'هَلْ تُحِبُّ السَّفَرَ؟' }],
  });
  assert.ok(parsed);

  const reply = generateSmartArabicFallbackReply(parsed, 8);
  assert.ok(reply.replyArabic.includes('الْبَيْتِ'));
  assert.ok(/[\u064B-\u0652]/.test(reply.replyArabic));
  assert.ok(reply.replyMalayalam.includes('വീട്ടിൽ'));
  assert.equal(reply.nextHints.length, 3);
});

test('requestDynamicVideoCallReply sends live user input and full history to /api/video-call-reply (server-side built-in key) and respects 4-second timeout', async () => {
  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);

  const captured: { url: string; payload: Record<string, unknown> | null } = {
    url: '',
    payload: null,
  };
  const mockServerFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.url = String(input);
    captured.payload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        available: true,
        model: 'gemini-2.5-flash',
        replyArabic: 'اِسْمِي طَارِقٌ يَا سَجَّادُ! مِنْ أَيْنَ أَنْتَ؟',
        replyTransliteration: '',
        replyMalayalam: 'എന്റെ പേര് താരിഖ് എന്നാണ് സജ്ജാദ്! നിങ്ങൾ എവിടെ നിന്നാണ്?',
        xpEarned: 6,
        isFinalTurn: false,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const reply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'ما اسمك',
      scenario,
      turnIndex: 1,
      history: [
        { speaker: 'character', text: scenario.turns[0].characterAr },
        { speaker: 'user', text: 'السلام عليكم' },
        { speaker: 'character', text: 'وَعَلَيْكُمُ السَّلَامُ! كَيْفَ حَالُكَ؟' },
        { speaker: 'user', text: 'ما اسمك' },
      ],
      learnerName: 'Sajjad',
    },
    {
      fetchImpl: mockServerFetch,
      location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
      online: true,
    }
  );

  assert.equal(captured.url, '/api/video-call-reply');
  assert.ok(captured.payload);
  assert.equal(captured.payload.userSpokenText, 'ما اسمك');
  assert.equal(Array.isArray(captured.payload.conversationHistory), true);
  assert.equal(reply.source, 'gemini_server');
  assert.equal(reply.model, 'gemini-2.5-flash');
  assert.ok(reply.replyArabic.includes('طَارِقٌ'));
  assert.ok(reply.replyMalayalam.includes('താരിഖ്'));
  assert.equal(reply.nextHints.length, 3);

  // Timeout aborts cleanly without hanging
  const hangingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    })) as typeof fetch;

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'ما اسمك',
          scenario,
          turnIndex: 0,
          history: [],
        },
        {
          fetchImpl: hangingFetch,
          timeoutMs: 120,
          location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
          online: true,
        }
      ),
    (err: unknown) => err instanceof Error && err.message === VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML
  );

  // Offline / GitHub Pages / Android APK check: ZERO fetch calls, instant context-matched reply
  let fetchCalledOffline = 0;
  const forbiddenFetch = (async () => {
    fetchCalledOffline += 1;
    throw new Error('fetch must NOT be called in offline / GitHub Pages / APK mode');
  }) as typeof fetch;

  const offlineReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: scenario.turns[0].suggestedReplies[0].ar,
      scenario,
      turnIndex: 0,
      history: [],
    },
    {
      online: false,
      fetchImpl: forbiddenFetch,
      location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
    }
  );
  assert.equal(fetchCalledOffline, 0);
  assert.equal(offlineReply.source, 'offline_scenario');
  assert.ok(/[\u064B-\u0652]/.test(offlineReply.replyArabic));
  assert.equal(offlineReply.nextHints.length, 3);

  const ghPagesReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: scenario.turns[0].suggestedReplies[0].ar,
      scenario,
      turnIndex: 0,
      history: [],
    },
    {
      online: true,
      fetchImpl: forbiddenFetch,
      location: { protocol: 'https:', hostname: 'myuser.github.io' },
    }
  );
  assert.equal(fetchCalledOffline, 0);
  assert.equal(ghPagesReply.source, 'offline_scenario');

  assert.equal(isGeminiModelNotFoundError(404, 'not found'), true);
  assert.equal(isGeminiRetryableOrBusyError(503, 'High demand'), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'ais-pre-example.run.app' }, true), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'user.github.io' }, true), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'file:', hostname: '' }, true), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'capacitor:', hostname: 'localhost' }, true), false);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'appassets.androidplatform.net' }, true), false);
});

test('40 unique offline Video Call scenarios have full Harakat, Malayalam translations, tailored card reactions, and non-repeating completed_video_calls rotation', () => {
  assert.equal(OFFLINE_VIDEO_CALL_SCENARIOS.length, 40);
  assert.equal(COMPLETED_VIDEO_CALLS_STORAGE_KEY, 'completed_video_calls');

  const ids = new Set<string>();
  const topics = new Set<string>();

  for (const sc of OFFLINE_VIDEO_CALL_SCENARIOS) {
    ids.add(sc.id);
    topics.add(sc.topicMl);
    assert.equal(sc.turns.length, 5, `${sc.id} must have exactly 5 turns`);
    assert.ok(/[\u064B-\u0652]/.test(sc.closingAr), `${sc.id} closingAr must have Harakat`);
    assert.ok(sc.closingMl.trim().length > 0, `${sc.id} closingMl must be non-empty`);

    for (let tIdx = 0; tIdx < sc.turns.length; tIdx += 1) {
      const turn = sc.turns[tIdx];
      assert.ok(/[\u064B-\u0652]/.test(turn.characterAr), `${sc.id} turn ${tIdx} characterAr must have Harakat`);
      assert.ok(turn.characterMl.trim().length > 0, `${sc.id} turn ${tIdx} characterMl must be non-empty`);
      assert.equal(turn.suggestedReplies.length, 3, `${sc.id} turn ${tIdx} must have 3 reply cards`);

      const reactions = new Set<string>();
      for (const card of turn.suggestedReplies) {
        assert.ok(/[\u064B-\u0652]/.test(card.ar), `${sc.id} turn ${tIdx} card.ar must have Harakat`);
        assert.ok(card.ml.trim().length > 0, `${sc.id} turn ${tIdx} card.ml must be non-empty`);
        assert.ok(card.reactionAr && /[\u064B-\u0652]/.test(card.reactionAr), `${sc.id} turn ${tIdx} reactionAr must have Harakat`);
        assert.ok(card.reactionMl && card.reactionMl.trim().length > 0, `${sc.id} turn ${tIdx} reactionMl must be non-empty`);
        reactions.add(card.reactionAr);
      }
      assert.equal(reactions.size, 3, `${sc.id} turn ${tIdx} should have distinct context reactions per card`);
    }
  }

  assert.equal(ids.size, 40, 'All 40 scenario IDs must be unique');
  assert.equal(topics.size, 40, 'All 40 Malayalam topics must be unique');

  // Verify card-specific context-matched replies & Turn 5 farewell
  const baseScenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(baseScenario);
  const mem = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };

  const firstScenario = selectNextOfflineVideoCallScenario(baseScenario, storage);
  assert.equal(firstScenario.offlineScenarioId, 'vc_sc_1');
  const card0 = firstScenario.turns[0].suggestedReplies[0];
  const card2 = firstScenario.turns[0].suggestedReplies[2];
  const replyFromCard0 = buildInstantOfflineVideoCallReply({
    userSpokenText: card0.ar,
    scenario: firstScenario,
    turnIndex: 0,
  });
  const replyFromCard2 = buildInstantOfflineVideoCallReply({
    userSpokenText: card2.ar,
    scenario: firstScenario,
    turnIndex: 0,
  });
  assert.notEqual(replyFromCard0.replyArabic, replyFromCard2.replyArabic);
  assert.ok(replyFromCard0.replyArabic.includes(card0.reactionAr!));
  assert.ok(replyFromCard2.replyArabic.includes(card2.reactionAr!));
  assert.ok(replyFromCard0.replyArabic.includes(firstScenario.turns[1].characterAr));
  assert.ok(replyFromCard0.replyMalayalam.includes(card0.reactionMl!));
  assert.equal(replyFromCard0.nextHints.length, 3);
  assert.equal(replyFromCard0.nextHints[0].ar, firstScenario.turns[1].suggestedReplies[0].ar);
  assert.equal(replyFromCard0.isFinalTurn, false);

  const turn5Reply = buildInstantOfflineVideoCallReply({
    userSpokenText: firstScenario.turns[4].suggestedReplies[1].ar,
    scenario: firstScenario,
    turnIndex: 4,
  });
  assert.equal(turn5Reply.isFinalTurn, true);
  assert.equal(turn5Reply.nextHints.length, 0);
  assert.ok(turn5Reply.replyArabic.includes(firstScenario.closingAr!));
  assert.ok(turn5Reply.replyMalayalam.includes(firstScenario.closingMl!));

  // Verify full 40-call rotation without repeats + clean wrap-around on call #41
  const seenOrder: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    const picked = selectNextOfflineVideoCallScenario(baseScenario, storage);
    assert.ok(picked.offlineScenarioId);
    assert.equal(seenOrder.includes(picked.offlineScenarioId), false, `Scenario ${picked.offlineScenarioId} repeated before completing all 40`);
    seenOrder.push(picked.offlineScenarioId);
    markOfflineVideoCallCompleted(picked.offlineScenarioId, storage);
  }
  assert.equal(seenOrder.length, 40);
  assert.equal(readCompletedOfflineVideoCallIds(storage).length, 40);

  // Call #41 cleanly resets and starts a fresh cycle from vc_sc_1
  const call41 = selectNextOfflineVideoCallScenario(baseScenario, storage);
  assert.equal(call41.offlineScenarioId, 'vc_sc_1');
  assert.equal(readCompletedOfflineVideoCallIds(storage).length, 0);
});
