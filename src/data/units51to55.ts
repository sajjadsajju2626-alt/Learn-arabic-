import type { AdvancedGrammarCard, AdvancedVocabEntry, Unit } from '../types/learning';
import { UNIT_51, UNIT51_GRAMMAR_CARD, UNIT51_VOCABULARY } from './unit51';
import { UNIT_52, UNIT52_GRAMMAR_CARD, UNIT52_VOCABULARY } from './unit52';
import { UNIT_53, UNIT53_GRAMMAR_CARD, UNIT53_VOCABULARY } from './unit53';
import { UNIT_54, UNIT54_GRAMMAR_CARD, UNIT54_VOCABULARY } from './unit54';
import { UNIT_55, UNIT55_GRAMMAR_CARD, UNIT55_VOCABULARY } from './unit55';

export const UNITS_51_TO_55: Unit[] = [
  UNIT_51,
  UNIT_52,
  UNIT_53,
  UNIT_54,
  UNIT_55,
];

export const UNITS_51_TO_55_VOCABULARY: AdvancedVocabEntry[] = [
  ...UNIT51_VOCABULARY,
  ...UNIT52_VOCABULARY,
  ...UNIT53_VOCABULARY,
  ...UNIT54_VOCABULARY,
  ...UNIT55_VOCABULARY,
];

export const UNITS_51_TO_55_GRAMMAR_CARDS: AdvancedGrammarCard[] = [
  UNIT51_GRAMMAR_CARD,
  UNIT52_GRAMMAR_CARD,
  UNIT53_GRAMMAR_CARD,
  UNIT54_GRAMMAR_CARD,
  UNIT55_GRAMMAR_CARD,
];
