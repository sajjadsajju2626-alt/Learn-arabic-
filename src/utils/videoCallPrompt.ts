export const GEMINI_VIDEO_CALL_MODEL = 'gemini-2.5-flash';
export const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';
export const GEMINI_CANDIDATE_MODELS = [
  GEMINI_VIDEO_CALL_MODEL,
  GEMINI_FALLBACK_MODEL,
  'gemini-flash-latest',
] as const;
export const GEMINI_API_KEY_STORAGE_KEY = 'gemini_api_key';
export const GEMINI_MODEL_STORAGE_KEY = 'gemini_api_model';
export const GEMINI_REST_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
export const GEMINI_REQUEST_TIMEOUT_MS = 20000;
export const GEMINI_VIDEO_CALL_TIMEOUT_MS = 15000;
export const GEMINI_BUSY_RETRY_DELAY_MS = 1000;
export const GEMINI_MAX_OUTPUT_TOKENS = 512;
export const GEMINI_TEMPERATURE = 0.65;
export const VIDEO_CALL_MINIMAL_SYSTEM_PROMPT = [
  'You are Tariq (طَارِق), a warm, friendly Arab conversation tutor on a video call with a Malayalam-speaking Arabic learner.',
  'Always read the learner’s latest Arabic message and recent conversation history carefully, and answer DIRECTLY, accurately, and specifically to what they just said or asked (for example, if they ask "ما اسمك" / what your name is, answer directly that your name is طَارِقٌ and ask a natural follow-up question; if they say they do not like traveling, respond about traveling/preferences—never give a generic canned compliment or jump to an unrelated topic).',
  'Keep your Arabic reply concise (1–2 short, natural, learner-friendly sentences) with clear, complete Harakat (diacritics) on every word, and end with one short follow-up question directly connected to their message.',
  'Never parrot the user’s exact words in quotes («»).',
  'Output EXACTLY two lines in this format:',
  'AR: <your vocalized Arabic reply with full Harakat>',
  'ML: <a brief, encouraging Malayalam translation of your reply; if the learner made a small Arabic grammar or word-choice mistake, add a very short gentle Malayalam tip/correction>',
].join(' ');
export const VIDEO_CALL_BUSY_FRIENDLY_ERROR_ML =
  'താരിഖ് ഇപ്പോൾ അല്പം തിരക്കിലാണ് — ഒരു നിമിഷം കഴിഞ്ഞ് വീണ്ടും സംസാരിക്കൂ (Server busy right now, please try speaking again).';

export interface IncomingTurnHistory {
  speaker: 'character' | 'user';
  text: string;
}

export interface VideoCallReplyRequestBody {
  userSpokenText: string;
  characterKey: 'tariq' | 'layla';
  characterNameEn: string;
  characterNameMl: string;
  characterNameAr: string;
  sceneTitleMl: string;
  sceneSettingMl: string;
  learnerName?: string;
  unitNumber: number;
  turnIndex: number;
  totalTurns: number;
  history: IncomingTurnHistory[];
}

export interface DynamicHintItem {
  ar: string;
  tr: string;
  ml: string;
}

export interface DynamicVideoCallReplyPayload {
  replyArabic: string;
  replyTransliteration: string;
  replyMalayalam: string;
  nextHints: DynamicHintItem[];
  xpEarned: number;
  isFinalTurn: boolean;
}

export interface GeminiContentTurn {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

const GENERIC_LEARNER_NAMES = new Set([
  'പഠിതാവ്',
  'learner',
  'student',
  'user',
  'guest',
  'friend',
  'arabic learner',
]);

export function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

export function resolveServerGeminiApiKey(
  env: Record<string, string | undefined>
): string | null {
  const candidates = [env.GEMINI_API_KEY, env.API_KEY];
  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (!trimmed) continue;
    if (trimmed === 'MY_GEMINI_API_KEY' || trimmed === 'YOUR_GEMINI_API_KEY') continue;
    return trimmed;
  }
  return null;
}

export function isGenericLearnerName(name?: string): boolean {
  const cleaned = clampString(name, 60).toLowerCase();
  if (!cleaned) return true;
  return GENERIC_LEARNER_NAMES.has(cleaned);
}

export function countArabicWordsServer(text: string): number {
  const stripped = text
    .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[.,!؟،؛:"'()[\]«»\-–—…]/g, ' ')
    .trim();
  if (!stripped) return 0;
  return stripped.split(/\s+/).filter((w) => /[\u0621-\u064A]/.test(w)).length;
}

export function sanitizeReplyArabic(text: string): string {
  return text
    .replace(/[«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseValidatedVideoCallBody(raw: unknown): VideoCallReplyRequestBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const userSpokenText = clampString(obj.userSpokenText, 450);
  if (!userSpokenText) return null;

  const characterKey = obj.characterKey === 'layla' ? 'layla' : 'tariq';
  const unitNumber = Math.min(35, Math.max(15, Math.floor(Number(obj.unitNumber) || 15)));
  const totalTurns = Math.min(8, Math.max(1, Math.floor(Number(obj.totalTurns) || 5)));
  const turnIndex = Math.min(totalTurns - 1, Math.max(0, Math.floor(Number(obj.turnIndex) || 0)));

  const rawHistory = Array.isArray(obj.conversationHistory)
    ? obj.conversationHistory
    : Array.isArray(obj.history)
      ? obj.history
      : [];

  const history: IncomingTurnHistory[] = [];
  for (const item of rawHistory.slice(-30)) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const speaker = entry.speaker === 'user' ? 'user' : 'character';
    const text = clampString(entry.text, 320);
    if (text) history.push({ speaker, text });
  }

  const learnerName = clampString(obj.learnerName, 60);

  return {
    userSpokenText,
    characterKey,
    characterNameEn: clampString(obj.characterNameEn, 40) || (characterKey === 'layla' ? 'Layla' : 'Tariq'),
    characterNameMl: clampString(obj.characterNameMl, 40) || (characterKey === 'layla' ? 'ലൈല' : 'താരിഖ്'),
    characterNameAr: clampString(obj.characterNameAr, 40) || (characterKey === 'layla' ? 'لَيْلَى' : 'طَارِق'),
    sceneTitleMl: clampString(obj.sceneTitleMl, 120) || 'വീഡിയോ കോൾ: താരിഖുമായി സംസാരിക്കാം',
    sceneSettingMl:
      clampString(obj.sceneSettingMl, 160) ||
      'അറബി കഫേയിൽ നിന്ന് താരിഖ് നിങ്ങളെ വിളിക്കുന്നു · ഏത് വിഷയത്തെക്കുറിച്ചും സംസാരിക്കാം',
    ...(learnerName ? { learnerName } : {}),
    unitNumber,
    turnIndex,
    totalTurns,
    history,
  };
}

export function extractPreviouslyAskedQuestions(history: readonly IncomingTurnHistory[]): string[] {
  const seen = new Set<string>();
  const questions: string[] = [];

  for (const entry of history) {
    if (entry.speaker !== 'character') continue;
    const segments = entry.text.match(/[^.!؟?]+[؟?]/g) || [];
    for (const seg of segments) {
      const cleaned = seg.trim();
      if (cleaned.length < 4) continue;
      const key = cleaned.replace(/[\u064B-\u065F\u0670\s]+/g, '');
      if (!seen.has(key)) {
        seen.add(key);
        questions.push(cleaned);
      }
    }
  }

  return questions;
}

export function buildTariqSystemInstruction(
  body: VideoCallReplyRequestBody,
  _expectedTurnXp?: number
): string {
  const isFinalTurn = body.turnIndex + 1 >= body.totalTurns;
  const previousQuestions = extractPreviouslyAskedQuestions(body.history);
  const hasRealLearnerName = !isGenericLearnerName(body.learnerName);

  const lines: string[] = [
    body.characterKey === 'layla'
      ? VIDEO_CALL_MINIMAL_SYSTEM_PROMPT.replace('Tariq (طَارِق)', 'Layla (لَيْلَى)').replace('طَارِقٌ', 'لَيْلَى')
      : VIDEO_CALL_MINIMAL_SYSTEM_PROMPT,
  ];

  if (hasRealLearnerName) {
    lines.push(`The learner's name is ${body.learnerName}.`);
  }
  if (isFinalTurn) {
    lines.push(
      'Final turn: acknowledge their last message warmly, praise their Arabic practice, and say goodbye without asking another question.'
    );
  } else if (previousQuestions.length > 0) {
    lines.push(`Do not repeat these previously asked questions: ${previousQuestions.slice(-3).join(' | ')}`);
  }

  return lines.join(' ');
}

export function buildGeminiConversationContents(
  body: VideoCallReplyRequestBody
): GeminiContentTurn[] {
  const turns: GeminiContentTurn[] = [];

  for (const entry of body.history.slice(-12)) {
    const role: 'user' | 'model' = entry.speaker === 'user' ? 'user' : 'model';
    const text = entry.text.trim();
    if (!text) continue;

    // Gemini multi-turn contents must begin with a 'user' turn
    if (turns.length === 0 && role === 'model') {
      turns.push({
        role: 'user',
        parts: [{ text: 'ابدأ المكالمة ورحب بي.' }],
      });
    }

    const last = turns[turns.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text });
    } else {
      turns.push({ role, parts: [{ text }] });
    }
  }

  const latestUserText = body.userSpokenText.trim();
  const lastTurn = turns[turns.length - 1];
  const alreadyHasLatest =
    lastTurn?.role === 'user' &&
    lastTurn.parts[lastTurn.parts.length - 1]?.text.trim() === latestUserText;

  if (!alreadyHasLatest) {
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts.push({ text: latestUserText });
    } else {
      turns.push({ role: 'user', parts: [{ text: latestUserText }] });
    }
  }

  return turns;
}

export function getQuickLocalArabicHints(
  replyArabic: string,
  isFinalTurn: boolean
): DynamicHintItem[] {
  if (isFinalTurn) return [];
  const norm = replyArabic.replace(/[\u064B-\u065F\u0670]/g, '');

  if (/اسمك|اسمي/.test(norm)) {
    return [
      { ar: 'اِسْمِي أَحْمَدُ، تَشَرَّفْنَا!', tr: 'ഇസ്മീ അഹ്മദ്, തശർറഫ്നാ!', ml: 'എന്റെ പേര് അഹ്മദ്, പരിചയപ്പെട്ടതിൽ സന്തോഷം!' },
      { ar: 'أَنَا مِنْ كِيرَالَا فِي الْهِنْدِ.', tr: 'അന മിൻ കേരള ഫിൽ ഹിന്ദ്.', ml: 'ഞാൻ ഇന്ത്യയിലെ കേരളത്തിൽ നിന്നാണ്.' },
      { ar: 'أَنَا سَعِيدٌ بِالتَّحَدُّثِ مَعَكَ الْيَوْمَ.', tr: 'അന സഈദുൻ ബിത്തഹദ്ദുസി മഅകൽ യൗം.', ml: 'ഇന്ന് നിങ്ങളോട് സംസാരിക്കാൻ കഴിഞ്ഞതിൽ സന്തോഷം.' },
    ];
  }
  if (/بيت|فراغ|هواية|تفضل|بدلا|راحة|قراءة|كتاب/.test(norm)) {
    return [
      { ar: 'أُحِبُّ الرَّاحَةَ وَالْقِرَاءَةَ فِي الْبَيْتِ.', tr: 'ഉഹിബ്ബുർറാഹത വൽഖിറാഅത ഫിൽ ബൈത്.', ml: 'എനിക്ക് വീട്ടിൽ വിശ്രമിക്കാനും വായിക്കാനും ഇഷ്ടമാണ്.' },
      { ar: 'أُفَضِّلُ الْبَقَاءَ مَعَ عَائِلَتِي.', tr: 'ഉഫള്‌ളിലുൽ ബഖാഅ മഅ ആഇലതീ.', ml: 'കുടുംബത്തോടൊപ്പം സമയം ചെലവഴിക്കാനാണ് എനിക്കിഷ്ടം.' },
      { ar: 'أُحِبُّ مُشَاهَدَةَ الْأَفْلَامِ وَتَعَلُّمَ الْعَرَبِيَّةِ.', tr: 'ഉഹിബ്ബു മുശാഹദതൽ അഫ്‌ലാമി വ തഅല്ലുമൽ അറബിയ്യ.', ml: 'സിനിമ കാണാനും അറബി പഠിക്കാനും എനിക്ക് ഇഷ്ടമാണ്.' },
    ];
  }
  if (/تشرب|قهوة|شاي|طعام|أكل|تأكل/.test(norm)) {
    return [
      { ar: 'أُحِبُّ الْقَهْوَةَ الْعَرَبِيَّةَ.', tr: 'ഉഹിബ്ബുൽ ഖഹ്വതൽ അറബിയ്യ.', ml: 'എനിക്ക് അറബി കാപ്പി ഇഷ്ടമാണ്.' },
      { ar: 'أُرِيدُ شَايًا سَاخِنًا مِنْ فَضْلِكَ.', tr: 'ഉരീദു ശായൻ സാഖിനൻ മിൻ ഫദ്‌ലിക.', ml: 'എനിക്ക് ഒരു ചൂടുള്ള ചായ വേണം.' },
      { ar: 'أُحِبُّ الطَّعَامَ الْهِنْدِيَّ وَالْعَرَبِيَّ كَثِيرًا.', tr: 'ഉഹിബ്ബുത്ത്വആമൽ ഹിന്ദിയ്യ വൽ അറബിയ്യ കസീറൻ.', ml: 'എനിക്ക് ഇന്ത്യൻ, അറബി ഭക്ഷണം വളരെ ഇഷ്ടമാണ്.' },
    ];
  }
  if (/عمل|تعمل|تدرس|يومك|تفعل|فعلت/.test(norm)) {
    return [
      { ar: 'يَوْمِي جَمِيلٌ جِدًّا وَالْحَمْدُ لِلَّهِ.', tr: 'യൗമീ ജമീലുൻ ജിദ്ദൻ വൽഹംദുലില്ലാഹ്.', ml: 'എന്റെ ദിവസം വളരെ നല്ലതാണ്, അൽഹംദുലില്ലാഹ്.' },
      { ar: 'أَتَعَلَّمُ اللُّغَةَ الْعَرَبِيَّةَ كُلَّ يَوْمٍ.', tr: 'അതഅല്ലമുല്ലുഗതൽ അറബിയ്യ കുല്ല യൗമിൻ.', ml: 'ഞാൻ എല്ലാ ദിവസവും അറബി ഭാഷ പഠിക്കുന്നു.' },
      { ar: 'ذَهَبْتُ إِلَى الْعَمَلِ صَبَاحًا وَأَنَا مُرْتَاحٌ الْآنَ.', tr: 'ദഹബ്തു ഇലൽ അമലി സ്വബാഹൻ വ അന മുർതാഹുൽ ആൻ.', ml: 'രാവിലെ ജോലിക്ക് പോയി, ഇപ്പോൾ വിശ്രമിക്കുന്നു.' },
    ];
  }
  if (/سفر|تسافر|بلد|مدينة|مكان|زرت/.test(norm)) {
    return [
      { ar: 'أُحِبُّ السَّفَرَ إِلَى دُبَيَّ.', tr: 'ഉഹിബ്ബുസ്സഫറ ഇലാ ദുബൈ.', ml: 'എനിക്ക് ദുബായിലേക്ക് യാത്ര ചെയ്യാൻ ഇഷ്ടമാണ്.' },
      { ar: 'لَا أُحِبُّ السَّفَرَ كَثِيرًا، أُفَضِّلُ الْبَيْتَ.', tr: 'ലാ ഉഹിബ്ബുസ്സഫറ കസീറൻ, ഉഫള്‌ളിലുൽ ബൈത്.', ml: 'എനിക്ക് യാത്ര അത്ര ഇഷ്ടമല്ല, വീട്ടിലിരിക്കാനാണ് ഇഷ്ടം.' },
      { ar: 'أَتَمَنَّى زِيَارَةَ مَكَّةَ وَالْمَدِينَةِ قَرِيبًا.', tr: 'അതമന്നാ സിയാറത മക്കത വൽ മദീനതി ഖരീബൻ.', ml: 'വേഗം മക്കയും മദീനയും സന്ദർശിക്കാൻ ആഗ്രഹിക്കുന്നു.' },
    ];
  }
  return [
    { ar: 'أَنَا بِخَيْرٍ وَالْحَمْدُ لِلَّهِ!', tr: 'അന ബിഖൈരിൻ വൽഹംദുലില്ലാഹ്!', ml: 'എനിക്ക് സുഖമാണ്, അൽഹംദുലില്ലാഹ്!' },
    { ar: 'أُحِبُّ تَعَلُّمَ اللُّغَةِ الْعَرَبِيَّةِ مَعَكَ.', tr: 'ഉഹിബ്ബു തഅല്ലുമല്ലുഗതിൽ അറബിയ്യ മഅക.', ml: 'നിങ്ങളോടൊപ്പം അറബി പഠിക്കാൻ എനിക്ക് ഇഷ്ടമാണ്.' },
    { ar: 'الْيَوْمُ رَائِعٌ وَأَنَا سَعِيدٌ جِدًّا بِهَذِهِ الْمُكَالَمَةِ.', tr: 'അൽയൗമു റാഇഉൻ വ അന സഈദുൻ ജിദ്ദൻ ബിഹാദിഹിൽ മുകാലമ.', ml: 'ഇന്ന് മനോഹരമായ ദിവസമാണ്, ഈ കോളിൽ എനിക്ക് വലിയ സന്തോഷമുണ്ട്.' },
  ];
}

export function generateSmartArabicFallbackReply(
  body: VideoCallReplyRequestBody,
  expectedTurnXp: number
): DynamicVideoCallReplyPayload {
  const isFinalTurn = body.turnIndex + 1 >= body.totalTurns;
  const norm = body.userSpokenText
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
  const asked = extractPreviouslyAskedQuestions(body.history)
    .join(' ')
    .replace(/[\u064B-\u065F\u0670]/g, '');

  const followUps: Array<{ q: string; ml: string; key: RegExp }> = [
    { q: 'مَاذَا فَعَلْتَ الْيَوْمَ؟', ml: 'ഇന്ന് നിങ്ങൾ എന്തൊക്കെയാണ് ചെയ്തത്?', key: /فعلت|يومك/ },
    { q: 'هَلْ تُحِبُّ الْقَهْوَةَ أَمِ الشَّايَ؟', ml: 'നിങ്ങൾക്ക് കാപ്പിയാണോ ചായയാണോ ഇഷ്ടം?', key: /قهوة|شاي/ },
    { q: 'مَاذَا تُحِبُّ أَنْ تَفْعَلَ فِي وَقْتِ فَرَاغِكَ؟', ml: 'ഒഴിവുസമയത്ത് എന്താണ് ചെയ്യാൻ ഇഷ്ടം?', key: /فراغ|هواية|تفضل/ },
    { q: 'كَيْفَ تَتَعَلَّمُ اللُّغَةَ الْعَرَبِيَّةَ كُلَّ يَوْمٍ؟', ml: 'എല്ലാ ദിവസവും നിങ്ങൾ എങ്ങനെയാണ് അറബി പഠിക്കുന്നത്?', key: /تتعلم|العربية/ },
    { q: 'مَا هُوَ طَعَامُكَ الْمُفَضَّلُ؟', ml: 'നിങ്ങളുടെ പ്രിയപ്പെട്ട ഭക്ഷണം ഏതാണ്?', key: /طعامك|المفضل/ },
  ];
  const freshFollowUp =
    followUps.find((item) => !item.key.test(asked)) ??
    followUps[body.turnIndex % followUps.length];

  const hasName = !isGenericLearnerName(body.learnerName);
  const cleanName = hasName ? String(body.learnerName).trim() : '';
  const hasNegation = /(?:^|\s)(?:لا|ما|لست|ليس|مش|مو)\s+(?:احب|اريد|افضل|اسافر|اشرب|اكل)|اكره|لا يعجبني/.test(norm);

  let replyArabic = '';
  let replyMalayalam = '';

  if (isFinalTurn) {
    replyArabic = cleanName
      ? `كَانَتْ مُكَالَمَةً رَائِعَةً جِدًّا يَا ${cleanName}، إِلَى اللِّقَاءِ قَرِيبًا!`
      : 'كَانَتْ مُكَالَمَةً رَائِعَةً جِدًّا يَا صَدِيقِي، إِلَى اللِّقَاءِ قَرِيبًا!';
    replyMalayalam = cleanName
      ? `വളരെ മനോഹരമായ സംഭാഷണമായിരുന്നു ${cleanName}, വീണ്ടും കാണാം!`
      : 'വളരെ മനോഹരമായ സംഭാഷണമായിരുന്നു സുഹൃത്തേ, വീണ്ടും കാണാം!';
  } else if (/تعرف اسمي|ما اسمي|هل تعرفني/.test(norm)) {
    if (cleanName) {
      replyArabic = `نَعَمْ بِالطَّبْعِ، اسْمُكَ ${cleanName}! ${freshFollowUp.q}`;
      replyMalayalam = `അതെ തീർച്ചയായും, നിങ്ങളുടെ പേര് ${cleanName} എന്നാണ്! ${freshFollowUp.ml}`;
    } else {
      replyArabic = 'لَا أَعْرِفُ اسْمَكَ بَعْدُ يَا صَدِيقِي، مَا اسْمُكَ؟';
      replyMalayalam = 'എനിക്ക് നിങ്ങളുടെ പേര് ഇതുവരെ അറിയില്ല സുഹൃത്തേ, നിങ്ങളുടെ പേരെന്താണ്?';
    }
  } else if (/اسمي /.test(norm)) {
    replyArabic = `تَشَرَّفْنَا بِمَعْرِفَتِكَ يَا صَدِيقِي! ${freshFollowUp.q}`;
    replyMalayalam = `നിങ്ങളെ പരിചയപ്പെട്ടതിൽ വളരെ സന്തോഷം സുഹൃത്തേ! ${freshFollowUp.ml}`;
  } else if (hasNegation && /سفر|اسافر|تسافر|رحله|طائره/.test(norm)) {
    replyArabic = 'أَفْهَمُكَ تَمَامًا يَا صَدِيقِي، الرَّاحَةُ فِي الْبَيْتِ جَمِيلَةٌ جِدًّا! مَاذَا تُحِبُّ أَنْ تَفْعَلَ فِي وَقْتِ فَرَاغِكَ فِي الْبَيْتِ؟';
    replyMalayalam = 'എനിക്ക് നന്നായി മനസ്സിലാകുന്നു സുഹൃത്തേ, വീട്ടിൽ വിശ്രമിക്കുന്നത് വളരെ നല്ലതാണ്! വീട്ടിൽ ഒഴിവുസമയത്ത് നിങ്ങൾ എന്താണ് ചെയ്യാൻ ഇഷ്ടപ്പെടുന്നത്?';
  } else if (hasNegation && /قهوه|شاي|طعام|اكل/.test(norm)) {
    replyArabic = 'لَا بَأْسَ أَبَدًا يَا صَدِيقِي، لِكُلِّ شَخْصٍ ذَوْقُهُ! مَاذَا تُفَضِّلُ أَنْ تَشْرَبَ أَوْ تَأْكُلَ بَدَلًا مِنْ ذَلِكَ؟';
    replyMalayalam = 'കുഴപ്പമില്ല സുഹൃത്തേ, ഓരോരുത്തർക്കും അവരവരുടെ ഇഷ്ടങ്ങളുണ്ട്! അതിനുപകരം നിങ്ങൾക്ക് എന്താണ് കുടിക്കാനോ കഴിക്കാനോ ഇഷ്ടം?';
  } else if (hasNegation) {
    replyArabic = 'أَفْهَمُ ذَلِكَ تَمَامًا يَا صَدِيقِي، لِكُلِّ شَخْصٍ ذَوْقُهُ الْخَاصُّ! مَاذَا تُفَضِّلُ بَدَلًا مِنْ ذَلِكَ؟';
    replyMalayalam = 'എനിക്ക് അത് നന്നായി മനസ്സിലാകുന്നു സുഹൃത്തേ, ഓരോരുത്തർക്കും അവരവരുടെ ഇഷ്ടങ്ങളുണ്ട്! അതിനുപകരം നിങ്ങൾക്ക് എന്താണ് കൂടുതൽ ഇഷ്ടം?';
  } else if (/سفر|اسافر|دبي|مكه|الهند|كيرالا|مدينه|رحله/.test(norm)) {
    replyArabic = 'السَّفَرُ تَجْرِبَةٌ رَائِعَةٌ جِدًّا! مَا أَجْمَلُ مَكَانٍ زُرْتَهُ أَوْ تَتَمَنَّى زِيَارَتَهُ؟';
    replyMalayalam = 'യാത്ര വളരെ മനോഹരമായ ഒരു അനുഭവമാണ്! നിങ്ങൾ സന്ദർശിച്ചതോ സന്ദർശിക്കാൻ ആഗ്രഹിക്കുന്നതോ ആയ ഏറ്റവും മനോഹരമായ സ്ഥലം ഏതാണ്?';
  } else if (/بيت|راحه|قراءه|كتاب|رياضه|فيلم|عائله/.test(norm)) {
    replyArabic = 'هَذَا رَائِعٌ جِدًّا، وَقْتٌ مُمْتِعٌ وَمُرِيحٌ! هَلْ تَفْعَلُ ذَلِكَ كُلَّ يَوْمٍ؟';
    replyMalayalam = 'വളരെ നല്ല കാര്യമാണ്, സന്തോഷകരവും സ്വസ്ഥവുമായ സമയം! നിങ്ങൾ ഇത് എല്ലാ ദിവസവും ചെയ്യാറുണ്ടോ?';
  } else if (/السلام|مرحبا|اهلا|صباح|مساء/.test(norm)) {
    replyArabic = `وَعَلَيْكُمُ السَّلَامُ وَأَهْلًا بِكَ يَا صَدِيقِي! ${freshFollowUp.q}`;
    replyMalayalam = `വഅലൈക്കുമുസ്സലാം, സ്വാഗതം സുഹൃത്തേ! ${freshFollowUp.ml}`;
  } else if (/كيف حالك|اخبارك/.test(norm)) {
    replyArabic = `أَنَا بِخَيْرٍ وَالْحَمْدُ لِلَّهِ يَا صَدِيقِي! ${freshFollowUp.q}`;
    replyMalayalam = `എനിക്ക് സുഖമാണ്, അൽഹംദുലില്ലാഹ് സുഹൃത്തേ! ${freshFollowUp.ml}`;
  } else if (/قهوه|شاي|طعام|اكل|مطعم|جائع|ماء/.test(norm)) {
    replyArabic = `شَهِيَّةً طَيِّبَةً، هَذَا خِيَارٌ لَذِيذٌ جِدًّا! ${freshFollowUp.q}`;
    replyMalayalam = `വളരെ സ്വാദിഷ്ടമായ തിരഞ്ഞെടുപ്പാണ്! ${freshFollowUp.ml}`;
  } else if (/عمل|شغل|ادرس|جامعه|مدرسه|عربي|لغه/.test(norm)) {
    replyArabic = `مُمْتَازٌ جِدًّا، أَنْتَ تَتَقَدَّمُ بِسُرْعَةٍ رَائِعَةٍ! ${freshFollowUp.q}`;
    replyMalayalam = `വളരെ മികച്ചത്, നിങ്ങൾ അതിവേഗം പുരോഗമിക്കുന്നുണ്ട്! ${freshFollowUp.ml}`;
  } else if (/شكرا|جزاك|ممتاز|جميل|رائع|بخير|الحمد/.test(norm)) {
    replyArabic = `الْعَفْوُ يَا صَدِيقِي، أَنَا سَعِيدٌ جِدًّا بِسَمَاعِ ذَلِكَ! ${freshFollowUp.q}`;
    replyMalayalam = `സ്വാഗതം സുഹൃത്തേ, ഇത് കേട്ടതിൽ എനിക്ക് വലിയ സന്തോഷമുണ്ട്! ${freshFollowUp.ml}`;
  } else {
    replyArabic = `جَمِيلٌ جِدًّا يَا صَدِيقِي، أُحِبُّ الْحَدِيثَ مَعَكَ! ${freshFollowUp.q}`;
    replyMalayalam = `വളരെ നല്ലത് സുഹൃത്തേ, നിങ്ങളോട് സംസാരിക്കാൻ എനിക്ക് വളരെ ഇഷ്ടമാണ്! ${freshFollowUp.ml}`;
  }

  return {
    replyArabic,
    replyTransliteration: '',
    replyMalayalam,
    nextHints: getQuickLocalArabicHints(replyArabic, isFinalTurn),
    xpEarned: expectedTurnXp,
    isFinalTurn,
  };
}

export function sanitizeGeminiVideoCallPayload(
  rawText: string,
  expectedTurnXp: number,
  isFinalTurn: boolean
): DynamicVideoCallReplyPayload | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const unwrapped = trimmed
    .replace(/^```(?:json|text|arabic)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // Support legacy JSON mock responses gracefully if returned
  if (unwrapped.startsWith('{') && unwrapped.endsWith('}')) {
    try {
      const parsed = JSON.parse(unwrapped) as Partial<DynamicVideoCallReplyPayload>;
      const jsonArabic = sanitizeReplyArabic(clampString(parsed.replyArabic, 440));
      if (jsonArabic && /[\u0621-\u064A]/.test(jsonArabic)) {
        const cleanHints: DynamicHintItem[] = Array.isArray(parsed.nextHints)
          ? parsed.nextHints
              .slice(0, 3)
              .map((h) => ({
                ar: sanitizeReplyArabic(clampString((h as DynamicHintItem)?.ar, 220)),
                tr: clampString((h as DynamicHintItem)?.tr, 240),
                ml: clampString((h as DynamicHintItem)?.ml, 240),
              }))
              .filter((h) => h.ar.length > 0 && h.ml.length > 0)
          : getQuickLocalArabicHints(jsonArabic, isFinalTurn);

        return {
          replyArabic: jsonArabic,
          replyTransliteration: clampString(parsed.replyTransliteration, 480) || '',
          replyMalayalam: clampString(parsed.replyMalayalam, 480) || '',
          nextHints: isFinalTurn ? [] : cleanHints,
          xpEarned: expectedTurnXp,
          isFinalTurn,
        };
      }
    } catch {
      // Fall through to structured 2-line / plain Arabic parsing
    }
  }

  // Primary lightweight 2-line format (`AR: ...` + `ML: ...`), plus script-aware fallback
  const normalizedLinesText = unwrapped.replace(
    /\s+(?=(?:\*{0,2})(?:ML|Malayalam|Note|Tip|മലയാളം|കുറിപ്പ്)(?:\*{0,2})\s*[:：])/gi,
    '\n'
  );
  const rawLines = normalizedLinesText
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\*{1,2}|\*{1,2}$/g, '').trim())
    .filter(Boolean);

  let arabicPart = '';
  const malayalamParts: string[] = [];

  for (const line of rawLines) {
    const arTagMatch = line.match(/^(?:\*{0,2})(?:AR|Arabic|العربية|Tariq|طَارِق|طارق|Layla|لَيْلَى|ليلى)(?:\*{0,2})\s*[:：\-–]\s*(.+)$/i);
    if (arTagMatch) {
      const candidate = arTagMatch[1].trim();
      if (/[\u0621-\u064A]/.test(candidate)) {
        arabicPart = arabicPart ? `${arabicPart} ${candidate}` : candidate;
        continue;
      }
    }

    const mlTagMatch = line.match(/^(?:\*{0,2})(?:ML|Malayalam|Note|Tip|Translation|മലയാളം|കുറിപ്പ്)(?:\*{0,2})\s*[:：\-–]\s*(.+)$/i);
    if (mlTagMatch) {
      const candidate = mlTagMatch[1].trim();
      if (candidate) malayalamParts.push(candidate);
      continue;
    }

    const hasArabic = /[\u0621-\u064A]/.test(line);
    const hasMalayalam = /[\u0D00-\u0D7F]/.test(line);

    if (hasArabic && !hasMalayalam) {
      arabicPart = arabicPart ? `${arabicPart} ${line}` : line;
    } else if (hasMalayalam) {
      malayalamParts.push(line);
    } else if (!arabicPart && hasArabic) {
      arabicPart = line;
    }
  }

  const cleanedArabic = sanitizeReplyArabic(
    clampString(
      (arabicPart || unwrapped)
        .replace(/^(?:AR|Arabic|Tariq|طَارِق|طارق|Layla|لَيْلَى|ليلى)\s*[:：\-–]\s*/i, '')
        .replace(/^["'“”]+|["'“”]+$/g, ''),
      440
    )
  );
  if (!cleanedArabic || !/[\u0621-\u064A]/.test(cleanedArabic)) {
    return null;
  }

  const cleanedMalayalam = clampString(
    malayalamParts
      .join(' ')
      .replace(/^["'“”]+|["'“”]+$/g, '')
      .replace(/\s+/g, ' '),
    480
  );

  return {
    replyArabic: cleanedArabic,
    replyTransliteration: '',
    replyMalayalam: cleanedMalayalam,
    nextHints: getQuickLocalArabicHints(cleanedArabic, isFinalTurn),
    xpEarned: expectedTurnXp,
    isFinalTurn,
  };
}

export function buildGeminiRestEndpoint(
  rawApiKey: string,
  model: string = GEMINI_VIDEO_CALL_MODEL
): string {
  const cleanKey = String(rawApiKey ?? '').trim();
  if (!cleanKey) {
    throw new Error('Gemini API key is empty.');
  }
  const cleanModel = String(model || GEMINI_VIDEO_CALL_MODEL).trim() || GEMINI_VIDEO_CALL_MODEL;
  return `${GEMINI_REST_BASE_URL}/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
}

export function buildGeminiTestPingBody() {
  return {
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Hi' }],
      },
    ],
  };
}

export function isGeminiModelNotFoundError(status?: number, message?: string): boolean {
  if (status === 404) return true;
  const text = String(message || '');
  return /not found|not supported for generateContent|models\/[^\s]+.*not found|invalid model|unknown model/i.test(
    text
  );
}

export function isGeminiRetryableOrBusyError(status?: number, message?: string): boolean {
  if (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 504
  ) {
    return true;
  }
  const text = String(message || '');
  return /\b(503|429)\b|high demand|overloaded|service unavailable|unavailable|resource_exhausted|rate limit|too many requests|temporarily busy|try again later/i.test(
    text
  );
}

export function buildGeminiRestRequestBody(
  body: VideoCallReplyRequestBody,
  expectedTurnXp: number,
  model: string = GEMINI_VIDEO_CALL_MODEL
) {
  const systemInstruction = buildTariqSystemInstruction(body, expectedTurnXp);
  const contents = buildGeminiConversationContents(body);
  const disableThinking =
    model === 'gemini-2.5-flash' || model === 'gemini-2.5-flash-lite';
  return {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      temperature: GEMINI_TEMPERATURE,
      ...(disableThinking ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  };
}

export function extractGeminiRestText(json: unknown): string {
  if (!json || typeof json !== 'object') return '';
  const candidates = (json as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';
  const first = candidates[0] as {
    content?: { parts?: Array<{ text?: unknown; thought?: unknown }> };
  };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return '';
  const nonThoughtParts = parts.filter((part) => part?.thought !== true);
  const activeParts = nonThoughtParts.length > 0 ? nonThoughtParts : parts;
  return activeParts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();
}

export function describeEmptyGeminiRestResponse(json: unknown): string {
  if (json && typeof json === 'object') {
    const promptFeedback = (json as { promptFeedback?: { blockReason?: unknown } }).promptFeedback;
    if (typeof promptFeedback?.blockReason === 'string' && promptFeedback.blockReason.trim()) {
      return `Gemini API did not return text (blockReason: ${promptFeedback.blockReason.trim()}). Please rephrase and try again.`;
    }
    const candidates = (json as { candidates?: Array<{ finishReason?: unknown }> }).candidates;
    const finishReason = Array.isArray(candidates) ? candidates[0]?.finishReason : undefined;
    if (typeof finishReason === 'string' && finishReason.trim() && finishReason !== 'STOP') {
      return `Gemini API returned an empty reply (finishReason: ${finishReason.trim()}). Please try speaking again.`;
    }
  }
  return 'Gemini API returned an empty or unreadable reply. Please try speaking again.';
}

export function extractGeminiRestError(
  json: unknown,
  status?: number,
  rawApiKey?: string
): string {
  let googleMessage = '';
  if (json && typeof json === 'object') {
    const errObj = (json as { error?: unknown }).error;
    if (typeof errObj === 'string' && errObj.trim()) {
      googleMessage = errObj.trim();
    } else if (errObj && typeof errObj === 'object') {
      const msg = (errObj as { message?: unknown }).message;
      if (typeof msg === 'string' && msg.trim()) {
        googleMessage = msg.trim();
      }
    }
  }

  let formatted = '';
  if (typeof status === 'number' && status > 0 && googleMessage) {
    formatted = `HTTP ${status}: ${googleMessage}`;
  } else if (googleMessage) {
    formatted = googleMessage;
  } else if (typeof status === 'number' && status > 0) {
    formatted = `HTTP ${status}: Gemini API error`;
  } else {
    formatted = 'Gemini API request failed.';
  }

  const cleanKey = String(rawApiKey ?? '').trim();
  if (
    cleanKey.startsWith('AQ.') &&
    (status === 400 || status === 401 || status === 403 || /api key/i.test(googleMessage))
  ) {
    formatted +=
      ' (Note: Keys starting with "AQ." are Vertex AI keys. Please use a standard "AIzaSy..." Google AI Studio API key.)';
  }

  return formatted;
}

