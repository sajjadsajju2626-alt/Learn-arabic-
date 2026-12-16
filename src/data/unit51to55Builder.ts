import type {
  AdvancedVocabEntry,
  ContextClozeQuestion,
  DialogueReplyQuestion,
  ErrorRadarQuestion,
  FillBlankQuestion,
  GuidebookEntry,
  HarakatSpotterQuestion,
  IrabFixQuestion,
  Lesson,
  LessonQuestion,
  ListenQuestion,
  LogicLinkerQuestion,
  McqQuestion,
  NodeKind,
  NuanceArenaQuestion,
  PairItem,
  PairsQuestion,
  RapidInferenceQuestion,
  ReadRespondQuestion,
  ReadRespondWordHint,
  RootForgeQuestion,
  SentenceBridgeQuestion,
  SentenceBridgeSlot,
  SentenceTransformQuestion,
  SyntaxSlotQuestion,
  SyntaxSlotRow,
  WordBankQuestion,
} from '../types/learning';

export interface VocabSeed {
  ar: string;
  tr: string;
  ml: string;
  exampleAr: string;
  exampleMl: string;
  grammarTagMl: string;
}

export function buildVocabEntries(
  unitNumber: number,
  unitTitleMl: string,
  unitTitleAr: string,
  categoryMl: string,
  seeds: readonly VocabSeed[]
): AdvancedVocabEntry[] {
  return seeds.map((seed, idx) => ({
    id: `u${unitNumber}_v${idx + 1}`,
    unitNumber,
    unitTitleMl,
    unitTitleAr,
    categoryMl,
    ar: seed.ar,
    tr: seed.tr,
    ml: seed.ml,
    exampleAr: seed.exampleAr,
    exampleMl: seed.exampleMl,
    grammarTagMl: seed.grammarTagMl,
  }));
}

export function toGuidebook(seeds: readonly VocabSeed[]): GuidebookEntry[] {
  return seeds.map((s) => ({
    ar: s.ar,
    tr: s.tr,
    ml: `${s.ml} · ${s.grammarTagMl}`,
  }));
}

export function makeLessonNode(
  id: string,
  title: string,
  subtitle: string,
  icon: string,
  nodeType: NodeKind,
  questions: LessonQuestion[]
): Lesson {
  const xpReward =
    nodeType === 'trophy'
      ? 35
      : nodeType === 'hard'
        ? 25
        : nodeType === 'listening' || nodeType === 'dialogue'
          ? 20
          : 15;
  return {
    id,
    title,
    subtitle,
    icon,
    nodeType,
    xpReward,
    questions,
  };
}

export function makeContextCloze(
  prompt: string,
  hintMl: string,
  templateAr: string,
  blanksTuple: [string, string, string, string],
  distractors: string[],
  translationMl: string,
  explanationMl: string
): ContextClozeQuestion {
  const [ans1, label1, ans2, label2] = blanksTuple;
  const optionSet = new Set<string>([ans1, ans2, ...distractors]);
  return {
    type: 'context_cloze',
    prompt,
    hintMl,
    templateAr,
    blanks: [
      { answer: ans1, labelMl: label1 },
      { answer: ans2, labelMl: label2 },
    ],
    options: Array.from(optionSet),
    translationMl,
    explanationMl,
  };
}

export function makeIrabFix(
  prompt: string,
  hintMl: string,
  tokens: string[],
  errorIndex: number,
  choices: string[],
  answer: string,
  translationMl: string,
  explanationMl: string
): IrabFixQuestion {
  return {
    type: 'irab_fix',
    prompt,
    hintMl,
    tokens,
    errorIndex,
    choices,
    answer,
    translationMl,
    explanationMl,
  };
}

export function makeTransform(
  prompt: string,
  ruleMl: string,
  sourceAr: string,
  sourceTr: string,
  sourceMl: string,
  taskMl: string,
  options: string[],
  answer: string,
  explanationMl: string
): SentenceTransformQuestion {
  return {
    type: 'sentence_transform',
    prompt,
    ruleMl,
    sourceAr,
    sourceTr,
    sourceMl,
    taskMl,
    options,
    answer,
    explanationMl,
  };
}

export function makeSyntaxSlot(
  prompt: string,
  ruleMl: string,
  rows: SyntaxSlotRow[],
  tagPool: string[],
  explanationMl: string
): SyntaxSlotQuestion {
  return {
    type: 'syntax_slot',
    prompt,
    ruleMl,
    rows,
    tagPool,
    explanationMl,
  };
}

export function makePassageComp(
  prompt: string,
  hintMl: string,
  avatar: ReadRespondQuestion['avatar'],
  speakerNameMl: string,
  paragraphAr: string,
  paragraphMl: string,
  wordHints: ReadRespondWordHint[],
  questionMl: string,
  questionAr: string,
  options: string[],
  answer: string,
  explanationMl: string
): ReadRespondQuestion {
  return {
    type: 'read_respond',
    prompt,
    hintMl,
    avatar,
    speakerNameMl,
    paragraphAr,
    paragraphMl,
    wordHints,
    questionMl,
    questionAr,
    options,
    answer,
    explanationMl,
  };
}

export function makePairs(prompt: string, pairs: PairItem[]): PairsQuestion {
  return {
    type: 'pairs',
    prompt,
    pairs,
  };
}

export function makeListen(
  prompt: string,
  arabic: string,
  translit: string,
  options: string[],
  answer: string
): ListenQuestion {
  return {
    type: 'listen',
    prompt,
    arabic,
    translit,
    options,
    answer,
  };
}

export function makeMcq(
  prompt: string,
  options: string[],
  answer: string,
  extra?: {
    arabic?: string;
    translit?: string;
    isArabicOption?: boolean;
    optionTranslits?: Record<string, string>;
  }
): McqQuestion {
  return {
    type: 'mcq',
    prompt,
    options,
    answer,
    ...(extra?.arabic ? { arabic: extra.arabic } : {}),
    ...(extra?.translit ? { translit: extra.translit } : {}),
    ...(extra?.isArabicOption ? { isArabicOption: true } : {}),
    ...(extra?.optionTranslits ? { optionTranslits: extra.optionTranslits } : {}),
  };
}

export function makeFillBlank(
  prompt: string,
  sentence: string,
  hintMl: string,
  options: string[],
  answer: string
): FillBlankQuestion {
  return {
    type: 'fill_blank',
    prompt,
    sentence,
    hintMl,
    avatar: '👳‍♂️',
    options,
    answer,
  };
}

export function makeWordBank(
  prompt: string,
  words: string[],
  answer: string[],
  extra?: {
    arabic?: string;
    translit?: string;
    isArabicWords?: boolean;
  }
): WordBankQuestion {
  return {
    type: 'wordbank',
    prompt,
    words,
    answer,
    ...(extra?.arabic ? { arabic: extra.arabic } : {}),
    ...(extra?.translit ? { translit: extra.translit } : {}),
    ...(extra?.isArabicWords ? { isArabicWords: true } : {}),
  };
}

export function makeRootForge(
  prompt: string,
  clueMl: string,
  hintMl: string,
  roots: string[],
  patterns: string[],
  correctRoot: string,
  correctPattern: string,
  resultAr: string,
  resultTr: string,
  explanationMl: string
): RootForgeQuestion {
  return {
    type: 'root_forge',
    prompt,
    clueMl,
    hintMl,
    roots,
    patterns,
    correctRoot,
    correctPattern,
    resultAr,
    resultTr,
    explanationMl,
  };
}

export function makeSentenceBridge(
  prompt: string,
  meaningMl: string,
  slots: SentenceBridgeSlot[],
  explanationMl: string,
  distractorWords?: string[]
): SentenceBridgeQuestion {
  return {
    type: 'sentence_bridge',
    prompt,
    meaningMl,
    slots,
    ...(distractorWords && distractorWords.length > 0 ? { distractorWords } : {}),
    explanationMl,
  };
}

export function makeHarakatSpotter(
  prompt: string,
  meaningMl: string,
  hintMl: string,
  tokens: string[],
  targetIndex: number,
  targetBaseAr: string,
  choices: string[],
  answer: string,
  explanationMl: string
): HarakatSpotterQuestion {
  return {
    type: 'harakat_spotter',
    prompt,
    meaningMl,
    hintMl,
    tokens,
    targetIndex,
    targetBaseAr,
    choices,
    answer,
    explanationMl,
  };
}

export function makeDialogueReply(
  prompt: string,
  sceneMl: string,
  speakerAvatar: DialogueReplyQuestion['speakerAvatar'],
  speakerNameMl: string,
  incomingAr: string,
  incomingTr: string,
  incomingMl: string,
  options: string[],
  answer: string,
  explanationMl: string
): DialogueReplyQuestion {
  return {
    type: 'dialogue_reply',
    prompt,
    sceneMl,
    speakerAvatar,
    speakerNameMl,
    incomingAr,
    incomingTr,
    incomingMl,
    options,
    answer,
    explanationMl,
  };
}

export function makeNuanceArena(
  prompt: string,
  toneMl: string,
  contextMl: string,
  sentenceAr: string,
  options: string[],
  answer: string,
  explanationMl: string
): NuanceArenaQuestion {
  return {
    type: 'nuance_arena',
    prompt,
    toneMl,
    contextMl,
    sentenceAr,
    options,
    answer,
    explanationMl,
  };
}

export function makeLogicLinker(
  prompt: string,
  relationMl: string,
  clauseAAr: string,
  clauseBAr: string,
  connectors: string[],
  correctConnector: string,
  endingChoices: string[],
  correctEnding: string,
  translationMl: string,
  explanationMl: string
): LogicLinkerQuestion {
  return {
    type: 'logic_linker',
    prompt,
    relationMl,
    clauseAAr,
    clauseBAr,
    connectors,
    correctConnector,
    endingChoices,
    correctEnding,
    translationMl,
    explanationMl,
  };
}

export function makeErrorRadar(
  prompt: string,
  hintMl: string,
  segments: [string, string, string, string],
  errorIndex: number,
  corrections: string[],
  answer: string,
  translationMl: string,
  explanationMl: string
): ErrorRadarQuestion {
  return {
    type: 'error_radar',
    prompt,
    hintMl,
    segments,
    errorIndex,
    corrections,
    answer,
    translationMl,
    explanationMl,
  };
}

export function makeRapidInference(
  prompt: string,
  sourceTagMl: string,
  snippetAr: string,
  snippetMl: string,
  questionMl: string,
  questionAr: string,
  options: string[],
  answer: string,
  explanationMl: string
): RapidInferenceQuestion {
  return {
    type: 'rapid_inference',
    prompt,
    sourceTagMl,
    snippetAr,
    snippetMl,
    questionMl,
    questionAr,
    options,
    answer,
    explanationMl,
  };
}
