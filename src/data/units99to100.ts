import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_99, UNIT99_GRAMMAR_CARD, UNIT99_VOCABULARY } from './unit99';
import { UNIT_100, UNIT100_GRAMMAR_CARD, UNIT100_VOCABULARY } from './unit100';

export const UNITS_99_TO_100: Unit[] = [UNIT_99, UNIT_100];

export const UNITS_99_TO_100_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT99_VOCABULARY,
  ...UNIT100_VOCABULARY,
];

export const UNITS_99_TO_100_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT99_GRAMMAR_CARD,
  UNIT100_GRAMMAR_CARD,
];

export {
  UNIT_99,
  UNIT_100,
  UNIT99_VOCABULARY,
  UNIT100_VOCABULARY,
  UNIT99_GRAMMAR_CARD,
  UNIT100_GRAMMAR_CARD,
};
