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
  describeEmptyGeminiRestResponse,
  extractGeminiRestError,
  extractGeminiRestText,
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
  MISSING_API_KEY_ERROR_ML,
  OFFLINE_ERROR_ML,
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

test('resolveServerGeminiApiKey reads GEMINI_API_KEY automatically and uses active gemini-2.5-flash defaults without deprecated 2.0 models', () => {
  assert.equal(GEMINI_VIDEO_CALL_MODEL, 'gemini-2.5-flash');
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-2.5-flash-lite');
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 15000);
  assert.equal(GEMINI_MAX_OUTPUT_TOKENS, 512);
  assert.equal(GEMINI_TEMPERATURE, 0.65);
  assert.equal(GEMINI_API_KEY_STORAGE_KEY, 'gemini_api_key');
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

test('buildTariqSystemInstruction enforces context-aware direct replies, full Harakat, and 2-line AR+ML output', () => {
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
  assert.ok(systemPrompt.includes('not like traveling'));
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
    'AR: أَفْهَمُكَ تَمَامًا يَا صَدِيقِي، الرَّاحَةُ فِي الْبَيْتِ جَمِيلَةٌ جِدًّا! مَاذَا تُحِبُّ أَنْ تَفْعَلَ فِي الْبَيْتِ؟\nML: എനിക്ക് നന്നായി മനസ്സിലാകുന്നു സുഹൃത്തേ, വീട്ടിൽ വിശ്രമിക്കുന്നത് വളരെ നല്ലതാണ്! വീട്ടിൽ എന്താണ് ചെയ്യാൻ ഇഷ്ടം? (മികച്ച ശ്രമം!)',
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
  assert.ok(tagged.replyMalayalam.includes('മികച്ച ശ്രമം!'));
  assert.equal(tagged.nextHints.length, 3);
  assert.ok(tagged.nextHints.some((h) => h.ar.includes('الْبَيْتِ') || h.ar.includes('عَائِلَتِي')));

  // Inline single-line AR + ML split
  const inline = sanitizeGeminiVideoCallPayload(
    'AR: «لَا بَأْسَ يَا صَدِيقِي!» هَلْ تُحِبُّ الْقِرَاءَةَ؟ ML: കുഴപ്പമില്ല സുഹൃത്തേ! നിങ്ങൾക്ക് വായിക്കാൻ ഇഷ്ടമാണോ?',
    4,
    false
  );
  assert.ok(inline);
  assert.equal(inline.replyArabic, 'لَا بَأْسَ يَا صَدِيقِي! هَلْ تُحِبُّ الْقِرَاءَةَ؟');
  assert.equal(inline.replyMalayalam, 'കുഴപ്പമില്ല സുഹൃത്തേ! നിങ്ങൾക്ക് വായിക്കാൻ ഇഷ്ടമാണോ?');

  // Unlabeled 2-line script-aware split (Arabic line + Malayalam line)
  const unlabeled = sanitizeGeminiVideoCallPayload(
    'أَهْلًا بِكَ يَا صَدِيقِي! مَاذَا تُفَضِّلُ؟\nസ്വാഗതം സുഹൃത്തേ! നിങ്ങൾക്ക് എന്താണ് കൂടുതൽ ഇഷ്ടം?',
    4,
    false
  );
  assert.ok(unlabeled);
  assert.equal(unlabeled.replyArabic, 'أَهْلًا بِكَ يَا صَدِيقِي! مَاذَا تُفَضِّلُ؟');
  assert.equal(unlabeled.replyMalayalam, 'സ്വാഗതം സുഹൃത്തേ! നിങ്ങൾക്ക് എന്താണ് കൂടുതൽ ഇഷ്ടം?');

  // Legacy JSON compatibility
  const legacyJson = sanitizeGeminiVideoCallPayload(
    '```json\n{"replyArabic":"أَهْلًا يَا صَدِيقِي! كَيْفَ يَوْمُكَ؟","replyMalayalam":"സ്വാഗതം സുഹൃത്തേ!"}\n```',
    4,
    false
  );
  assert.ok(legacyJson);
  assert.equal(legacyJson.replyArabic, 'أَهْلًا يَا صَدِيقِي! كَيْفَ يَوْمُكَ؟');
  assert.equal(legacyJson.replyMalayalam, 'സ്വാഗതം സുഹൃത്തേ!');
});

test('generateSmartArabicFallbackReply directly understands negation/dislikes like not liking traveling with Harakat and Malayalam translation', () => {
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
  assert.ok(reply.replyArabic.includes('الْبَيْتِ'), 'Must acknowledge staying home/preferences rather than praising travel');
  assert.equal(reply.replyArabic.includes('مَكَانٌ جَمِيلٌ'), false, 'Must NOT treat "I do not like traveling" as praising a place');
  assert.ok(/[\u064B-\u0652]/.test(reply.replyArabic), 'Fallback reply must have clear Harakat');
  assert.ok(reply.replyMalayalam.includes('വീട്ടിൽ'), 'Fallback reply must include a concise Malayalam translation');
  assert.equal(reply.nextHints.length, 3);
});

test('Direct REST helpers build trimmed gemini-2.5-flash endpoints, use 15s video-call / 20s test timeout, filter thought parts, and format HTTP status + Vertex AQ. key guidance', () => {
  assert.equal(GEMINI_REQUEST_TIMEOUT_MS, 20000);
  assert.equal(GEMINI_VIDEO_CALL_TIMEOUT_MS, 15000);
  assert.equal(GEMINI_MODEL_STORAGE_KEY, 'gemini_api_model');

  const endpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ');
  assert.equal(
    endpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyTestKey123'
  );
  const fallbackEndpoint = buildGeminiRestEndpoint('  AIzaSyTestKey123  ', GEMINI_FALLBACK_MODEL);
  assert.equal(
    fallbackEndpoint,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=AIzaSyTestKey123'
  );

  const ping = buildGeminiTestPingBody();
  assert.equal(ping.contents[0].parts[0].text, 'Hi');

  const extractedText = extractGeminiRestText({
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: 'internal thinking draft' },
            { text: 'AR: أَهْلًا بِكَ يَا صَدِيقِي!\nML: സ്വാഗതം സുഹൃത്തേ!' },
          ],
        },
      },
    ],
  });
  assert.equal(extractedText, 'AR: أَهْلًا بِكَ يَا صَدِيقِي!\nML: സ്വാഗതം സുഹൃത്തേ!');
  assert.ok(
    describeEmptyGeminiRestResponse({ promptFeedback: { blockReason: 'SAFETY' } }).includes('SAFETY')
  );
  assert.ok(
    describeEmptyGeminiRestResponse({ candidates: [{ finishReason: 'MAX_TOKENS' }] }).includes('MAX_TOKENS')
  );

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

test('testAndSaveGeminiApiKey trims spaces, tests gemini-2.5-flash first, falls back to gemini-2.5-flash-lite on 404, and surfaces exact HTTP error', async () => {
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

  // 404 on gemini-2.5-flash -> automatically retries gemini-2.5-flash-lite and saves it in localStorage
  const fallbackStorage = createMemoryStorage();
  const requestedUrls: string[] = [];
  const fallbackFetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);
    if (url.includes('models/gemini-2.5-flash:')) {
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
    assert.equal(fallbackRes.model, 'gemini-2.5-flash-lite');
  }
  assert.equal(requestedUrls.length, 2);
  assert.ok(requestedUrls[0].includes('models/gemini-2.5-flash:'));
  assert.ok(requestedUrls[1].includes('models/gemini-2.5-flash-lite:'));
  assert.equal(getSavedGeminiApiKey(fallbackStorage), 'AIzaSyFallbackKey');
  assert.equal(getSavedGeminiModel(fallbackStorage), 'gemini-2.5-flash-lite');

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

test('requestDynamicVideoCallReply sends live user input (e.g. "ما اسمك") and full history to gemini-2.5-flash (maxOutputTokens: 512, temp: 0.65, no JSON schema)', async () => {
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
                  text: 'AR: اِسْمِي طَارِقٌ يَا سَجَّادُ! وَأَنْتَ، مِنْ أَيْنَ أَنْتَ؟\nML: എന്റെ പേര് താരിഖ് എന്നാണ് സജ്ജാദ്! നിങ്ങൾ എവിടെ നിന്നാണ്?',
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
    { apiKey: '  AIzaSyDirectRestKey  ', fetchImpl: mockDirectFetch }
  );

  assert.equal(
    captured.url,
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=AIzaSyDirectRestKey'
  );
  assert.ok(captured.payload);
  const contents = captured.payload.contents as Array<{ role: string; parts: Array<{ text: string }> }>;
  assert.ok(Array.isArray(contents));
  assert.equal(contents[contents.length - 1].role, 'user');
  assert.equal(contents[contents.length - 1].parts[0].text, 'ما اسمك');
  assert.ok(
    contents.some((c) => c.parts.some((p) => p.text.includes('السلام عليكم'))),
    'Must preserve prior conversation history in contents'
  );
  const genCfg = captured.payload.generationConfig as Record<string, unknown>;
  assert.equal(genCfg.maxOutputTokens, 512);
  assert.equal(genCfg.temperature, 0.65);
  assert.deepEqual(genCfg.thinkingConfig, { thinkingBudget: 0 });
  assert.equal('responseMimeType' in genCfg, false);
  assert.equal('responseSchema' in genCfg, false);

  assert.equal(reply.source, 'gemini_direct');
  assert.equal(reply.model, 'gemini-2.5-flash');
  assert.ok(reply.replyArabic.includes('طَارِقٌ'));
  assert.ok(reply.replyMalayalam.includes('താരിഖ്'));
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

  // Storage trimming + 3-model active fallback ordering + body builder sanity checks
  const st = createMemoryStorage();
  saveGeminiApiKey('  AIzaTrimmed  ', st);
  assert.equal(getSavedGeminiApiKey(st), 'AIzaTrimmed');
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
  ]);
  saveGeminiModel('gemini-2.5-flash-lite', st);
  assert.deepEqual(getOrderedGeminiModels(getSavedGeminiModel(st)), [
    'gemini-2.5-flash-lite',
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
  assert.equal(restBody25.generationConfig.maxOutputTokens, 512);
  assert.equal(restBody25.generationConfig.temperature, 0.65);
  assert.deepEqual(restBody25.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  assert.equal('responseMimeType' in restBody25.generationConfig, false);
  assert.equal('responseSchema' in restBody25.generationConfig, false);
  const restBodyLite = buildGeminiRestRequestBody(parsedForBody, 4, 'gemini-2.5-flash-lite');
  assert.deepEqual(restBodyLite.generationConfig.thinkingConfig, { thinkingBudget: 0 });
});

test('requestDynamicVideoCallReply surfaces clear errors on timeout, 503/429 spikes, empty replies, or offline (zero silent canned fallbacks)', async () => {
  assert.equal(GEMINI_BUSY_RETRY_DELAY_MS, 1000);
  assert.deepEqual([...GEMINI_CANDIDATE_MODELS], [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
  ]);
  assert.equal(isGeminiRetryableOrBusyError(503, 'High demand'), true);
  assert.equal(isGeminiRetryableOrBusyError(429, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(isGeminiRetryableOrBusyError(400, 'API key not valid'), false);

  const scenario = UNIT_VIDEO_CALLS.u15;
  assert.ok(scenario);

  // Case 1: Timeout throws a clear timeout error instead of returning a canned fallback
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

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'ما اسمك',
          scenario,
          turnIndex: 0,
          history: [{ speaker: 'character', text: scenario.turns[0].characterAr }],
          learnerName: 'Sajjad',
        },
        { apiKey: 'AIzaSySlowNetKey', fetchImpl: hangingFetch, timeoutMs: 250 }
      ),
    /timed out/i
  );
  assert.equal(slowFetchInvoked, true);

  // Case 2: All models return HTTP 503 -> tries full active model chain, then throws real HTTP 503 error (no fake greeting)
  const attemptedModels: string[] = [];
  const all503Fetch = (async (input: RequestInfo | URL) => {
    const match = String(input).match(/models\/([^:]+):generateContent/);
    if (match) attemptedModels.push(match[1]);
    return new Response(
      JSON.stringify({ error: { code: 503, message: 'Service unavailable', status: 'UNAVAILABLE' } }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'ما اسمك',
          scenario,
          turnIndex: 1,
          history: [{ speaker: 'character', text: 'كَيْفَ حَالُكَ الْيَوْمَ؟' }],
        },
        { apiKey: 'AIzaSyBusy503Key', fetchImpl: all503Fetch, timeoutMs: 3000, retryDelayMs: 10 }
      ),
    /HTTP 503: Service unavailable/
  );
  assert.deepEqual(attemptedModels, [
    'gemini-2.5-flash',
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-flash-latest',
  ]);

  // Case 3: Empty / blocked Gemini response throws clear diagnostic error (never returns canned text)
  const emptyFetch = (async () =>
    new Response(
      JSON.stringify({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [] } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'ما اسمك',
          scenario,
          turnIndex: 0,
          history: [],
        },
        { apiKey: 'AIzaSyEmptyKey', fetchImpl: emptyFetch, timeoutMs: 3000 }
      ),
    /MAX_TOKENS/
  );

  // Case 4: Offline mode immediately throws clear Malayalam/English offline error
  await assert.rejects(
    () =>
      requestDynamicVideoCallReply(
        {
          userSpokenText: 'مَرْحَبًا يَا طَارِقُ',
          scenario,
          turnIndex: 0,
          history: [],
        },
        { apiKey: 'AIzaSyOfflineKey', online: false, fetchImpl: all503Fetch }
      ),
    (err: unknown) => err instanceof Error && err.message === OFFLINE_ERROR_ML
  );
});
