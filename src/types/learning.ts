export type VowelMode = 'base' | 'fatha' | 'kasra' | 'damma' | 'tanween';

export interface ArabicLetter {
  base: string;
  name: string;
  fatha: string;
  fathaTr: string;
  kasra: string;
  kasraTr: string;
  damma: string;
  dammaTr: string;
  tanween: string;
  tanweenTr: string;
}

export interface PairItem {
  ar: string;
  ml: string;
  tr?: string;
}

export interface McqQuestion {
  type: 'mcq';
  prompt: string;
  arabic?: string;
  translit?: string;
  options: string[];
  isArabicOption?: boolean;
  optionTranslits?: Record<string, string>;
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface ListenQuestion {
  type: 'listen';
  prompt: string;
  arabic: string;
  translit?: string;
  options: string[];
  isArabicOption?: boolean;
  optionTranslits?: Record<string, string>;
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface WordBankQuestion {
  type: 'wordbank';
  prompt: string;
  arabic?: string;
  translit?: string;
  words: string[];
  isArabicWords?: boolean;
  wordTranslits?: Record<string, string>;
  answer: string[];
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface PairsQuestion {
  type: 'pairs';
  prompt: string;
  pairs: PairItem[];
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface AudioPairsQuestion {
  type: 'audio_pairs';
  prompt: string;
  pairs: PairItem[];
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface FillBlankQuestion {
  type: 'fill_blank';
  prompt: string;
  sentence: string;
  hintMl: string;
  avatar?: '🦉' | '👳‍♂️';
  options: string[];
  optionTranslits?: Record<string, string>;
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RadioPodcastMeta {
  /** Spoken Arabic clip played by the audio engine (vocalized with Harakat) */
  arabic: string;
  /** Malayalam phonetic transliteration (shown only inside Post-Check Transcript Reveal) */
  translit: string;
  /** Vocalized Arabic written transcript (revealed only after Check) */
  transcriptAr: string;
  /** Malayalam translation of the clip (revealed only after Check) */
  transcriptMl: string;
  /** Caller / guest avatar in the studio speech bubble */
  callerAvatar?: '🧕' | '🧔';
  /** Caller / guest Malayalam name */
  callerNameMl?: string;
  /** Arabic show header label */
  episodeTitleAr?: string;
}

export interface RadioTfQuestion extends RadioPodcastMeta {
  type: 'radio_tf';
  prompt: string;
  /** Malayalam statement evaluated as True (✔️ ശരി) or False (✖️ തെറ്റ്) */
  statementMl: string;
  answer: boolean;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RadioSelect3Question extends RadioPodcastMeta {
  type: 'radio_select3';
  prompt: string;
  /** 5 shuffled vocalized Arabic word chips (3 spoken in audio + 2 distractors) */
  words: string[];
  /** Exact 3 vocalized Arabic words spoken in the audio clip */
  answers: string[];
  wordTranslits?: Record<string, string>;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RadioMcqQuestion extends RadioPodcastMeta {
  type: 'radio_mcq';
  prompt: string;
  /** 3 vertically stacked Malayalam choice buttons (Fisher-Yates shuffled) */
  options: string[];
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface DictationQuestion {
  type: 'dictation';
  prompt: string;
  /** Vocalized Arabic word or short phrase spoken by the audio engine (hidden until Check) */
  arabic: string;
  /** Malayalam phonetic transliteration (revealed only after Check, hidden in Legendary) */
  translit?: string;
  /** Malayalam meaning revealed below the vocalized Arabic after Check */
  meaningMl: string;
  /** Friendly Arabic character avatar alongside the audio capsule */
  avatar?: '🧕' | '👳‍♂️';
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface SpeakQuestion {
  type: 'speak';
  prompt: string;
  /** Vocalized Arabic phrase or sentence to read aloud */
  arabic: string;
  /** Malayalam phonetic transliteration (hidden in Legendary zero-hint mode) */
  translit?: string;
  /** Malayalam meaning displayed inside the speech bubble */
  meaningMl: string;
  /** Friendly Arabic character avatar beside the speech bubble */
  avatar?: '🧕' | '👳‍♂️';
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RoleplayChoiceOption {
  ar: string;
  tr: string;
  ml: string;
}

export interface RoleplayChoiceQuestion {
  type: 'roleplay_choice';
  prompt: string;
  /** Tariq's spoken vocalized Arabic line (hidden until after answering) */
  tariqAr: string;
  /** Malayalam transliteration of Tariq's line (revealed after answering) */
  tariqTr: string;
  /** Malayalam meaning of Tariq's line (revealed after answering) */
  tariqMl: string;
  /** 2-3 full-sentence vocalized Arabic response cards */
  options: RoleplayChoiceOption[];
  /** Exact vocalized Arabic text of the contextually correct reply */
  answer: string;
  /** Short Malayalam contextual feedback note shown after answering */
  explanationMl?: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface DrumClozeQuestion {
  type: 'drum_cloze';
  prompt: string;
  /** Friendly Arabic character avatar */
  avatar?: '🧕' | '👳‍♂️' | '🦉';
  /** Short Malayalam/Arabic grammar tip inside character speech bubble */
  grammarTipMl: string;
  /** Vocalized Arabic sentence with an underlined blank (______) */
  sentence: string;
  /** Malayalam meaning of the completed sentence */
  meaningMl: string;
  /** 3-4 closely related Arabic grammar/conjugation options for the drum picker */
  options: string[];
  optionTranslits?: Record<string, string>;
  /** Exact correct vocalized Arabic option */
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface ReadRespondWordHint {
  /** Vocalized Arabic word matching a token inside paragraphAr */
  ar: string;
  /** Malayalam meaning shown when tapping the dotted-underlined Arabic word */
  ml: string;
  /** Optional Malayalam transliteration */
  tr?: string;
}

export interface ReadRespondQuestion {
  type: 'read_respond';
  prompt: string;
  /** Character avatar speaking/narrating the paragraph */
  avatar: '👳‍♂️' | '🧕' | '👨‍🏫' | '👩‍🏫' | '🧔' | '🦉';
  /** Speaker name shown beside the avatar (e.g. 'താരിഖ് · طَارِق') */
  speakerNameMl: string;
  /** 2–3 line vocalized Arabic paragraph with full Harakat */
  paragraphAr: string;
  /** Full Malayalam translation revealed after checking the answer */
  paragraphMl: string;
  /** Word-by-word Malayalam tap hints for dotted-underlined words */
  wordHints: ReadRespondWordHint[];
  /** Comprehension prompt in Malayalam */
  questionMl: string;
  /** Comprehension prompt in vocalized Arabic */
  questionAr?: string;
  /** Optional grammar/reading hint shown above passage */
  hintMl?: string;
  /** Optional Malayalam grammar explanation shown after answering */
  explanationMl?: string;
  /** 3-4 clear Malayalam/Arabic summary options testing overall comprehension */
  options: string[];
  /** Exact correct summary option */
  answer: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface ContextClozeBlank {
  answer: string;
  labelMl: string;
}

export interface ContextClozeQuestion {
  type: 'context_cloze';
  prompt: string;
  hintMl: string;
  /** Vocalized Arabic paragraph containing [1] and [2] placeholders */
  templateAr: string;
  blanks: [ContextClozeBlank, ContextClozeBlank];
  /** Combined bank of vocalized Arabic chips (correct answers + distractors) */
  options: string[];
  translationMl: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface IrabFixQuestion {
  type: 'irab_fix';
  prompt: string;
  hintMl: string;
  /** Vocalized Arabic tokens forming a sentence, one of which has an I'rab error */
  tokens: string[];
  /** 0-based index of the erroneous token inside tokens */
  errorIndex: number;
  /** 4 vocalized Arabic correction candidates */
  choices: string[];
  /** Exact corrected vocalized Arabic token */
  answer: string;
  translationMl: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface SentenceTransformQuestion {
  type: 'sentence_transform';
  prompt: string;
  ruleMl: string;
  sourceAr: string;
  sourceTr: string;
  sourceMl: string;
  taskMl: string;
  options: string[];
  answer: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface SyntaxSlotRow {
  triggerAr: string;
  triggerMl: string;
  expectedTag: string;
}

export interface SyntaxSlotQuestion {
  type: 'syntax_slot';
  prompt: string;
  ruleMl: string;
  rows: SyntaxSlotRow[];
  tagPool: string[];
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RootForgeQuestion {
  type: 'root_forge';
  prompt: string;
  clueMl: string;
  hintMl: string;
  roots: string[];
  patterns: string[];
  correctRoot: string;
  correctPattern: string;
  resultAr: string;
  resultTr: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface SentenceBridgeSlot {
  roleAr: string;
  roleMl: string;
  expectedWord: string;
}

export interface SentenceBridgeQuestion {
  type: 'sentence_bridge';
  prompt: string;
  meaningMl: string;
  slots: SentenceBridgeSlot[];
  distractorWords?: string[];
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface HarakatSpotterQuestion {
  type: 'harakat_spotter';
  prompt: string;
  meaningMl: string;
  hintMl: string;
  tokens: string[];
  targetIndex: number;
  targetBaseAr: string;
  choices: string[];
  answer: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface DialogueReplyQuestion {
  type: 'dialogue_reply';
  prompt: string;
  sceneMl: string;
  speakerAvatar: '👳‍♂️' | '🧕' | '👨‍🏫' | '👩‍🏫' | '🧔' | '🦉';
  speakerNameMl: string;
  incomingAr: string;
  incomingTr: string;
  incomingMl: string;
  options: string[];
  answer: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface NuanceArenaQuestion {
  type: 'nuance_arena';
  prompt: string;
  toneMl: string;
  contextMl: string;
  sentenceAr: string;
  options: string[];
  answer: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface LogicLinkerQuestion {
  type: 'logic_linker';
  prompt: string;
  relationMl: string;
  clauseAAr: string;
  clauseBAr: string;
  connectors: string[];
  correctConnector: string;
  endingChoices: string[];
  correctEnding: string;
  translationMl: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface ErrorRadarQuestion {
  type: 'error_radar';
  prompt: string;
  hintMl: string;
  segments: [string, string, string, string];
  errorIndex: number;
  corrections: string[];
  answer: string;
  translationMl: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface RapidInferenceQuestion {
  type: 'rapid_inference';
  prompt: string;
  sourceTagMl: string;
  snippetAr: string;
  snippetMl: string;
  questionMl: string;
  questionAr?: string;
  options: string[];
  answer: string;
  explanationMl: string;
  isReview?: boolean;
  isSpacedRepetition?: boolean;
}

export interface AdvancedGrammarExample {
  ar: string;
  tr: string;
  ml: string;
  highlightAr: string;
  roleMl: string;
}

export interface AdvancedGrammarCard {
  id: string;
  unitNumber: number;
  badgeMl: string;
  titleAr: string;
  titleMl: string;
  summaryMl: string;
  formulaAr: string;
  formulaMl: string;
  trapWarningMl: string;
  examples: AdvancedGrammarExample[];
}

export interface AdvancedVocabEntry {
  id: string;
  unitNumber: number;
  unitTitleMl: string;
  unitTitleAr: string;
  categoryMl: string;
  ar: string;
  tr: string;
  ml: string;
  exampleAr: string;
  exampleMl: string;
  grammarTagMl: string;
}

export type LessonQuestion =
  | McqQuestion
  | ListenQuestion
  | WordBankQuestion
  | PairsQuestion
  | AudioPairsQuestion
  | FillBlankQuestion
  | RadioTfQuestion
  | RadioSelect3Question
  | RadioMcqQuestion
  | DictationQuestion
  | SpeakQuestion
  | RoleplayChoiceQuestion
  | DrumClozeQuestion
  | ReadRespondQuestion
  | ContextClozeQuestion
  | IrabFixQuestion
  | SentenceTransformQuestion
  | SyntaxSlotQuestion
  | RootForgeQuestion
  | SentenceBridgeQuestion
  | HarakatSpotterQuestion
  | DialogueReplyQuestion
  | NuanceArenaQuestion
  | LogicLinkerQuestion
  | ErrorRadarQuestion
  | RapidInferenceQuestion;

export type NodeKind =
  | 'lesson'
  | 'practice'
  | 'wordbank'
  | 'chest'
  | 'story'
  | 'dialogue'
  | 'listening'
  | 'video_call'
  | 'roleplay_cloze'
  | 'hard'
  | 'trophy';

export interface VideoCallReplySuggestion {
  ar: string;
  tr: string;
  ml: string;
  /** Context-matched vocalized Arabic reaction from Tariq when this option is tapped offline */
  reactionAr?: string;
  /** Malayalam translation of Tariq's context-matched reaction */
  reactionMl?: string;
}

export interface VideoCallTurn {
  /** Contextual vocalized Arabic prompt spoken by Tariq or Layla */
  characterAr: string;
  /** Malayalam transliteration shown when subtitles are toggled on */
  characterTr: string;
  /** Malayalam meaning shown when subtitles are toggled on */
  characterMl: string;
  /** Warm vocalized Arabic reaction after the user responds */
  reactionAr: string;
  /** Suggested Arabic replies (from short to full sentence) for optional guidance / WebView fallback */
  suggestedReplies: VideoCallReplySuggestion[];
}

export interface VideoCallScenario {
  id: string;
  unitNumber: number;
  characterKey: 'tariq' | 'layla';
  characterNameEn: string;
  characterNameMl: string;
  characterNameAr: string;
  characterAvatar: '👳‍♂️' | '🧕';
  sceneTitleMl: string;
  sceneSettingMl: string;
  backdropImage: string;
  turns: VideoCallTurn[];
  /** Optional offline scenario identifier tracked in localStorage ('completed_video_calls') */
  offlineScenarioId?: string;
  /** Optional vocalized Arabic farewell spoken after Turn 5 in offline mode */
  closingAr?: string;
  /** Optional Malayalam transliteration of Turn 5 farewell */
  closingTr?: string;
  /** Optional Malayalam translation of Turn 5 farewell */
  closingMl?: string;
}

export interface StoryCharacter {
  nameAr: string;
  nameMl: string;
  avatar: string;
}

export interface StoryDialogueLine {
  kind: 'line';
  speaker: 0 | 1;
  ar: string;
  tr: string;
  ml: string;
}

export interface StoryCheckStep {
  kind: 'check';
  checkType: 'mcq' | 'fill_blank';
  prompt: string;
  sentence?: string;
  hintMl?: string;
  options: string[];
  isArabicOption?: boolean;
  optionTranslits?: Record<string, string>;
  answer: string;
}

export type StoryStep = StoryDialogueLine | StoryCheckStep;

export interface StoryWritingChallenge {
  questionAr: string;
  questionMl: string;
  starterAr: string;
  minWords: number;
  maxWords: number;
  keywords: string[];
  modelAnswerAr: string;
  modelAnswerTr: string;
  modelAnswerMl: string;
}

export interface UnitStory {
  id: string;
  titleMl: string;
  titleAr: string;
  titleTr: string;
  emoji: string;
  settingMl: string;
  characters: [StoryCharacter, StoryCharacter];
  steps: StoryStep[];
  writingChallenge?: StoryWritingChallenge;
}

export interface GuidebookEntry {
  ar: string;
  tr: string;
  ml: string;
}

export interface UnitMascot {
  kind: 'owl' | 'lantern' | 'crescent' | 'book' | 'compass' | 'tea';
  greetingAr: string;
  greetingTr: string;
  greetingMl: string;
}

export interface Lesson {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  nodeType?: NodeKind;
  xpReward?: number;
  heartReward?: number;
  questions: LessonQuestion[];
  story?: UnitStory;
  videoCall?: VideoCallScenario;
}

export interface UnitTheme {
  bg: string;
  border: string;
  ring: string;
  text: string;
  softBg: string;
  softBorder: string;
}

export interface Unit {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  theme: UnitTheme;
  guidebookTip?: string;
  guidebook?: GuidebookEntry[];
  mascot?: UnitMascot;
  lessons: Lesson[];
}

export type AppTab = 'path' | 'alphabet' | 'grammar' | 'leaderboard' | 'profile';

export interface UserState {
  id: string;
  uid?: string | null;
  deviceId?: string;
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  hearts: number;
  completedLessons: string[];
  legendaryLessons?: string[];
  lastActiveDate: string;
  soundEnabled: boolean;
  onboarded: boolean;
  activeTab?: AppTab;
  currentUnitId?: string;
}

export type SessionMode = 'lesson' | 'placement' | 'jump';
export type SessionVariant = 'standard' | 'review' | 'legendary' | 'story' | 'video_call';

export interface SessionConfig {
  mode: SessionMode;
  variant?: SessionVariant;
  lessonId: string | null;
  lessonTitle?: string;
  targetUnitIndex: number | null;
  bannerText: string | null;
  questions: LessonQuestion[];
  initialHearts: number;
  xpReward?: number;
  hideTranslit?: boolean;
}

export interface SessionResult {
  mode: SessionMode;
  variant?: SessionVariant;
  lessonId: string | null;
  targetUnitIndex: number | null;
  score: number;
  totalQuestions: number;
  earnedXp: number;
  unlockedUpToUnitIndex: number | null;
  markLegendary?: boolean;
  title: string;
  subtitle: string;
  emoji: string;
}

export interface LeaderboardEntry {
  id: string;
  uid?: string;
  deviceId?: string;
  name: string;
  avatar: string;
  xp: number;
  streak: number;
  lessonsCount: number;
  lastActive?: string;
  isCurrentUser?: boolean;
}
