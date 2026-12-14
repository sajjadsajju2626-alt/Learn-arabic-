import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_69, UNIT69_GRAMMAR_CARD, UNIT69_VOCABULARY } from './unit69';
import { UNIT_70, UNIT70_GRAMMAR_CARD, UNIT70_VOCABULARY } from './unit70';
import { UNIT_71, UNIT71_GRAMMAR_CARD, UNIT71_VOCABULARY } from './unit71';

export const UNITS_69_TO_71: Unit[] = [
  UNIT_69,
  UNIT_70,
  UNIT_71,
];

export const UNITS_69_TO_71_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT69_VOCABULARY,
  ...UNIT70_VOCABULARY,
  ...UNIT71_VOCABULARY,
];

export const UNITS_69_TO_71_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT69_GRAMMAR_CARD,
  UNIT70_GRAMMAR_CARD,
  UNIT71_GRAMMAR_CARD,
];

export {
  UNIT_69,
  UNIT_70,
  UNIT_71,
  UNIT69_VOCABULARY,
  UNIT70_VOCABULARY,
  UNIT71_VOCABULARY,
  UNIT69_GRAMMAR_CARD,
  UNIT70_GRAMMAR_CARD,
  UNIT71_GRAMMAR_CARD,
};
