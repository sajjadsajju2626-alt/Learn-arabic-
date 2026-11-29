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
  buildGeminiConversationContents,
  buildTariqSystemInstruction,
  extractPreviouslyAskedQuestions,
  generateSmartArabicFallbackReply,
  isGeminiModelNotFoundError,
  isGeminiRetryableOrBusyError,
  isGenericLearnerName,
  parseValidatedVideoCallBody,
  resolveServerGeminiApiKey,
  sanitizeGeminiVideoCallPayload,
} from './videoCallPrompt';
import {
  OFFLINE_ERROR_ML,
  canUseServerGeminiEndpoint,
  requestDynamicVideoCallReply,
} from './videoCallConversation';
import { UNIT_VIDEO_CALLS } from '../data/unitVideoCalls';

test('resolveServerGeminiApiKey reads process.env.GEMINI_API_KEY automatically with ultra-fast 4s / 120-token / 0.7-temp defaults', () => {
  assert.equal(GEMINI_VIDEO_CALL_MODEL, 'gemini-2.5-flash');
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite');
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 4000);
  assert.equal(GEMINI_MAX_OUTPUT_TOKENS, 120);
  assert.equal(GEMINI_TEMPERATURE, 0.7);
  assert.equal(GEMINI_CANDIDATE_MODELS.includes('gemini-2.0-flash' as never), false);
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

  // Offline check
  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'مَرْحَبًا يَا طَارِقُ',
          scenario,
          turnIndex: 0,
          history: [],
        },
        {
          online: false,
          fetchImpl: mockServerFetch,
          location: { protocol: 'https:', hostname: 'ais-pre-example.run.app' },
        }
      ),
    (err: unknown) => err instanceof Error && err.message === OFFLINE_ERROR_ML
  );

  assert.equal(isGeminiModelNotFoundError(404, 'not found'), true);
  assert.equal(isGeminiRetryableOrBusyError(503, 'High demand'), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'ais-pre-example.run.app' }, true), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'user.github.io' }, true), false);
});
