import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_56, UNIT56_GRAMMAR_CARD, UNIT56_VOCABULARY } from './unit56';
import { UNIT_57, UNIT57_GRAMMAR_CARD, UNIT57_VOCABULARY } from './unit57';
import { UNIT_58, UNIT58_GRAMMAR_CARD, UNIT58_VOCABULARY } from './unit58';
import { UNIT_59, UNIT59_GRAMMAR_CARD, UNIT59_VOCABULARY } from './unit59';
import { UNIT_60, UNIT60_GRAMMAR_CARD, UNIT60_VOCABULARY } from './unit60';

export const UNITS_56_TO_60: Unit[] = [
  UNIT_56,
  UNIT_57,
  UNIT_58,
  UNIT_59,
  UNIT_60,
];

export const UNITS_56_TO_60_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT56_VOCABULARY,
  ...UNIT57_VOCABULARY,
  ...UNIT58_VOCABULARY,
  ...UNIT59_VOCABULARY,
  ...UNIT60_VOCABULARY,
];

export const UNITS_56_TO_60_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT56_GRAMMAR_CARD,
  UNIT57_GRAMMAR_CARD,
  UNIT58_GRAMMAR_CARD,
  UNIT59_GRAMMAR_CARD,
  UNIT60_GRAMMAR_CARD,
];
