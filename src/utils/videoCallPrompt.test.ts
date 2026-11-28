import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GEMINI_API_KEY_STORAGE_KEY,
  GEMINI_BUSY_RETRY_DELAY_MS,
  GEMINI_CANDIDATE_MODELS,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_MODEL_STORAGE_KEY,
  GEMINI_REQUEST_TIMEOUT_MS,
  GEMINI_TEMPERATURE,
  GEMINI_VIDEO_CALL_MODEL,
  GEMINI_VIDEO_CALL_TIMEOUT_MS,
  VIDEO_CALL_MINIMAL_SYSTEM_PROMPT,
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

test('resolveServerGeminiApiKey reads GEMINI_API_KEY automatically and uses ultra-fast gemini-2.5-flash defaults', () => {
  assert.equal(GEMINI_VIDEO_CALL_MODEL, 'gemini-2.5-flash');
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-2.0-flash');
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 4000);
  assert.equal(GEMINI_MAX_OUTPUT_TOKENS, 120);
  assert.equal(GEMINI_TEMPERATURE, 0.7);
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

test('extractPreviouslyAskedQuestions and buildTariqSystemInstruction use minimal Arabic-only prompt with caller name and anti-repeat', () => {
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
  assert.ok(systemPrompt.includes(VIDEO_CALL_MINIMAL_SYSTEM_PROMPT));
  assert.ok(systemPrompt.includes('Output ONLY the Arabic text.'));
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

test('sanitizeGeminiVideoCallPayload parses plain vocalized Arabic text directly and strips guillemets/prefixes', () => {
  const plain = sanitizeGeminiVideoCallPayload(
    'طَارِق: «نَعَمْ بِالطَّبْعِ يَا صَدِيقِي! هَلْ تُحِبُّ الْقَهْوَةَ الْعَرَبِيَّةَ؟»',
    6,
    false
  );
  assert.ok(plain);
  assert.equal(plain.replyArabic, 'نَعَمْ بِالطَّبْعِ يَا صَدِيقِي! هَلْ تُحِبُّ الْقَهْوَةَ الْعَرَبِيَّةَ؟');
  assert.equal(plain.replyArabic.includes('«'), false);
  assert.equal(plain.replyArabic.includes('»'), false);
  assert.equal(plain.nextHints.length, 3);
  assert.equal(plain.xpEarned, 6);

  // Also gracefully unwraps legacy JSON responses if ever returned
  const legacyJson = sanitizeGeminiVideoCallPayload(
    '```json\n{"replyArabic":"أَهْلًا يَا صَدِيقِي! كَيْفَ يَوْمُكَ؟"}\n```',
    4,
    false
  );
  assert.ok(legacyJson);
  assert.equal(legacyJson.replyArabic, 'أَهْلًا يَا صَدِيقِي! كَيْفَ يَوْمُكَ؟');
});

test('Direct REST helpers build trimmed gemini-2.5-flash endpoints, use 4s video-call / 20s test timeout, and format HTTP status + Vertex AQ. key guidance', () => {
  assert.equal(GEMINI_REQUEST_TIMEOUT_MS, 20000);
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 4000);
  assert.equal(GEMINI_MODEL_STORAGE_KEY, 'gemini_api_model');

  const endpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ');
  assert.equal(
    endpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyTestKey123'
  );
  const fallbackEndpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ', GEMINI_FALLBACK_MODEL);
  assert.equal(
    fallbackEndpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=AIzaSyTestKey123'
  );

  const ping = buildGeminiTestPingBody();
  assert.equal(ping.contents[0].parts[0].text, 'Hi');

  const extractedText = extractGeminiRestText({
    candidates: [{ content: { parts: [{ text: 'أَهْلًا بِكَ يَا صَدِيقِي!' }] } }],
  });
  assert.equal(extractedText, 'أَهْلًا بِكَ يَا صَدِيقِي!');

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

  assert.equal(isGeminiModelNotFoundError(404, 'models/gemini-2.5-flash is not found'), true);
  assert.equal(isGeminiModelNotFoundError(400, 'API key not valid'), false);
});

test('testAndSaveGeminiApiKey trims spaces, tests gemini-2.5-flash first, falls back to gemini-2.0-flash on 404, and surfaces exact HTTP error', async () => {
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
    assert.equal(okRes.model, 'gemini-2.5-flash');
  }
  assert.equal(
    capturedUrl,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyValidKey999'
  );
  assert.ok(capturedBody.includes('"Hi"'));
  assert.equal(getSavedGeminiApiKey(storage), 'AIzaSyValidKey999');
  assert.equal(getSavedGeminiModel(storage), 'gemini-2.5-flash');

  // 404 on gemini-2.5-flash -> automatically retries gemini-2.0-flash and saves it in localStorage
  const fallbackStorage = createMemoryStorage();
  const requestedUrls: string[] = [];
  const fallbackFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes('models/gemini-2.5-flash')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 404,
            message: 'models/gemini-2.5-flash is not found for API version v1beta',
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
    assert.equal(fallbackRes.model, 'gemini-2.0-flash');
  }
  assert.equal(requestedUrls.length, 2);
  assert.ok(requestedUrls[0].includes('models/gemini-2.5-flash'));
  assert.ok(requestedUrls[1].includes('models/gemini-2.0-flash'));
  assert.equal(getSavedGeminiApiKey(fallbackStorage), 'AIzaSyFallbackKey');
  assert.equal(getSavedGeminiModel(fallbackStorage), 'gemini-2.0-flash');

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

test('requestDynamicVideoCallReply sends minimal single-sentence plain-text gemini-2.5-flash payload (maxOutputTokens: 120, temp: 0.7, no JSON schema)', async () => {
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
                  text: 'نَعَمْ يَا سَجَّادُ، أَنَا أَعْرِفُ اسْمَكَ! كَيْفَ كَانَ يَوْمُكَ الْيَوْمَ؟',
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
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyDirectRestKey'
  );
  assert.ok(captured.payload);
  assert.ok(Array.isArray(captured.payload.contents));
  const genCfg = captured.payload.generationConfig as Record<string, unknown>;
  assert.equal(genCfg.maxOutputTokens, 120);
  assert.equal(genCfg.temperature, 0.7);
  assert.deepEqual(genCfg.thinkingConfig, { thinkingBudget: 0 });
  assert.equal('responseMimeType' in genCfg, false);
  assert.equal('responseSchema' in genCfg, false);

  assert.equal(reply.source, 'gemini_direct');
  assert.equal(reply.model, 'gemini-2.5-flash');
  assert.ok(reply.replyArabic.includes('سَجَّادُ'));
  assert.equal(reply.nextHints.length, 3);

  // Non-retryable auth error (HTTP 403) is still surfaced clearly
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
        { apiKey: 'AIzaSyDirectRestKey', fetchImpl: errorFetch }
      ),
    /HTTP 403: API key forbidden for this project\./
  );

  // Missing key on GitHub Pages throws actionable Profile setup error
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
        }
      ),
    (err: unknown) => err instanceof Error && err.message === MISSING_API_KEY_ERROR_ML
  );

  // Storage trimming + 3-model fallback ordering + body builder sanity checks
  const st = createMemoryStorage();
  saveGeminiApiKey('  AIzaTrimmed  ', st);
  assert.equal(getSavedGeminiApiKey(st), 'AIzaTrimmed');
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  saveGeminiModel('gemini-2.0-flash', st);
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-2.0-flash',
    'gemini-2.5-flash',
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
  const restBody25 = buildGeminiRestRequestBody(parsedForBody, 4, 'gemini-2.5-flash');
  assert.equal(restBody25.generationConfig.maxOutputTokens, 120);
  assert.equal(restBody25.generationConfig.temperature, 0.7);
  assert.deepEqual(restBody25.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  assert.equal('responseMimeType' in restBody25.generationConfig, false);
  assert.equal('responseSchema' in restBody25.generationConfig, false);
  const restBody20 = buildGeminiRestRequestBody(parsedForBody, 4, 'gemini-2.0-flash');
  assert.equal('thinkingConfig' in restBody20.generationConfig, false);
});

test('requestDynamicVideoCallReply auto-falls back to local Smart Arabic Responder on strict timeout, offline, or 503 spikes without freezing', async () => {
  assert.equal(GEMINI_BUSY_RETRY_DELAY_MS, 1000);
  assert.deepEqual([...GEMINI_CANDIDATE_MODELS], [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-flash-latest',
  ]);
  assert.equal(isGeminiRetryableOrBusyError(503, 'High demand'), true);
  assert.equal(isGeminiRetryableOrBusyError(429, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(isGeminiRetryableOrBusyError(400, 'API key not valid'), false);

  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);

  // Case 1: Slow network exceeding timeout aborts cleanly and replies via Smart Arabic Responder
  let slowFetchInvoked = false;
  const hangingFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    slowFetchInvoked = true;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        const abortErr = new Error('The operation was aborted.');
        abortErr.name = 'AbortError';
        reject(abortErr);
      });
    });
  }) as typeof fetch;

  const timeoutReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'هل تعرف اسمي؟',
      scenario,
      turnIndex: 0,
      history: [{ speaker: 'character', text: scenario.turns[0].characterAr }],
      learnerName: 'Sajjad',
    },
    { apiKey: 'AIzaSySlowNetKey', fetchImpl: hangingFetch, timeoutMs: 250 }
  );

  assert.equal(slowFetchInvoked, true);
  assert.equal(timeoutReply.source, 'smart_fallback');
  assert.ok(/[\u064B-\u0652]/.test(timeoutReply.replyArabic), 'Fallback reply must have vocalized Arabic with Harakat');
  assert.ok(timeoutReply.replyArabic.includes('Sajjad'));
  assert.equal(timeoutReply.nextHints.length, 3);

  // Case 2: All models return HTTP 503 -> seamlessly falls back to Smart Arabic Responder instead of exposing raw 503
  const attemptedModels: string[] = [];
  const all503Fetch = (async (input: RequestInfo | URL) => {
    const match = String(input).match(/models\/([^:]+):generateContent/);
    if (match) attemptedModels.push(match[1]);
    return new Response(
      JSON.stringify({ error: { code: 503, message: 'Service unavailable', status: 'UNAVAILABLE' } }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const busyFallbackReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'أحب القهوة العربية',
      scenario,
      turnIndex: 1,
      history: [{ speaker: 'character', text: 'كَيْفَ حَالُكَ الْيَوْمَ؟' }],
    },
    { apiKey: 'AIzaSyBusy503Key', fetchImpl: all503Fetch, timeoutMs: 3000 }
  );

  assert.equal(busyFallbackReply.source, 'smart_fallback');
  assert.deepEqual(attemptedModels, ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']);
  assert.ok(/[\u064B-\u0652]/.test(busyFallbackReply.replyArabic));

  // Case 3: Offline mode immediately replies via Smart Arabic Responder without throwing
  const offlineReply = await requestDynamicVideoCallReply(
    {
      userSpokenText: 'مَرْحَبًا يَا طَارِقُ',
      scenario,
      turnIndex: 0,
      history: [],
    },
    { apiKey: 'AIzaSyOfflineKey', online: false, fetchImpl: all503Fetch }
  );

  assert.equal(offlineReply.source, 'smart_fallback');
  assert.ok(/[\u064B-\u0652]/.test(offlineReply.replyArabic));
});
