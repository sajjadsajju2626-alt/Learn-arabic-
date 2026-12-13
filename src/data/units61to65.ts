import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_61, UNIT61_GRAMMAR_CARD, UNIT61_VOCABULARY } from './unit61';
import { UNIT_62, UNIT62_GRAMMAR_CARD, UNIT62_VOCABULARY } from './unit62';
import { UNIT_63, UNIT63_GRAMMAR_CARD, UNIT63_VOCABULARY } from './unit63';
import { UNIT_64, UNIT64_GRAMMAR_CARD, UNIT64_VOCABULARY } from './unit64';
import { UNIT_65, UNIT65_GRAMMAR_CARD, UNIT65_VOCABULARY } from './unit65';

export const UNITS_61_TO_65: Unit[] = [
  UNIT_61,
  UNIT_62,
  UNIT_63,
  UNIT_64,
  UNIT_65,
];

export const UNITS_61_TO_65_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT61_VOCABULARY,
  ...UNIT62_VOCABULARY,
  ...UNIT63_VOCABULARY,
  ...UNIT64_VOCABULARY,
  ...UNIT65_VOCABULARY,
];

export const UNITS_61_TO_65_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT61_GRAMMAR_CARD,
  UNIT62_GRAMMAR_CARD,
  UNIT63_GRAMMAR_CARD,
  UNIT64_GRAMMAR_CARD,
  UNIT65_GRAMMAR_CARD,
];
