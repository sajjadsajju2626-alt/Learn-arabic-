import type { ReadRespondQuestion, ReadRespondWordHint } from '../types/learning';
import { READ_RESPOND_PART1, type CompactReadRespondItem } from './unitReadRespondPart1';
import { READ_RESPOND_PART2 } from './unitReadRespondPart2';
import { READ_RESPOND_PART3 } from './unitReadRespondPart3';
import { READ_RESPOND_PART4 } from './unitReadRespondPart4';
import { READ_RESPOND_PART5 } from './unitReadRespondPart5';

export const READ_RESPOND_GRADUAL_MIN_UNIT = 11;
export const READ_RESPOND_CORE_MIN_UNIT = 16;
export const READ_RESPOND_ADVANCED_MIN_UNIT = 36;

export const READ_RESPOND_PROMPT_HEADER = 'വായിച്ച് ഉത്തരം കണ്ടെത്തുക · Read and respond';

const ALL_COMPACT_READ_RESPOND: Record<string, CompactReadRespondItem[]> = {
  ...READ_RESPOND_PART1,
  ...READ_RESPOND_PART2,
  ...READ_RESPOND_PART3,
  ...READ_RESPOND_PART4,
  ...READ_RESPOND_PART5,
};

function hydrateReadRespondItem(item: CompactReadRespondItem): ReadRespondQuestion {
  const wordHints: ReadRespondWordHint[] = item.wordHints.map(([ar, ml]) => ({ ar, ml }));
  return {
    type: 'read_respond',
    prompt: READ_RESPOND_PROMPT_HEADER,
    avatar: item.avatar,
    speakerNameMl: item.speakerNameMl,
    paragraphAr: item.paragraphAr,
    paragraphMl: item.paragraphMl,
    wordHints,
    questionMl: item.questionMl,
    questionAr: item.questionAr,
    options: [...item.options],
    answer: item.options[item.answerIndex],
  };
}

export const UNIT_READ_RESPOND_QUESTIONS: Record<string, ReadRespondQuestion[]> =
  Object.fromEntries(
    Object.entries(ALL_COMPACT_READ_RESPOND).map(([unitId, items]) => [
      unitId,
      items.map(hydrateReadRespondItem),
    ])
  );

export function getUnitReadRespondQuestions(unitId: string): ReadRespondQuestion[] {
  const items = UNIT_READ_RESPOND_QUESTIONS[unitId];
  if (!items || items.length === 0) return [];
  return items.map((q) => ({
    ...q,
    wordHints: q.wordHints.map((h) => ({ ...h })),
    options: [...q.options],
  }));
}

export function normalizeArabicLookupWord(raw: string): string {
  return String(raw || '')
    .normalize('NFC')
    .replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[؟?!.,،؛:«»"'()[\]{}\-–—…]/g, '')
    .trim();
}

export interface ParagraphWordToken {
  text: string;
  trailingPunct: string;
  leadingPunct: string;
  hint?: ReadRespondWordHint;
}

const ARABIC_EDGE_PUNCT_LEAD = /^([«"'(\[{]+)/;
const ARABIC_EDGE_PUNCT_TRAIL = /([؟?!.,،؛:»"')\]}]+)$/;

/**
 * Splits a vocalized Arabic paragraph into word tokens paired with matching Malayalam tap hints.
 * Preserves multi-word phrase hints (e.g. "بَابُ الْمَسْجِدِ", "خَلِيَّةُ نَحْلٍ", "عِلْمَ الْفَلَكِ")
 * as single tappable units with dotted underlines.
 */
export function tokenizeParagraphWithHints(
  paragraphAr: string,
  wordHints: readonly ReadRespondWordHint[]
): ParagraphWordToken[] {
  const rawWords = String(paragraphAr || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (rawWords.length === 0) return [];

  const phraseHints: Array<{ words: string[]; hint: ReadRespondWordHint }> = [];
  const singleHintMap = new Map<string, ReadRespondWordHint>();

  for (const h of wordHints) {
    const parts = h.ar
      .trim()
      .split(/\s+/)
      .map(normalizeArabicLookupWord)
      .filter(Boolean);
    if (parts.length > 1) {
      phraseHints.push({ words: parts, hint: h });
    } else if (parts.length === 1) {
      singleHintMap.set(parts[0], h);
    }
  }
  phraseHints.sort((a, b) => b.words.length - a.words.length);

  const normalizedWords = rawWords.map(normalizeArabicLookupWord);
  const tokens: ParagraphWordToken[] = [];

  for (let i = 0; i < rawWords.length; ) {
    let matchedPhrase: { length: number; hint: ReadRespondWordHint } | null = null;
    for (const ph of phraseHints) {
      if (i + ph.words.length > rawWords.length) continue;
      let ok = true;
      for (let k = 0; k < ph.words.length; k += 1) {
        if (normalizedWords[i + k] !== ph.words[k]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        matchedPhrase = { length: ph.words.length, hint: ph.hint };
        break;
      }
    }

    if (matchedPhrase) {
      const slice = rawWords.slice(i, i + matchedPhrase.length);
      const leadMatch = slice[0].match(ARABIC_EDGE_PUNCT_LEAD);
      const leadingPunct = leadMatch ? leadMatch[1] : '';
      const firstCore = leadingPunct ? slice[0].slice(leadingPunct.length) : slice[0];

      const lastIdx = slice.length - 1;
      const trailMatch = slice[lastIdx].match(ARABIC_EDGE_PUNCT_TRAIL);
      const trailingPunct = trailMatch ? trailMatch[1] : '';
      const lastCore = trailingPunct
        ? slice[lastIdx].slice(0, slice[lastIdx].length - trailingPunct.length)
        : slice[lastIdx];

      const middle = slice.slice(1, lastIdx);
      const text = [firstCore, ...middle, lastCore].join(' ');
      tokens.push({ text, leadingPunct, trailingPunct, hint: matchedPhrase.hint });
      i += matchedPhrase.length;
      continue;
    }

    const raw = rawWords[i];
    const leadMatch = raw.match(ARABIC_EDGE_PUNCT_LEAD);
    const leadingPunct = leadMatch ? leadMatch[1] : '';
    const withoutLead = leadingPunct ? raw.slice(leadingPunct.length) : raw;
    const trailMatch = withoutLead.match(ARABIC_EDGE_PUNCT_TRAIL);
    const trailingPunct = trailMatch ? trailMatch[1] : '';
    const core = trailingPunct
      ? withoutLead.slice(0, withoutLead.length - trailingPunct.length)
      : withoutLead;

    const norm = normalizedWords[i];
    let hint = singleHintMap.get(norm);
    // Fallback for attached conjunction/preposition prefixes (و، ف، ب، ل، ك)
    if (!hint && norm.length > 3 && /^[وفبلك]/.test(norm)) {
      hint = singleHintMap.get(norm.slice(1));
    }

    tokens.push({ text: core, leadingPunct, trailingPunct, hint });
    i += 1;
  }

  return tokens;
}
