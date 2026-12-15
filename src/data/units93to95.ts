import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_93, UNIT93_GRAMMAR_CARD, UNIT93_VOCABULARY } from './unit93';
import { UNIT_94, UNIT94_GRAMMAR_CARD, UNIT94_VOCABULARY } from './unit94';
import { UNIT_95, UNIT95_GRAMMAR_CARD, UNIT95_VOCABULARY } from './unit95';

export { UNIT_93, UNIT93_GRAMMAR_CARD, UNIT93_VOCABULARY } from './unit93';
export { UNIT_94, UNIT94_GRAMMAR_CARD, UNIT94_VOCABULARY } from './unit94';
export { UNIT_95, UNIT95_GRAMMAR_CARD, UNIT95_VOCABULARY } from './unit95';

export const UNITS_93_TO_95: Unit[] = [UNIT_93, UNIT_94, UNIT_95];

export const UNITS_93_TO_95_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT93_VOCABULARY,
  ...UNIT94_VOCABULARY,
  ...UNIT95_VOCABULARY,
];

export const UNITS_93_TO_95_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT93_GRAMMAR_CARD,
  UNIT94_GRAMMAR_CARD,
  UNIT95_GRAMMAR_CARD,
];
