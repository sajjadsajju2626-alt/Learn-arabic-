import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_90, UNIT90_GRAMMAR_CARD, UNIT90_VOCABULARY } from './unit90';
import { UNIT_91, UNIT91_GRAMMAR_CARD, UNIT91_VOCABULARY } from './unit91';
import { UNIT_92, UNIT92_GRAMMAR_CARD, UNIT92_VOCABULARY } from './unit92';

export { UNIT_90, UNIT90_GRAMMAR_CARD, UNIT90_VOCABULARY } from './unit90';
export { UNIT_91, UNIT91_GRAMMAR_CARD, UNIT91_VOCABULARY } from './unit91';
export { UNIT_92, UNIT92_GRAMMAR_CARD, UNIT92_VOCABULARY } from './unit92';

export const UNITS_90_TO_92: Unit[] = [UNIT_90, UNIT_91, UNIT_92];

export const UNITS_90_TO_92_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT90_VOCABULARY,
  ...UNIT91_VOCABULARY,
  ...UNIT92_VOCABULARY,
];

export const UNITS_90_TO_92_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT90_GRAMMAR_CARD,
  UNIT91_GRAMMAR_CARD,
  UNIT92_GRAMMAR_CARD,
];
