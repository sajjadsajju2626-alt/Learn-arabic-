import type {
  ContextClozeQuestion,
  FillBlankQuestion,
  IrabFixQuestion,
  LessonQuestion,
  ListenQuestion,
  McqQuestion,
  ReadRespondQuestion,
  SentenceTransformQuestion,
  SyntaxSlotQuestion,
  WordBankQuestion,
} from '../types/learning';
import {
  buildVocabEntries,
  makeFillBlank as baseMakeFillBlank,
  makeLessonNode,
  makeListen as baseMakeListen,
  makePairs,
  makePassageComp as baseMakePassageComp,
  toGuidebook,
  type VocabSeed,
} from './unit51to55Builder';

export { buildVocabEntries, makeLessonNode, makePairs, toGuidebook, type VocabSeed };

interface Unit68ClozeBlank {
  blankIndex: number;
  correct: string;
  choices: string[];
}

export function makeContextCloze(
  prompt: string,
  hintMl: string,
  templateAr: string,
  translationMl: string,
  blanksInput: Unit68ClozeBlank[],
  explanationMl: string
): ContextClozeQuestion {
  const b1 = blanksInput[0];
  const b2 = blanksInput[1];
  const optionSet = new Set<string>([b1.correct, b2.correct]);
  for (const b of [b1, b2]) {
    let added = 0;
    for (const c of b.choices) {
      if (!optionSet.has(c)) {
        optionSet.add(c);
        added += 1;
        if (added >= 2) break;
      }
    }
  }
  return {
    type: 'context_cloze',
    prompt,
    hintMl,
    templateAr,
    blanks: [
      { answer: b1.correct, labelMl: 'ഒന്നാം ഒഴിവ്' },
      { answer: b2.correct, labelMl: 'രണ്ടാം ഒഴിവ്' },
    ],
    options: Array.from(optionSet),
    translationMl,
    explanationMl,
  };
}

export function makeIrabFix(
  prompt: string,
  sentenceWithBracket: string,
  translationMl: string,
  _wrongToken: string,
  answer: string,
  choices: string[],
  explanationMl: string
): IrabFixQuestion {
  const match = /([^\s]*)\[([^\]]+)\]([^\s]*)/.exec(sentenceWithBracket);
  let tokens: string[] = [];
  let errorIndex = 0;
  let finalAnswer = answer;
  let finalChoices = [...choices];

  if (match && typeof match.index === 'number') {
    const before = sentenceWithBracket.slice(0, match.index).trim();
    const prefix = match[1] ?? '';
    const inner = match[2] ?? '';
    const suffix = match[3] ?? '';
    const after = sentenceWithBracket.slice(match.index + match[0].length).trim();

    const beforeTokens = before ? before.split(/\s+/) : [];
    const afterTokens = after ? after.split(/\s+/) : [];
    errorIndex = beforeTokens.length;
    tokens = [...beforeTokens, `${prefix}${inner}${suffix}`, ...afterTokens];

    const applyAffix = (s: string) => {
      const withPrefix = prefix && !s.startsWith(prefix) ? `${prefix}${s}` : s;
      const withSuffix = suffix && !withPrefix.endsWith(suffix) ? `${withPrefix}${suffix}` : withPrefix;
      return withSuffix;
    };
    finalAnswer = applyAffix(answer);
    finalChoices = Array.from(new Set(choices.map(applyAffix)));
  } else {
    tokens = sentenceWithBracket.trim().split(/\s+/);
  }

  return {
    type: 'irab_fix',
    prompt,
    hintMl: explanationMl,
    tokens,
    errorIndex,
    choices: finalChoices,
    answer: finalAnswer,
    translationMl,
    explanationMl,
  };
}

export function makeSentenceTransform(
  prompt: string,
  sourceAr: string,
  sourceMl: string,
  ruleLabel: string,
  triggerAr: string,
  answer: string,
  options: string[],
  explanationMl: string
): SentenceTransformQuestion {
  return {
    type: 'sentence_transform',
    prompt,
    ruleMl: `${ruleLabel} · ${triggerAr}`,
    sourceAr,
    sourceTr: '',
    sourceMl,
    taskMl: `${ruleLabel} പ്രയോഗിച്ച് വാക്യം മാറ്റിയെഴുതുക:`,
    options,
    answer,
    explanationMl,
  };
}

interface Unit68SyntaxSlotItem {
  id: string;
  tokenAr: string;
  correctTag: string;
}

export function makeSyntaxSlot(
  prompt: string,
  sentenceAr: string,
  translationMl: string,
  slots: Unit68SyntaxSlotItem[],
  tagPool: string[],
  explanationMl: string
): SyntaxSlotQuestion {
  return {
    type: 'syntax_slot',
    prompt,
    ruleMl: `${sentenceAr} — ${translationMl}`,
    rows: slots.map((s) => ({
      triggerAr: s.tokenAr,
      triggerMl: 'വിഭാഗം തിരിച്ചറിയുക',
      expectedTag: s.correctTag,
    })),
    tagPool: Array.from(new Set(tagPool)),
    explanationMl,
  };
}

export function makeReadRespond(
  avatar: ReadRespondQuestion['avatar'],
  speakerNameMl: string,
  paragraphAr: string,
  paragraphMl: string,
  questionMl: string,
  answer: string,
  options: string[],
  explanationMl: string
): ReadRespondQuestion {
  return baseMakePassageComp(
    'സംഭാഷണം വായിച്ച് ഉത്തരം തിരഞ്ഞെടുക്കുക:',
    'പാഠത്തിലെ വ്യാകരണവും അർത്ഥവും ശ്രദ്ധിക്കുക',
    avatar,
    speakerNameMl,
    paragraphAr,
    paragraphMl,
    [],
    questionMl,
    '',
    options,
    answer,
    explanationMl
  );
}

export function makeListen(
  prompt: string,
  arabic: string,
  translit: string,
  answer: string,
  options: string[]
): ListenQuestion {
  return baseMakeListen(prompt, arabic, translit, options, answer);
}

export function makeMcq(
  prompt: string,
  answer: string,
  options: string[],
  _hintMl?: string,
  _explanationMl?: string
): McqQuestion {
  const isArabicOption = options.every(
    (o) => /[\u0600-\u06FF]/.test(o) && !/[\u0D00-\u0D7F]/.test(o)
  );
  return {
    type: 'mcq',
    prompt,
    options,
    answer,
    ...(isArabicOption ? { isArabicOption: true } : {}),
  };
}

export function makeFillBlank(
  prompt: string,
  sentence: string,
  hintMl: string,
  answer: string,
  options: string[],
  _ruleHint?: string,
  _explanationMl?: string
): FillBlankQuestion {
  return baseMakeFillBlank(prompt, sentence, hintMl, options, answer);
}

export function makeWordBank(
  prompt: string,
  translationMl: string,
  answerWords: string[],
  distractorWords: string[] = []
): WordBankQuestion {
  return {
    type: 'wordbank',
    prompt: `${prompt} — «${translationMl}»`,
    words: [...answerWords, ...distractorWords],
    answer: answerWords,
    isArabicWords: true,
  };
}

export type Unit68Question = LessonQuestion;
