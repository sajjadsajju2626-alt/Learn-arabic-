import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_BUSY_RETRY_DELAY_MS,
  GEMINI_CANDIDATE_MODELS,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL_STORAGE_KEY,
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_VIDEO_CALL_MODEL,
  VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML,
  buildGeminiConversationContents,
  buildGeminiRestEndpoint,
  buildGeminiRestRequestBody,
  buildGeminiTestPingBody,
  buildTariqSystemInstruction,
  extractGeminiRestError,
  extractGeminiRestText,
  extractPreviouslyAskedQuestions,
  isGeminiModelNotFoundError,
  isGeminiRetryableOrBusyError,
  isGenericLearnerName,
  parseValidatedVideoCallBody,
  resolveServerGeminiApiKey,
  sanitizeGeminiVideoCallPayload,
} from './videoCallPrompt';
import {
  MISSING_API_KEY_ERROR_ML,
  canUseServerGeminiEndpoint,
  getOrderedGeminiModels,
  getSavedGeminiApiKey,
  getSavedGeminiModel,
  requestDynamicVideoCallReply,
  saveGeminiApiKey,
  saveGeminiModel,
  testAndSaveGeminiApiKey,
} from './videoCallConversation';
import { UNIT_VIDEO_CALLS } from '../data/unitVideoCalls';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('resolveServerGeminiApiKey reads GEMINI_API_KEY automatically and ignores placeholder values', () => {
  assert.equal(GEMINI_VIDEO_CALL_MODEL, 'gemini-3.8-flash');
  assert.equal(GEMINI_API_KEY_STORAGE_KEY, 'gemini_api_key');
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
    userSpokenText: 'هل تعرف اسمي؟',
    characterKey: 'tariq',
    learnerName: 'Sajjad',
    unitNumber: 15,
    turnIndex: 2,
    totalTurns: 5,
    conversationHistory: history,
  });

  assert.ok(parsed);
  assert.equal(parsed.userSpokenText, 'هل تعرف اسمي؟');
  assert.equal(parsed.learnerName, 'Sajjad');
  assert.equal(parsed.history.length, 16);
  assert.equal(isGenericLearnerName('പഠിതാവ്'), true);
  assert.equal(isGenericLearnerName('Sajjad'), false);
});

test('extractPreviouslyAskedQuestions and buildTariqSystemInstruction prevent repeating questions and handle name queries', () => {
  const parsed = parseValidatedVideoCallBody({
    userSpokenText: 'هل تعرف اسمي؟',
    learnerName: 'Sajjad',
    unitNumber: 15,
    turnIndex: 1,
    totalTurns: 5,
    history: [
      {
        speaker: 'character',
        text: 'أَهْلًا وَسَهْلًا يَا صَدِيقِي! كَيْفَ حَالُكَ الْيَوْمَ؟ وَمَاذَا تُحِبُّ أَنْ نَتَحَدَّثَ عَنْهُ؟',
      },
      { speaker: 'user', text: 'هل تعرف اسمي؟' },
    ],
  });
  assert.ok(parsed);

  const asked = extractPreviouslyAskedQuestions(parsed.history);
  assert.equal(asked.length, 2);
  assert.ok(asked[0].includes('كَيْفَ حَالُكَ'));

  const systemPrompt = buildTariqSystemInstruction(parsed, 6);
  assert.ok(systemPrompt.includes('طَارِق'));
  assert.ok(systemPrompt.includes('Sajjad'));
  assert.ok(systemPrompt.includes('PREVIOUSLY ASKED QUESTIONS'));
  assert.ok(systemPrompt.includes('كَيْفَ حَالُكَ'));
  assert.ok(systemPrompt.includes('FULL HARAKAT'));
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

test('sanitizeGeminiVideoCallPayload strips guillemets and parses structured JSON cleanly', () => {
  const payload = sanitizeGeminiVideoCallPayload(
    '```json\n{"replyArabic":"نَعَمْ بِالطَّبْعِ يَا «صَدِيقِي»! كَيْفَ يُمْكِنُنِي مُسَاعَدَتُكَ الْيَوْمَ؟","replyTransliteration":"നഅം","replyMalayalam":"അതെ","nextHints":[{"ar":"أُرِيدُ تَعَلُّمَ الْعَرَبِيَّةِ","tr":"ഉരീദു","ml":"എനിക്ക് അറബി പഠിക്കണം"}],"xpEarned":6}\n```',
    6,
    false
  );
  assert.ok(payload);
  assert.equal(payload.replyArabic.includes('«'), false);
  assert.equal(payload.replyArabic.includes('»'), false);
  assert.equal(payload.nextHints.length, 1);
  assert.equal(payload.xpEarned, 6);
});

test('Direct REST helpers build trimmed endpoints, use 20s timeout, detect 404 model errors, and format HTTP status + Vertex AQ. key guidance', () => {
  assert.equal(GEMINI_REQUEST_TIMEOUT_MS, 20000);
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash');
  assert.equal(GEMINI_MODEL_STORAGE_KEY, 'gemini_api_model');

  const endpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ');
  assert.equal(
    endpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=AIzaSyTestKey123'
  );
  const fallbackEndpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ', GEMINI_FALLBACK_MODEL);
  assert.equal(
    fallbackEndpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyTestKey123'
  );

  const ping = buildGeminiTestPingBody();
  assert.equal(ping.contents[0].parts[0].text, 'Hi');

  const extractedText = extractGeminiRestText({
    candidates: [{ content: { parts: [{ text: '{"replyArabic":"أَهْلًا"}' }] } }],
  });
  assert.equal(extractedText, '{"replyArabic":"أَهْلًا"}');

  assert.equal(
    extractGeminiRestError({ error: { message: 'API key not valid. Please pass a valid API key.' } }, 400),
    'HTTP 400: API key not valid. Please pass a valid API key.'
  );
  assert.equal(extractGeminiRestError(null, 403), 'HTTP 403: Gemini API error');

  const vertexErr = extractGeminiRestError(
    { error: { message: 'API keys are not supported by this API.' } },
    400,
    'AQ.Ab8RN6TestVertexKey'
  );
  assert.ok(vertexErr.includes('HTTP 400: API keys are not supported by this API.'));
  assert.ok(vertexErr.includes('AIzaSy...'));
  assert.ok(vertexErr.includes('AQ.'));

  assert.equal(isGeminiModelNotFoundError(404, 'models/gemini-3.8-flash is not found'), true);
  assert.equal(isGeminiModelNotFoundError(400, 'API key not valid'), false);
});

test('testAndSaveGeminiApiKey trims spaces, tries gemini-3.8-flash then auto-falls back to gemini-2.5-flash on 404, persists working model, and surfaces exact HTTP error', async () => {
  const storage = createMemoryStorage();
  let capturedUrl = '';
  let capturedBody = '';

  const okFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hello!' }] } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const okRes = await testAndSaveGeminiApiKey('   AIzaSyValidKey999   ', okFetch, storage);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.model, 'gemini-3.8-flash');
  }
  assert.equal(
    capturedUrl,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=AIzaSyValidKey999'
  );
  assert.ok(capturedBody.includes('"Hi"'));
  assert.equal(getSavedGeminiApiKey(storage), 'AIzaSyValidKey999');
  assert.equal(getSavedGeminiModel(storage), 'gemini-3.8-flash');

  // 404 on gemini-3.8-flash -> automatically retries gemini-2.5-flash and saves it in localStorage
  const fallbackStorage = createMemoryStorage();
  const requestedUrls: string[] = [];
  const fallbackFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes('models/gemini-3.8-flash')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 404,
            message: 'models/gemini-3.8-flash is not found for API version v1beta',
            status: 'NOT_FOUND',
          },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hello!' }] } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const fallbackRes = await testAndSaveGeminiApiKey('AIzaSyFallbackKey', fallbackFetch, fallbackStorage);
  assert.equal(fallbackRes.ok, true);
  if (fallbackRes.ok) {
    assert.equal(fallbackRes.model, 'gemini-2.5-flash');
  }
  assert.equal(requestedUrls.length, 2);
  assert.ok(requestedUrls[0].includes('models/gemini-3.8-flash'));
  assert.ok(requestedUrls[1].includes('models/gemini-2.5-flash'));
  assert.equal(getSavedGeminiApiKey(fallbackStorage), 'AIzaSyFallbackKey');
  assert.equal(getSavedGeminiModel(fallbackStorage), 'gemini-2.5-flash');

  // Rejected key (e.g., Vertex AQ. key) surfaces exact HTTP status + Google error + guidance and does NOT save
  const badFetch = (async () =>
    new Response(
      JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  const storage2 = createMemoryStorage();
  const badRes = await testAndSaveGeminiApiKey('AQ.BadVertexKey', badFetch, storage2);
  assert.equal(badRes.ok, false);
  if (!badRes.ok) {
    assert.ok(badRes.error.startsWith('HTTP 400: API key not valid. Please pass a valid API key.'));
    assert.ok(badRes.error.includes('AIzaSy...'));
  }
  assert.equal(getSavedGeminiApiKey(storage2), '');
});

test('requestDynamicVideoCallReply calls direct REST gemini-3.8-flash with trimmed key, forwards full history, and surfaces real errors without hardcoded templates', async () => {
  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);

  const captured: { url: string; payload: Record<string, unknown> | null } = {
    url: '',
    payload: null,
  };
  const mockDirectFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.url = String(input);
    captured.payload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    replyArabic: 'نَعَمْ يَا سَجَّادُ، أَنَا أَعْرِفُ اسْمَكَ! كَيْفَ كَانَ يَوْمُكَ الْيَوْمَ؟',
                    replyTransliteration: 'നഅം യാ സജ്ജാദ്, അന അഅ്രിഫു ഇസ്മക! കൈഫ കാന യൗമുകൽ യൗം?',
                    replyMalayalam: 'അതെ സജ്ജാദ്, എനിക്ക് നിങ്ങളുടെ പേര് അറിയാം! ഇന്നത്തെ ദിവസം എങ്ങനെയായിരുന്നു?',
                    nextHints: [
                      { ar: 'يَوْمِي مُمْتَازٌ', tr: 'യൗമീ മുംതാസ്', ml: 'എന്റെ ദിവസം മികച്ചതാണ്' },
                      { ar: 'ذَهَبْتُ إِلَى الْعَمَلِ الْيَوْمَ', tr: 'ദഹബ്തു ഇലൽ അമലിൽ യൗം', ml: 'ഇന്ന് ഞാൻ ജോലിക്ക് പോയി' },
                    ],
                    xpEarned: 6,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const reply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'هل تعرف اسمي؟',
      scenario,
      turnIndex: 0,
      history: [
        { speaker: 'character', text: scenario.turns[0].characterAr },
        { speaker: 'user', text: 'هل تعرف اسمي؟' },
      ],
      learnerName: 'Sajjad',
    },
    { apiKey: '  AIzaSyDirectRestKey  ', fetchImpl: mockDirectFetch }
  );

  assert.equal(
    captured.url,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=AIzaSyDirectRestKey'
  );
  assert.ok(captured.payload);
  assert.ok(Array.isArray(captured.payload.contents));
  assert.equal(reply.source, 'gemini_direct');
  assert.ok(reply.replyArabic.includes('سَجَّادُ'));
  assert.equal(reply.nextHints.length, 2);

  // Verify non-retryable auth error (HTTP 403) is thrown immediately without hardcoded template replies
  const errorFetch = (async () =>
    new Response(
      JSON.stringify({ error: { message: 'API key forbidden for this project.' } }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'أحب القهوة',
          scenario,
          turnIndex: 0,
          history: [],
        },
        { apiKey: 'AIzaSyDirectRestKey', fetchImpl: errorFetch, retryDelayMs: 0 }
      ),
    /HTTP 403: API key forbidden for this project\./
  );

  // Verify missing key on GitHub Pages throws actionable Profile setup error
  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'أحب القهوة',
          scenario,
          turnIndex: 0,
          history: [],
        },
        {
          apiKey: '',
          location: { protocol: 'https:', hostname: 'user.github.io' },
          online: true,
          fetchImpl: errorFetch,
          retryDelayMs: 0,
        }
      ),
    (err: unknown) => err instanceof Error && err.message === MISSING_API_KEY_ERROR_ML
  );

  // Storage trimming + 4-model fallback ordering + endpoint detection sanity checks
  const st = createMemoryStorage();
  saveGeminiApiKey('  AIzaTrimmed  ', st);
  assert.equal(getSavedGeminiApiKey(st), 'AIzaTrimmed');
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-3.8-flash',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  saveGeminiModel('gemini-2.5-flash', st);
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-2.5-flash',
    'gemini-3.8-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'example.run.app' }, true), true);
  assert.equal(canUseServerGeminiEndpoint({ protocol: 'https:', hostname: 'user.github.io' }, true), false);

  const parsedForBody = parseValidatedVideoCallBody({
    userSpokenText: 'أريد القهوة',
    unitNumber: 15,
    turnIndex: 0,
    totalTurns: 5,
    history: [],
  });
  assert.ok(parsedForBody);
  const restBody38 = buildGeminiRestRequestBody(parsedForBody, 4, 'gemini-3.8-flash');
  assert.equal(restBody38.generationConfig.responseMimeType, 'application/json');
  assert.equal(restBody38.generationConfig.responseSchema.type, 'OBJECT');
  assert.equal('thinkingConfig' in restBody38.generationConfig, false);
  const restBody25 = buildGeminiRestRequestBody(parsedForBody, 4, 'gemini-2.5-flash');
  assert.deepEqual(restBody25.generationConfig.thinkingConfig, { thinkingBudget: 0 });
});

test('requestDynamicVideoCallReply auto-falls back from gemini-3.8-flash to gemini-2.5-flash on 404, persists working model, and reuses it directly on the next turn', async () => {
  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);
  const storage = createMemoryStorage();
  const calledUrls: string[] = [];

  const fallbackFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calledUrls.push(url);
    if (url.includes('models/gemini-3.8-flash')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 404,
            message: 'models/gemini-3.8-flash is not found',
            status: 'NOT_FOUND',
          },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    replyArabic: 'أَهْلًا بِكَ يَا صَدِيقِي! مَاذَا تُحِبُّ أَنْ تَشْرَبَ الْيَوْمَ؟',
                    replyTransliteration: 'അഹ്ലൻ ബിക യാ സ്വദീഖീ!',
                    replyMalayalam: 'സ്വാഗതം സുഹൃത്തേ! ഇന്ന് എന്താണ് കുടിക്കാൻ ആഗ്രഹിക്കുന്നത്?',
                    nextHints: [
                      { ar: 'أُرِيدُ قَهْوَةً سَاخِنَةً', tr: 'ഉരീദു ഖഹ്വതൻ സാഖിന', ml: 'എനിക്ക് ചൂടുള്ള കാപ്പി വേണം' },
                    ],
                    xpEarned: 6,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const firstReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'أَهْلًا يَا طَارِقُ',
      scenario,
      turnIndex: 0,
      history: [{ speaker: 'user', text: 'أَهْلًا يَا طَارِقُ' }],
    },
    { apiKey: 'AIzaSyAutoFallbackKey', fetchImpl: fallbackFetch, storage }
  );

  assert.equal(firstReply.model, 'gemini-2.5-flash');
  assert.equal(calledUrls.length, 2);
  assert.ok(calledUrls[0].includes('models/gemini-3.8-flash'));
  assert.ok(calledUrls[1].includes('models/gemini-2.5-flash'));
  assert.equal(getSavedGeminiModel(storage), 'gemini-2.5-flash');

  // Second turn should hit the saved working model (`gemini-2.5-flash`) directly on the first request
  calledUrls.length = 0;
  const secondReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'أُرِيدُ قَهْوَةً',
      scenario,
      turnIndex: 1,
      history: [{ speaker: 'user', text: 'أُرِيدُ قَهْوَةً' }],
    },
    { apiKey: 'AIzaSyAutoFallbackKey', fetchImpl: fallbackFetch, storage }
  );

  assert.equal(secondReply.model, 'gemini-2.5-flash');
  assert.equal(calledUrls.length, 1);
  assert.ok(calledUrls[0].includes('models/gemini-2.5-flash'));
});

test('requestDynamicVideoCallReply handles HTTP 503/429 busy spikes by retrying once and seamlessly falling back through gemini-2.5-flash, gemini-2.0-flash, and gemini-flash-latest without raw 503 errors', async () => {
  assert.equal(GEMINI_BUSY_RETRY_DELAY_MS, 1000);
  assert.deepEqual([...GEMINI_CANDIDATE_MODELS], [
    'gemini-3.8-flash',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  assert.equal(isGeminiRetryableOrBusyError(503, 'High demand'), true);
  assert.equal(isGeminiRetryableOrBusyError(429, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(isGeminiRetryableOrBusyError(400, 'API key not valid'), false);

  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);

  // Case 1: 3.8-flash returns 503 twice (initial + 1 retry), 2.5-flash returns 429, 2.0-flash returns 404 -> gemini-flash-latest succeeds!
  const storage = createMemoryStorage();
  const attemptedModels: string[] = [];
  const busyCascadeFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const match = url.match(/models\/([^:]+):generateContent/);
    const modelName = match ? match[1] : 'unknown';
    attemptedModels.push(modelName);

    if (modelName === 'gemini-3.8-flash') {
      return new Response(
        JSON.stringify({
          error: {
            code: 503,
            message: 'This model is currently experiencing high demand. Spikes in demand are usually temporary.',
            status: 'UNAVAILABLE',
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (modelName === 'gemini-2.5-flash') {
      return new Response(
        JSON.stringify({ error: { code: 429, message: 'Resource exhausted', status: 'RESOURCE_EXHAUSTED' } }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (modelName === 'gemini-2.0-flash') {
      return new Response(
        JSON.stringify({ error: { code: 404, message: 'Not found', status: 'NOT_FOUND' } }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    replyArabic: 'أَهْلًا وَسَهْلًا يَا صَدِيقِي! كَيْفَ يَوْمُكَ؟',
                    replyTransliteration: 'അഹ്ലൻ വ സഹ്‌ലൻ യാ സ്വദീഖീ!',
                    replyMalayalam: 'സ്വാഗതം സുഹൃത്തേ! ഇന്നത്തെ ദിവസം എങ്ങനെയുണ്ട്?',
                    nextHints: [
                      { ar: 'يَوْمِي جَمِيلٌ جِدًّا', tr: 'യൗമീ ജമീലുൻ ജിദ്ദൻ', ml: 'എന്റെ ദിവസം വളരെ മനോഹരമാണ്' },
                    ],
                    xpEarned: 6,
                  }),
                },
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const reply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'مَرْحَبًا يَا طَارِقُ',
      scenario,
      turnIndex: 0,
      history: [{ speaker: 'user', text: 'مَرْحَبًا يَا طَارِقُ' }],
    },
    { apiKey: 'AIzaSyPeakLoadKey', fetchImpl: busyCascadeFetch, storage, retryDelayMs: 0 }
  );

  assert.equal(reply.model, 'gemini-flash-latest');
  assert.ok(reply.replyArabic.includes('أَهْلًا'));
  // Primary model tried twice (initial + 1 retry), then 2.5 -> 2.0 -> flash-latest
  assert.deepEqual(attemptedModels, [
    'gemini-3.8-flash',
    'gemini-3.8-flash',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  // Primary preference is preserved after transient 503 spike so next turn tries gemini-3.8-flash again
  assert.equal(getSavedGeminiModel(storage), 'gemini-3.8-flash');

  // Case 2: If every single model in the chain returns HTTP 503, throw friendly message (never raw HTTP 503)
  const all503Fetch = (async () =>
    new Response(
      JSON.stringify({ error: { code: 503, message: 'Service unavailable', status: 'UNAVAILABLE' } }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'كَيْفَ حَالُكَ؟',
          scenario,
          turnIndex: 0,
          history: [],
        },
        { apiKey: 'AIzaSyAllBusyKey', fetchImpl: all503Fetch, storage, retryDelayMs: 0 }
      ),
    (err: unknown) =>
      err instanceof Error &&
      err.message === VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML &&
      !err.message.includes('HTTP 503')
  );
});


