import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_66, UNIT66_GRAMMAR_CARD, UNIT66_VOCABULARY } from './unit66';
import { UNIT_67, UNIT67_GRAMMAR_CARD, UNIT67_VOCABULARY } from './unit67';
import { UNIT_68, UNIT68_GRAMMAR_CARD, UNIT68_VOCABULARY } from './unit68';

export const UNITS_66_TO_68: Unit[] = [
  UNIT_66,
  UNIT_67,
  UNIT_68,
];

export const UNITS_66_TO_68_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT66_VOCABULARY,
  ...UNIT67_VOCABULARY,
  ...UNIT68_VOCABULARY,
];

export const UNITS_66_TO_68_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT66_GRAMMAR_CARD,
  UNIT67_GRAMMAR_CARD,
  UNIT68_GRAMMAR_CARD,
];

export {
  UNIT_66,
  UNIT_67,
  UNIT_68,
  UNIT66_VOCABULARY,
  UNIT67_VOCABULARY,
  UNIT68_VOCABULARY,
  UNIT66_GRAMMAR_CARD,
  UNIT67_GRAMMAR_CARD,
  UNIT68_GRAMMAR_CARD,
};
