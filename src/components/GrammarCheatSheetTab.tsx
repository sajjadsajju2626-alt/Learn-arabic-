import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Volume2, X, Zap } from 'lucide-react';
import { UNITS } from '../data/curriculum';
import {
  ATTACHED_PRONOUN_NOUNS,
  ATTACHED_PRONOUN_ROWS,
  GRAMMAR_PREPOSITIONS,
  PROHIBITION_FORMULA_CARD,
  type AttachedPronounNoun,
} from '../data/grammarReference';
import {
  buildFutureConjugation,
  buildPassiveConjugation,
  computeVerbUnitMastery,
  DUAL_PRONOUN_ROWS,
  filterVerbEntries,
  getImperativeConjugation,
  getVerbPronounRow,
  PRONOUN_ROWS,
  TENSE_FORMULAS,
  VERB_CONJUGATIONS,
  type AnyPronounRowKey,
  type ConjugationForm,
  type FutureMarker,
  type PassiveTenseMode,
  type PronounMeta,
  type TenseFilterMode,
  type VerbConjugationEntry,
  type VerbTenseKey,
  type VerbUnitGroup,
} from '../data/verbConjugations';
import { UNITS_51_TO_55_GRAMMAR_CARDS } from '../data/units51to55';
import { UNITS_56_TO_60_GRAMMAR_CARDS } from '../data/units56to60';
import { UNITS_61_TO_65_GRAMMAR_CARDS } from '../data/units61to65';
import { UNITS_66_TO_68_GRAMMAR_CARDS } from '../data/units66to68';
import { UNITS_69_TO_71_GRAMMAR_CARDS } from '../data/units69to71';
import { UNITS_72_TO_74_GRAMMAR_CARDS } from '../data/units72to74';
import { UNITS_75_TO_77_GRAMMAR_CARDS } from '../data/units75to77';
import { UNITS_78_TO_80_GRAMMAR_CARDS } from '../data/units78to80';
import { UNITS_81_TO_83_GRAMMAR_CARDS } from '../data/units81to83';
import { UNITS_84_TO_86_GRAMMAR_CARDS } from '../data/units84to86';
import { UNITS_87_TO_89_GRAMMAR_CARDS } from '../data/units87to89';
import { UNITS_90_TO_92_GRAMMAR_CARDS } from '../data/units90to92';
import { UNITS_93_TO_95_GRAMMAR_CARDS } from '../data/units93to95';
import { UNITS_96_TO_98_GRAMMAR_CARDS } from '../data/units96to98';
import { UNITS_99_TO_100_GRAMMAR_CARDS } from '../data/units99to100';
import { playTone, speakArabic } from '../utils/audio';
import { GrammarSarfPatternsPanel } from './GrammarSarfPatternsPanel';
import { GrammarSentenceSyntaxPanel } from './GrammarSentenceSyntaxPanel';

const ALL_ADVANCED_GRAMMAR_CARDS = [
  ...UNITS_51_TO_55_GRAMMAR_CARDS,
  ...UNITS_56_TO_60_GRAMMAR_CARDS,
  ...UNITS_61_TO_65_GRAMMAR_CARDS,
  ...UNITS_66_TO_68_GRAMMAR_CARDS,
  ...UNITS_69_TO_71_GRAMMAR_CARDS,
  ...UNITS_72_TO_74_GRAMMAR_CARDS,
  ...UNITS_75_TO_77_GRAMMAR_CARDS,
  ...UNITS_78_TO_80_GRAMMAR_CARDS,
  ...UNITS_81_TO_83_GRAMMAR_CARDS,
  ...UNITS_84_TO_86_GRAMMAR_CARDS,
  ...UNITS_87_TO_89_GRAMMAR_CARDS,
  ...UNITS_90_TO_92_GRAMMAR_CARDS,
  ...UNITS_93_TO_95_GRAMMAR_CARDS,
  ...UNITS_96_TO_98_GRAMMAR_CARDS,
  ...UNITS_99_TO_100_GRAMMAR_CARDS,
];

interface GrammarCheatSheetTabProps {
  completedLessons: string[];
  soundEnabled: boolean;
  onStartVerbDrill?: (verb: VerbConjugationEntry) => void;
}

type GrammarSubTab = 'verbs' | 'sarf' | 'nahw' | 'prepositions' | 'advanced';

const TENSE_FILTERS: { id: TenseFilterMode; labelMl: string }[] = [
  { id: 'all', labelMl: 'എല്ലാം (5)' },
  { id: 'past', labelMl: 'ഭൂതകാലം' },
  { id: 'present', labelMl: 'വർത്തമാനകാലം' },
  { id: 'future', labelMl: 'ഭാവികാലം' },
  { id: 'imperative', labelMl: 'ആജ്ഞ' },
  { id: 'passive', labelMl: 'കർമ്മണി' },
];

const UNIT_GROUPS: { id: VerbUnitGroup; labelMl: string }[] = [
  { id: 'all', labelMl: 'എല്ലാം (10)' },
  { id: 'core', labelMl: 'യൂണിറ്റ് 9 & 18' },
  { id: 'advanced', labelMl: 'യൂണിറ്റ് 21–33' },
];

export const GrammarCheatSheetTab: React.FC<GrammarCheatSheetTabProps> = ({
  completedLessons,
  soundEnabled,
  onStartVerbDrill,
}) => {
  const [subTab, setSubTab] = useState<GrammarSubTab>('verbs');
  const [unitGroup, setUnitGroup] = useState<VerbUnitGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVerbId, setSelectedVerbId] = useState<string>(VERB_CONJUGATIONS[0].id);
  const [tenseFilter, setTenseFilter] = useState<TenseFilterMode>('all');
  const [futureMarker, setFutureMarker] = useState<FutureMarker>('sa');
  const [passiveTense, setPassiveTense] = useState<PassiveTenseMode>('past');
  const [highlightAffixes, setHighlightAffixes] = useState<boolean>(true);
  const [showDual, setShowDual] = useState<boolean>(false);
  const [selectedPronounNoun, setSelectedPronounNoun] = useState<AttachedPronounNoun['id']>('kitab');
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);
  const [activePronoun, setActivePronoun] = useState<AnyPronounRowKey | null>(null);

  const filteredVerbs = useMemo(
    () => filterVerbEntries(VERB_CONJUGATIONS, { unitGroup, query: searchQuery }),
    [unitGroup, searchQuery]
  );

  const activeVerb = useMemo(() => {
    const exact = filteredVerbs.find((v) => v.id === selectedVerbId);
    if (exact) return exact;
    return filteredVerbs[0] ?? VERB_CONJUGATIONS[0];
  }, [filteredVerbs, selectedVerbId]);

  const verbMasteryRows = useMemo(
    () => computeVerbUnitMastery(completedLessons, UNITS),
    [completedLessons]
  );

  const visiblePronouns: readonly PronounMeta[] = useMemo(
    () => (showDual ? [...PRONOUN_ROWS, ...DUAL_PRONOUN_ROWS] : PRONOUN_ROWS),
    [showDual]
  );

  const visibleTenses: VerbTenseKey[] =
    tenseFilter === 'all'
      ? ['past', 'present', 'future', 'imperative', 'passive']
      : [tenseFilter];

  const isAllColumns = visibleTenses.length === 5;

  const handleSpeak = (text: string, audioKey: string, rate = 0.95) => {
    playTone('tap', soundEnabled);
    setActiveAudioKey(audioKey);
    speakArabic(text, soundEnabled, rate, `grammar-${audioKey}`);
  };

  const renderArabicWithAffixes = (form: ConjugationForm, tense: VerbTenseKey | 'prohibition') => {
    if (!highlightAffixes) {
      return <span className="text-slate-900 dark:text-slate-50">{form.ar}</span>;
    }

    const affixTone =
      tense === 'future'
        ? 'text-[#0284C7] dark:text-sky-400'
        : tense === 'present'
          ? 'text-[#059669] dark:text-emerald-400'
          : tense === 'imperative' || tense === 'prohibition'
            ? 'text-[#BE123C] dark:text-rose-400'
            : tense === 'passive'
              ? 'text-[#6D28D9] dark:text-violet-400'
              : 'text-[#B45309] dark:text-amber-400';

    return (
      <>
        {form.prefix && <span className={affixTone}>{form.prefix}</span>}
        <span className="text-slate-900 dark:text-slate-100">{form.stem}</span>
        {form.suffix && <span className={affixTone}>{form.suffix}</span>}
      </>
    );
  };

  const activeFutureExample =
    futureMarker === 'sawfa'
      ? activeVerb.examples.futureSawfa
      : activeVerb.examples.futureSa;

  const activePassiveExample =
    passiveTense === 'present'
      ? activeVerb.examples.passivePresent
      : activeVerb.examples.passivePast;

  const activeNounMeta =
    ATTACHED_PRONOUN_NOUNS.find((n) => n.id === selectedPronounNoun) ?? ATTACHED_PRONOUN_NOUNS[0];

  const derivedItems = [
    {
      key: 'active',
      labelMl: 'ഇസ്മുൽ ഫാഇൽ',
      labelAr: 'اِسْمُ الفَاعِل',
      labelEn: 'Active Participle',
      tone: 'text-[#065F46] dark:text-emerald-300',
      form: activeVerb.derivedNouns.activeParticiple,
    },
    {
      key: 'passive',
      labelMl: 'ഇസ്മുൽ മഫ്ഊൽ',
      labelAr: 'اِسْمُ المَفْعُول',
      labelEn: 'Passive Participle',
      tone: 'text-[#5B21B6] dark:text-violet-300',
      form: activeVerb.derivedNouns.passiveParticiple,
    },
    {
      key: 'masdar',
      labelMl: 'അൽ-മസ്ദർ',
      labelAr: 'المَصْدَر',
      labelEn: 'Verbal Noun',
      tone: 'text-[#075985] dark:text-sky-300',
      form: activeVerb.derivedNouns.verbalNoun,
    },
  ];

  // Ordered formula cards with Prohibition placed directly next to Imperative
  const formulaCards = useMemo(() => {
    const ordered: Array<
      | { kind: 'tense'; card: (typeof TENSE_FORMULAS)[number] }
      | { kind: 'prohibition'; card: typeof PROHIBITION_FORMULA_CARD }
    > = [];
    for (const rule of TENSE_FORMULAS) {
      ordered.push({ kind: 'tense', card: rule });
      if (rule.key === 'imperative') {
        ordered.push({ kind: 'prohibition', card: PROHIBITION_FORMULA_CARD });
      }
    }
    return ordered;
  }, []);

  return (
    <section
      aria-label="വ്യാകരണ സഹായി — ക്രിയാരൂപ പട്ടിക"
      data-testid="grammar-cheat-sheet"
      className="space-y-6"
    >
      {/* Clean Editorial Header + Sub-Tabs */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50 leading-tight text-balance">
            വ്യാകരണ സഹായി — സ്വറഫും നഹ്‌വും (Sarf &amp; Nahw)
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>ക്രിയാരൂപങ്ങൾ (الْأَفْعَال)</span>
            <span aria-hidden="true">·</span>
            <span>ക്രിയാവിഭാഗങ്ങൾ (الصَّرْف)</span>
            <span aria-hidden="true">·</span>
            <span>വാക്യഘടന (النَّحْو)</span>
            <span aria-hidden="true">·</span>
            <span>അവ്യയങ്ങളും സർവ്വനാമങ്ങളും</span>
          </p>
        </div>

        {/* Top Grammar Sub-Tabs */}
        <div
          role="tablist"
          aria-label="വ്യാകരണ വിഭാഗങ്ങൾ"
          className="grid grid-cols-2 lg:grid-cols-5 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'verbs'}
            data-testid="grammar-subtab-verbs"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubTab('verbs');
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 text-center ${
              subTab === 'verbs'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0 text-[#4AA802] dark:text-emerald-400" aria-hidden="true" />
            <span className="leading-snug">ക്രിയാരൂപങ്ങൾ (Verbs)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'sarf'}
            data-testid="grammar-subtab-sarf"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubTab('sarf');
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 text-center ${
              subTab === 'sarf'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#059669] dark:text-emerald-400 leading-none shrink-0">
              صَرْف
            </span>
            <span className="leading-snug">ക്രിയാവിഭാഗങ്ങൾ (Sarf Patterns)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'nahw'}
            data-testid="grammar-subtab-nahw"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubTab('nahw');
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 text-center ${
              subTab === 'nahw'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#BE123C] dark:text-rose-400 leading-none shrink-0">
              نَحْو
            </span>
            <span className="leading-snug">വാക്യഘടന (Sentence Syntax)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'prepositions'}
            data-testid="grammar-subtab-prepositions"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubTab('prepositions');
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 text-center ${
              subTab === 'prepositions'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#0284C7] dark:text-sky-400 leading-none shrink-0">
              فِي
            </span>
            <span className="leading-snug">അവ്യയങ്ങളും സർവ്വനാമങ്ങളും</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'advanced'}
            data-testid="grammar-subtab-advanced"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubTab('advanced');
            }}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1.5 text-center col-span-2 lg:col-span-1 ${
              subTab === 'advanced'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#701A75] dark:text-fuchsia-400 leading-none shrink-0">
              إِعْرَاب
            </span>
            <span className="leading-snug">നൂതന വ്യാകരണം (U51–100)</span>
          </button>
        </div>
      </div>

      {subTab === 'verbs' ? (
        <>
          {/* Filter & Verb Selector Deck */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              {/* Unit Group Segmented Filter */}
              <div
                role="group"
                aria-label="യൂണിറ്റ് ഫിൽട്ടർ"
                className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl"
              >
                {UNIT_GROUPS.map((group) => {
                  const active = unitGroup === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setUnitGroup(group.id);
                      }}
                      className={`px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap text-center ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {group.labelMl}
                    </button>
                  );
                })}
              </div>

              {/* Search Input */}
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ക്രിയ തിരയുക (ഉദാ: പോകുക, ذهب)"
                  aria-label="ക്രിയ തിരയുക"
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#0284C7] focus:bg-white dark:focus:bg-slate-900 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="തിരയൽ മായ്ക്കുക"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Verb Selector Grid */}
            {filteredVerbs.length === 0 ? (
              <div className="py-8 text-center space-y-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  തിരയലിന് യോജിച്ച ക്രിയ കണ്ടെത്താനായില്ല.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setUnitGroup('all');
                  }}
                  className="text-xs font-extrabold text-[#0284C7] dark:text-sky-400 hover:underline"
                >
                  എല്ലാ ക്രിയകളും കാണിക്കുക
                </button>
              </div>
            ) : (
              <div
                role="listbox"
                aria-label="ക്രിയ തിരഞ്ഞെടുക്കുക"
                className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1"
              >
                {filteredVerbs.map((verb) => {
                  const selected = verb.id === activeVerb.id;
                  return (
                    <button
                      key={verb.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setSelectedVerbId(verb.id);
                        setActiveAudioKey(null);
                      }}
                      className={`min-h-[60px] px-3 py-2.5 rounded-xl border text-left transition-colors flex flex-col justify-between ${
                        selected
                          ? 'bg-[#F0FBE6] dark:bg-emerald-950/60 border-[#4AA802] dark:border-emerald-500 text-slate-900 dark:text-slate-50'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl font-bold leading-snug text-slate-900 dark:text-slate-50"
                        >
                          {verb.baseAr}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 font-latin tabular-nums shrink-0">
                          U{verb.unitNumbers[0]}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate mt-0.5">
                        {verb.meaningMl}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Verb Spotlight & Interactive Controls */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl transition-colors">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <span>മൂലാക്ഷരങ്ങൾ (Root):</span>
                    <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-slate-800 dark:text-slate-100">
                      {activeVerb.rootAr}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-latin tabular-nums">
                      യൂണിറ്റ് {activeVerb.unitNumbers.join(', ')}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3 flex-wrap">
                    <h2
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight"
                    >
                      {activeVerb.baseAr}
                    </h2>
                    <span className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                      {activeVerb.meaningMl}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-latin">
                      {activeVerb.baseTr} / {activeVerb.meaningEn}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    {activeVerb.patternNoteMl}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleSpeak(activeVerb.baseAr, `base-${activeVerb.id}`, 0.9)}
                  aria-label={`${activeVerb.baseAr} ഉച്ചാരണം കേൾക്കുക`}
                  className="btn-3d inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] hover:bg-[#0369A1] text-white font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>ഉച്ചാരണം കേൾക്കുക</span>
                </button>
              </div>

              {/* Derived Noun Forms 3-Box Summary Row (ഇസ്മുൽ ഫാഇൽ, മഫ്ഊൽ, മസ്ദർ) */}
              <div
                data-testid="derived-nouns-row"
                aria-label="നാമരൂപങ്ങൾ — ഇസ്മുൽ ഫാഇൽ, മഫ്ഊൽ, മസ്ദർ"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1"
              >
                {derivedItems.map((item) => {
                  const audioKey = `derived-${activeVerb.id}-${item.key}`;
                  const playing = activeAudioKey === audioKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSpeak(item.form.ar, audioKey, 0.9)}
                      aria-label={`${item.labelMl}: ${item.form.ar} (${item.form.ml}) കേൾക്കുക`}
                      className={`p-3 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1.5 ${
                        playing
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                          : 'bg-slate-50/80 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-extrabold ${item.tone}`}>
                          {item.labelMl}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xs font-bold text-slate-500 dark:text-slate-400"
                        >
                          {item.labelAr}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl font-bold text-slate-900 dark:text-slate-50 leading-snug"
                        >
                          {item.form.ar}
                        </span>
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${
                            playing ? 'text-[#0284C7] dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate">
                          {item.form.ml}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                          {item.form.tr}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Controls Row: Tense Focus + Future Marker + Passive + Affix + Dual */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {/* Tense Filter */}
                <div
                  role="group"
                  aria-label="കാലം തിരഞ്ഞെടുക്കുക"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-x-auto max-w-full"
                >
                  {TENSE_FILTERS.map((tf) => {
                    const active = tenseFilter === tf.id;
                    return (
                      <button
                        key={tf.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          setTenseFilter(tf.id);
                        }}
                        className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {tf.labelMl}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Future Prefix Toggle (سَـ vs سَوْفَ) */}
                  <div
                    role="group"
                    aria-label="ഭാവികാല സൂചകം"
                    className="inline-flex items-center gap-1 p-1 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-xl"
                  >
                    <button
                      type="button"
                      aria-pressed={futureMarker === 'sa'}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setFutureMarker('sa');
                      }}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap ${
                        futureMarker === 'sa'
                          ? 'bg-[#0284C7] text-white'
                          : 'text-[#0369A1] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                      }`}
                    >
                      <span className="font-arabic text-sm">سَـ</span> സമീപം
                    </button>
                    <button
                      type="button"
                      aria-pressed={futureMarker === 'sawfa'}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setFutureMarker('sawfa');
                      }}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap ${
                        futureMarker === 'sawfa'
                          ? 'bg-[#0284C7] text-white'
                          : 'text-[#0369A1] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60'
                      }`}
                    >
                      <span className="font-arabic text-sm">سَوْفَ</span> ദീർഘം
                    </button>
                  </div>

                  {/* Passive Voice Tense Toggle (فُعِلَ vs يُفْعَلُ) */}
                  <div
                    role="group"
                    aria-label="കർമ്മണി കാലം"
                    className="inline-flex items-center gap-1 p-1 bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800 rounded-xl"
                  >
                    <button
                      type="button"
                      aria-pressed={passiveTense === 'past'}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setPassiveTense('past');
                      }}
                      className={`px-2.5 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap ${
                        passiveTense === 'past'
                          ? 'bg-[#6D28D9] text-white'
                          : 'text-[#5B21B6] dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60'
                      }`}
                    >
                      <span className="font-arabic text-sm">فُعِلَ</span> ഭൂതം
                    </button>
                    <button
                      type="button"
                      aria-pressed={passiveTense === 'present'}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setPassiveTense('present');
                      }}
                      className={`px-2.5 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap ${
                        passiveTense === 'present'
                          ? 'bg-[#6D28D9] text-white'
                          : 'text-[#5B21B6] dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/60'
                      }`}
                    >
                      <span className="font-arabic text-sm">يُفْعَلُ</span> വർത്തമാനം
                    </button>
                  </div>

                  {/* Affix Color-Coding Toggle */}
                  <button
                    type="button"
                    aria-pressed={highlightAffixes}
                    onClick={() => {
                      playTone('tap', soundEnabled);
                      setHighlightAffixes((v) => !v);
                    }}
                    className={`px-3 py-2 text-xs font-extrabold rounded-xl border transition-colors whitespace-nowrap ${
                      highlightAffixes
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    പ്രത്യയ അടയാളം: {highlightAffixes ? 'ഓൺ' : 'ഓഫ്'}
                  </button>

                  {/* Dual (المُثَنَّى) Rows Toggle */}
                  <button
                    type="button"
                    aria-pressed={showDual}
                    data-testid="grammar-dual-toggle"
                    onClick={() => {
                      playTone('tap', soundEnabled);
                      setShowDual((v) => !v);
                    }}
                    className={`px-3 py-2 text-xs font-extrabold rounded-xl border transition-colors whitespace-nowrap ${
                      showDual
                        ? 'bg-[#059669] dark:bg-emerald-500 text-white dark:text-slate-950 border-[#059669] dark:border-emerald-500'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    ദ്വിവചനം (Dual): {showDual ? 'ഓൺ' : 'ഓഫ്'}
                  </button>
                </div>
              </div>
            </div>

            {/* CSS GRID CONJUGATION MATRIX (Focal Anchor) */}
            <div className="overflow-x-auto">
              <div
                data-testid="conjugation-grid"
                className={`${isAllColumns ? 'min-w-[660px]' : 'min-w-[380px]'} divide-y divide-slate-200 dark:divide-slate-800`}
              >
                {/* Matrix Header Row */}
                <div
                  className={`grid bg-slate-50 dark:bg-slate-800/80 text-xs font-extrabold text-slate-700 dark:text-slate-200 ${
                    isAllColumns
                      ? 'grid-cols-[92px_repeat(5,minmax(114px,1fr))]'
                      : 'grid-cols-[176px_minmax(0,1fr)]'
                  }`}
                >
                  <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} border-r border-slate-200 dark:border-slate-800 flex flex-col justify-center`}>
                    <div className={isAllColumns ? 'text-[11px] leading-tight' : ''}>സർവ്വനാമം</div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 font-latin">
                      Pronoun
                    </div>
                  </div>

                  {visibleTenses.includes('past') && (
                    <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 bg-amber-50/50 dark:bg-amber-950/30`}>
                      <div className="text-[#92400E] dark:text-amber-300 text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                        ഭൂതകാലം
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          Past
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#B45309] dark:text-amber-400 shrink-0">
                          الْمَاضِي
                        </span>
                      </div>
                    </div>
                  )}

                  {visibleTenses.includes('present') && (
                    <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 bg-emerald-50/50 dark:bg-emerald-950/30`}>
                      <div className="text-[#065F46] dark:text-emerald-300 text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                        വർത്തമാനം
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          Present
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#059669] dark:text-emerald-400 shrink-0">
                          الْمُضَارِع
                        </span>
                      </div>
                    </div>
                  )}

                  {visibleTenses.includes('future') && (
                    <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 bg-sky-50/50 dark:bg-sky-950/30`}>
                      <div className="text-[#075985] dark:text-sky-300 text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                        ഭാവികാലം
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {futureMarker === 'sawfa' ? 'سَوْفَ' : 'سَـ'}
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#0284C7] dark:text-sky-400 shrink-0">
                          الْمُسْتَقْبَل
                        </span>
                      </div>
                    </div>
                  )}

                  {visibleTenses.includes('imperative') && (
                    <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 bg-rose-50/50 dark:bg-rose-950/30`}>
                      <div className="text-[#9F1239] dark:text-rose-300 text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                        ആജ്ഞ
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          Imperative
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#BE123C] dark:text-rose-400 shrink-0">
                          الْأَمْر
                        </span>
                      </div>
                    </div>
                  )}

                  {visibleTenses.includes('passive') && (
                    <div className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3'} bg-violet-50/50 dark:bg-violet-950/30`}>
                      <div className="text-[#5B21B6] dark:text-violet-300 text-[11px] sm:text-xs leading-tight whitespace-nowrap">
                        കർമ്മണി
                      </div>
                      <div className="flex items-baseline justify-between gap-1 mt-0.5">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {passiveTense === 'present' ? 'يُفْعَلُ' : 'فُعِلَ'}
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#6D28D9] dark:text-violet-400 shrink-0">
                          الْمَجْهُول
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 7 Standard Pronoun Rows (+ 2 Optional Dual Rows) */}
                {visiblePronouns.map((pronoun) => {
                  const isDualRow = pronoun.key === 'antuma' || pronoun.key === 'huma';
                  const row = getVerbPronounRow(activeVerb, pronoun.key);
                  const futureForm = buildFutureConjugation(row, futureMarker);
                  const imperativeForm = getImperativeConjugation(activeVerb, pronoun.key);
                  const passiveForm = buildPassiveConjugation(activeVerb, pronoun.key, passiveTense);
                  const isRowFocused = activePronoun === pronoun.key;

                  const allCells: {
                    tense: VerbTenseKey;
                    form: ConjugationForm | null;
                    affixHint: string;
                  }[] = [
                    { tense: 'past', form: row.past, affixHint: pronoun.pastAffix },
                    { tense: 'present', form: row.present, affixHint: pronoun.presentAffix },
                    {
                      tense: 'future',
                      form: futureForm,
                      affixHint:
                        futureMarker === 'sawfa'
                          ? 'سَوْفَ + ' + pronoun.presentAffix
                          : 'سَـ + ' + pronoun.presentAffix,
                    },
                    {
                      tense: 'imperative',
                      form: imperativeForm,
                      affixHint: pronoun.imperativeAffix ?? '',
                    },
                    {
                      tense: 'passive',
                      form: passiveForm,
                      affixHint:
                        passiveTense === 'present'
                          ? pronoun.passivePresentAffix
                          : pronoun.passivePastAffix,
                    },
                  ];
                  const cells = allCells.filter((c) => visibleTenses.includes(c.tense));

                  return (
                    <div
                      key={pronoun.key}
                      data-dual-row={isDualRow ? 'true' : undefined}
                      className={`grid transition-colors ${
                        isRowFocused
                          ? 'bg-slate-50/90 dark:bg-slate-800/60'
                          : isDualRow
                            ? 'bg-emerald-50/25 dark:bg-emerald-950/20'
                            : 'bg-white dark:bg-slate-900'
                      } ${
                        isAllColumns
                          ? 'grid-cols-[92px_repeat(5,minmax(114px,1fr))]'
                          : 'grid-cols-[176px_minmax(0,1fr)]'
                      }`}
                    >
                      {/* Pronoun Label Cell */}
                      <button
                        type="button"
                        onClick={() => {
                          setActivePronoun((prev) => (prev === pronoun.key ? null : pronoun.key));
                          handleSpeak(pronoun.ar, `pronoun-${pronoun.key}`, 0.9);
                        }}
                        aria-label={`${pronoun.ar} (${pronoun.ml}) കേൾക്കുക`}
                        className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3.5'} border-r border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-[#0284C7] transition-colors flex flex-col justify-center min-w-0`}
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span
                            dir="rtl"
                            lang="ar"
                            className={`font-arabic ${isAllColumns ? 'text-base' : 'text-xl'} font-bold text-slate-900 dark:text-slate-50 leading-snug`}
                          >
                            {pronoun.ar}
                          </span>
                          {!isAllColumns && (
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 font-latin truncate">
                              {pronoun.en}
                            </span>
                          )}
                        </div>
                        <div className={`${isAllColumns ? 'text-[11px]' : 'text-xs'} font-extrabold text-slate-700 dark:text-slate-200 mt-0.5 leading-snug`}>
                          {pronoun.ml}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {isDualRow ? `${pronoun.tr} · ദ്വിവചനം` : pronoun.tr}
                        </div>
                      </button>

                      {/* Conjugation Cells */}
                      {cells.map(({ tense, form, affixHint }) => {
                        if (!form) {
                          return (
                            <div
                              key={tense}
                              className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3.5'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 bg-slate-50/40 dark:bg-slate-950/40 flex flex-col justify-center items-start gap-0.5 text-slate-400 dark:text-slate-500 min-w-0`}
                            >
                              <span className="text-base font-bold leading-none" aria-hidden="true">
                                —
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 leading-snug">
                                2-ാം പുരുഷന് മാത്രം
                              </span>
                            </div>
                          );
                        }

                        const modeSuffix =
                          tense === 'future'
                            ? futureMarker
                            : tense === 'passive'
                              ? passiveTense
                              : 'std';
                        const cellAudioKey = `${activeVerb.id}-${pronoun.key}-${tense}-${modeSuffix}`;
                        const isActiveAudio = activeAudioKey === cellAudioKey;
                        const activeBorderBg =
                          tense === 'past'
                            ? 'bg-amber-50/90 dark:bg-amber-950/40 ring-1 ring-inset ring-amber-300 dark:ring-amber-700'
                            : tense === 'present'
                              ? 'bg-emerald-50/90 dark:bg-emerald-950/40 ring-1 ring-inset ring-emerald-300 dark:ring-emerald-700'
                              : tense === 'imperative'
                                ? 'bg-rose-50/90 dark:bg-rose-950/40 ring-1 ring-inset ring-rose-300 dark:ring-rose-700'
                                : tense === 'passive'
                                  ? 'bg-violet-50/90 dark:bg-violet-950/40 ring-1 ring-inset ring-violet-300 dark:ring-violet-700'
                                  : 'bg-sky-50/90 dark:bg-sky-950/40 ring-1 ring-inset ring-sky-300 dark:ring-sky-700';

                        return (
                          <button
                            key={tense}
                            type="button"
                            onClick={() => {
                              setActivePronoun(pronoun.key);
                              handleSpeak(form.ar, cellAudioKey, 0.92);
                            }}
                            aria-label={`${pronoun.ml} ${tense}: ${form.ar} (${form.ml}) കേൾക്കുക`}
                            className={`${isAllColumns ? 'px-2 py-2.5' : 'px-4 py-3.5'} border-r border-slate-200 dark:border-slate-800 last:border-r-0 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70 focus-visible:outline-2 focus-visible:outline-[#0284C7] flex flex-col justify-between gap-1 min-w-0 ${
                              isActiveAudio ? activeBorderBg : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <span
                                dir="rtl"
                                lang="ar"
                                className={`font-arabic ${isAllColumns ? 'text-[19px]' : 'text-2xl'} font-bold leading-snug`}
                              >
                                {renderArabicWithAffixes(form, tense)}
                              </span>
                              <Volume2
                                className={`w-3.5 h-3.5 mt-1 shrink-0 ${
                                  isActiveAudio ? 'text-[#0284C7] dark:text-sky-400' : 'text-slate-300 dark:text-slate-600'
                                }`}
                                aria-hidden="true"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200 leading-snug line-clamp-2">
                                {form.ml}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-1 mt-0.5">
                                <span className="truncate">{form.tr}</span>
                                {highlightAffixes &&
                                  affixHint &&
                                  (/[\u0600-\u06FF]/.test(affixHint) ? (
                                    <span
                                      dir="rtl"
                                      lang="ar"
                                      className="font-arabic text-[11px] font-bold text-slate-500 dark:text-slate-400 shrink-0"
                                    >
                                      {affixHint}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                                      {affixHint}
                                    </span>
                                  ))}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Imperative (الْأَمْر) & Prohibition (النَّهْي — Don't...) Side-by-Side Pattern Card */}
            <div
              data-testid="prohibition-pattern-strip"
              className="border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5 bg-white dark:bg-slate-900"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Imperative Summary */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#9F1239] dark:text-rose-300">
                      ആജ്ഞാരൂപം · Imperative
                    </div>
                    <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-slate-800 dark:text-slate-200">
                      الْأَمْر
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { k: 'anta', label: 'أَنْتَ · പു.', form: activeVerb.imperative.anta },
                      { k: 'anti', label: 'أَنْتِ · സ്ത്രീ.', form: activeVerb.imperative.anti },
                      { k: 'antuma', label: 'أَنْتُمَا · രണ്ടുപേർ', form: activeVerb.imperative.antuma },
                    ].map((entry) => {
                      const key = `imp-${activeVerb.id}-${entry.k}`;
                      const playing = activeAudioKey === key;
                      return (
                        <button
                          key={entry.k}
                          type="button"
                          onClick={() => handleSpeak(entry.form.ar, key, 0.9)}
                          className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1 ${
                            playing
                              ? 'bg-rose-50 dark:bg-rose-950/50 border-[#BE123C] dark:border-rose-500'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                              {entry.label}
                            </span>
                            <Volume2 className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                          </div>
                          <div dir="rtl" lang="ar" className="font-arabic text-lg font-bold leading-snug">
                            {renderArabicWithAffixes(entry.form, 'imperative')}
                          </div>
                          <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200 leading-tight">
                            {entry.form.ml}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {entry.form.tr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prohibition Pattern (النَّهْي — لَا + Jussive) */}
                <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3.5 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#9F1239] dark:text-rose-300">
                      നിരോധനരൂപം (لَا + ജസ്മ്) · Prohibition
                    </div>
                    <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold text-[#BE123C] dark:text-rose-300">
                      النَّهْي
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { k: 'anta', label: 'أَنْتَ · പു.', form: activeVerb.prohibition.anta },
                      { k: 'anti', label: 'أَنْتِ · സ്ത്രീ.', form: activeVerb.prohibition.anti },
                      { k: 'antum', label: 'أَنْتُمْ · നിങ്ങൾ', form: activeVerb.prohibition.antum },
                    ].map((entry) => {
                      const key = `proh-${activeVerb.id}-${entry.k}`;
                      const playing = activeAudioKey === key;
                      return (
                        <button
                          key={entry.k}
                          type="button"
                          onClick={() => handleSpeak(entry.form.ar, key, 0.9)}
                          className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1 ${
                            playing
                              ? 'bg-rose-100/80 dark:bg-rose-950/70 border-[#BE123C] dark:border-rose-500'
                              : 'bg-white dark:bg-slate-900 border-rose-200/70 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                              {entry.label}
                            </span>
                            <Volume2 className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                          </div>
                          <div dir="rtl" lang="ar" className="font-arabic text-lg font-bold leading-snug">
                            {renderArabicWithAffixes(entry.form, 'prohibition')}
                          </div>
                          <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200 leading-tight">
                            {entry.form.ml}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {entry.form.tr}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Live 5-Form Example Sentence Strip */}
            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  ഉദാഹരണ വാക്യങ്ങൾ — {activeVerb.meaningMl} ({activeVerb.baseAr})
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  കേൾക്കാൻ വാക്യത്തിൽ തൊടുക
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  {
                    key: 'past' as VerbTenseKey,
                    label: 'ഭൂതകാലം · Past',
                    tone: 'text-[#92400E] dark:text-amber-300',
                    ex: activeVerb.examples.past,
                  },
                  {
                    key: 'present' as VerbTenseKey,
                    label: 'വർത്തമാനകാലം · Present',
                    tone: 'text-[#065F46] dark:text-emerald-300',
                    ex: activeVerb.examples.present,
                  },
                  {
                    key: 'future' as VerbTenseKey,
                    label: futureMarker === 'sawfa' ? 'ഭാവികാലം · سَوْفَ' : 'ഭാവികാലം · سَـ',
                    tone: 'text-[#075985] dark:text-sky-300',
                    ex: activeFutureExample,
                  },
                  {
                    key: 'imperative' as VerbTenseKey,
                    label: 'ആജ്ഞാരൂപം · Imperative',
                    tone: 'text-[#9F1239] dark:text-rose-300',
                    ex: activeVerb.examples.imperative,
                  },
                  {
                    key: 'passive' as VerbTenseKey,
                    label:
                      passiveTense === 'present'
                        ? 'കർമ്മണി · يُفْعَلُ (വർത്തമാനം)'
                        : 'കർമ്മണി · فُعِلَ (ഭൂതം)',
                    tone: 'text-[#5B21B6] dark:text-violet-300',
                    ex: activePassiveExample,
                  },
                ].map((item) => {
                  const exKey = `ex-${activeVerb.id}-${item.key}-${futureMarker}-${passiveTense}`;
                  const playing = activeAudioKey === exKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSpeak(item.ex.ar, exKey, 0.92)}
                      className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                        playing
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-extrabold ${item.tone}`}>
                          {item.label}
                        </span>
                        <Volume2 className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
                      </div>
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-50 leading-relaxed"
                      >
                        {item.ex.ar}
                      </div>
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.ex.ml}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.ex.tr}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tense, Imperative, Prohibition & Voice Formula Reference Grid */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-50">
                കാല-പ്രയോഗ നിയമങ്ങളും നിരോധനരൂപങ്ങളും
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tense, Imperative, Prohibition &amp; Passive
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {formulaCards.map((entry) => {
                if (entry.kind === 'prohibition') {
                  const rule = entry.card;
                  return (
                    <div
                      key={rule.key}
                      className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/70 rounded-2xl p-4 space-y-2.5 flex flex-col justify-between transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="text-sm font-extrabold text-[#9F1239] dark:text-rose-300">
                            {rule.titleMl} · {rule.titleEn}
                          </div>
                          <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#BE123C] dark:text-rose-300">
                            {rule.titleAr}
                          </span>
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50 py-1.5 border-y border-slate-100 dark:border-slate-800"
                        >
                          {rule.markerSummaryAr}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {rule.formulaMl}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50"
                        >
                          {rule.exampleSummaryAr}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {rule.exampleSummaryMl}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 font-latin">
                          {rule.unitsLabel}
                        </div>
                      </div>
                    </div>
                  );
                }

                const rule = entry.card;
                const headerTone =
                  rule.key === 'past'
                    ? 'text-[#92400E] dark:text-amber-300'
                    : rule.key === 'present'
                      ? 'text-[#065F46] dark:text-emerald-300'
                      : rule.key === 'imperative'
                        ? 'text-[#9F1239] dark:text-rose-300'
                        : rule.key === 'passive'
                          ? 'text-[#5B21B6] dark:text-violet-300'
                          : 'text-[#075985] dark:text-sky-300';
                return (
                  <div
                    key={rule.key}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5 flex flex-col justify-between transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className={`text-sm font-extrabold ${headerTone}`}>
                          {rule.titleMl} · {rule.titleEn}
                        </div>
                        <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-slate-800 dark:text-slate-200">
                          {rule.titleAr}
                        </span>
                      </div>
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50 py-1.5 border-y border-slate-100 dark:border-slate-800"
                      >
                        {rule.markerSummaryAr}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{rule.formulaMl}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50"
                      >
                        {rule.negationAr}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        {rule.negationMl}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500 font-latin">{rule.unitsLabel}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Verb Curriculum Mastery Bars */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-50">
                  ക്രിയ-വ്യാകരണ യൂണിറ്റ് പുരോഗതി
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ഭൂത, വർത്തമാന, ഭാവി, കർമ്മണി, നസ്ബ്, ജസ്മ് യൂണിറ്റുകളിലെ നിങ്ങളുടെ പുരോഗതി
                </p>
              </div>
              <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300 font-latin tabular-nums">
                {verbMasteryRows.reduce((sum, r) => sum + r.completedCount, 0)} /{' '}
                {verbMasteryRows.reduce((sum, r) => sum + r.totalCount, 0)} ഘട്ടങ്ങൾ
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {verbMasteryRows.map((row) => (
                <div key={row.unitId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate">
                      <span className="font-extrabold text-slate-900 dark:text-slate-100 font-latin tabular-nums">
                        യൂണിറ്റ് {row.unitNumber}
                      </span>
                      <span className="text-slate-400 dark:text-slate-600 mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{row.shortTitleMl}</span>
                    </div>
                    <span className="font-extrabold text-slate-700 dark:text-slate-300 font-latin tabular-nums shrink-0">
                      {row.completedCount}/{row.totalCount} ({row.percent}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#4AA802] rounded-full transition-all duration-300"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5-Question Quick Verb Drill Launch Card */}
          <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300">
                തിരഞ്ഞെടുത്ത ക്രിയ: <span dir="rtl" lang="ar" className="font-arabic text-base mx-1">{activeVerb.baseAr}</span> ({activeVerb.meaningMl})
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-50">
                5 ചോദ്യങ്ങളുള്ള ക്രിയാരൂപ ദ്രുത പരിശീലനം (+10 XP)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                ഭൂത-വർത്തമാനകാലം, ഭാവി ശ്രവണം, നിരോധനരൂപം, വാക്യപൂരണം, നാമരൂപങ്ങൾ എന്നിവ ഉടൻ പരിശീലിക്കാം.
              </p>
            </div>
            <button
              type="button"
              data-testid="grammar-quick-drill-btn"
              onClick={() => {
                playTone('tap', soundEnabled);
                onStartVerbDrill?.(activeVerb);
              }}
              className="btn-3d inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#58CC02] border-b-4 border-[#46A302] hover:bg-[#4EB702] text-white font-extrabold text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>⚡ ഈ ക്രിയ പരിശീലിക്കാം (5-Question Quick Drill)</span>
            </button>
          </div>
        </>
      ) : subTab === 'sarf' ? (
        <GrammarSarfPatternsPanel
          soundEnabled={soundEnabled}
          activeAudioKey={activeAudioKey}
          onSpeak={handleSpeak}
        />
      ) : subTab === 'nahw' ? (
        <GrammarSentenceSyntaxPanel
          activeAudioKey={activeAudioKey}
          onSpeak={handleSpeak}
        />
      ) : subTab === 'advanced' ? (
        /* SUB-TAB 5: UNCOVERED ADVANCED GRAMMAR CARDS (UNITS 51–100) */
        <div data-testid="grammar-advanced-u51-98-panel" className="space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
              നൂതന അറബി വ്യാകരണ സൂത്രവാക്യങ്ങൾ — യൂണിറ്റ് 51–100 ({ALL_ADVANCED_GRAMMAR_CARDS.length})
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              യൂണിറ്റ് 1–50-ൽ ഇല്ലാത്ത 50 ഉന്നത നഹ്‌വ്, സ്വറഫ്, ബലാഗ, ശബ്ദശാസ്ത്രം, ഇംലാഅ്, അറൂള് &amp; പാഠ്യശാസ്ത്ര വിഷയങ്ങൾ: മഫ്ഊലുകൾ, ഹർഫുൽ ജർ, ഉപവാക്യ ഇഅ്റാബ്, അഞ്ച് നാമങ്ങൾ, പ്രശംസ/ആക്ഷേപം, മുശ്തഖ്ഖുകൾ, നിസ്ബ &amp; തസ്ഗീർ, നൂനുത്തൗകീദ്, സൂക്ഷ്മ അവ്യയങ്ങൾ, സബബി വിശേഷണം, മസ്ദർ മുഅവ്വൽ &amp; ഇന്ന ഹംസ, ഇഅ്‌ലാൽ-ഇബ്ദാൽ, «മാ» വിഭാഗങ്ങളും ആരംഭ ക്രിയകളും, ഉന്നത ബലാഗ, നുദ്ബ-ഇസ്തിഗാസ-തർഖീം &amp; ഇംലാഅ്, മസീദ് ക്രിയാവസ്‌നുകൾ, ചിഹ്നനവും വഖ്ഫും ഇൽമുൽ മആനിയും, തകർന്ന ബഹുവചനങ്ങളും നഹ്‌തും തഅ്‌രീബും, ശർത്ത്വ്-ഫാഉൽ ജസാഉം ജവാബുത്ത്വലബും, മുബ്തദഅ്-ഖബർ സൂക്ഷ്മ നിയമങ്ങളും, ഇൽമുൽ അറൂളും ഖാഫിയയും, അൽ-ഫുറൂഖുൽ ലുഗവിയ്യ-മുശ്തറക്-അള്ദാദ്, ളമീറുൽ ഫസ്‌ൽ-ശഅ്ൻ-നൂനുൽ വിഖായ-ഇസ്മുത്തഫ്ളീൽ, അധിക ജാർ അവ്യയങ്ങളും ഉന്നത ബദീഉം, ഇൽതിഖാഉസ്സാകിനൈനും ഇദ്ഗാം-ഇഫ്കാകും, മഅ്‌നവിയ്യ-ലഫ്ളിയ്യ ഇളാഫത്തും യാഉൽ മുതകല്ലിമും, ഫസ്വാഹത്ത് ന്യൂനതകളും മുഖ്തളൽ ഹാലും അറബി ഗദ്യശൈലികളും, നൂൻ-മീം സാകിന &amp; തൻവീൻ-മദ്ദ് ശബ്ദനിയമങ്ങൾ, ക്രമസംഖ്യകളും സംഖ്യാ കിനായകളും ജാർ അക്ഷര സൂക്ഷ്മതകളും, പാഠ്യബന്ധകങ്ങളും ഇസ്തിദ്‌റാക്ക്-തഫ്‌സീൽ-ഇജ്‌മാൽ &amp; ടെക്സ്റ്റ് കൊഹീഷനും, മഖാരിജുൽ ഹുറൂഫും തഫ്ഖീം-തർഖീഖ്-റാ-ഖൽഖല നിയമങ്ങളും, അപൂർവ്വ മുബാലഗ വസ്‌നുകളും ഇസ്മുൽ മസ്ദറും സമാഈ മസ്ദർ അർത്ഥങ്ങളും, ജാമിദ്/നൂന-രൂപമാറ്റ ക്രിയകളും ഹൃദയക്രിയകളിലെ ഇൽഗാഅ്-തഅ്‌ലീഖും അൽ-ഉസ്‌ലൂബുൽ ഹകീമും തജാഹുലുൽ ആരിഫും, മീസാന്റെ സ്വർഫും ഖൽബ് മകാനിയും അറബി നിഘണ്ടു തിരച്ചിലും ഇശ്തിഖാഖുൽ അക്ബറും, ശർത്ത്വ്-ചോദ്യനാമ ഇഅ്‌റാബും അർള്-തഹ്ളീള്-ജവാബ് അവ്യയങ്ങളും, തജ്‌രീദ്-ലഫ്ഫ് നശ്ർ-മുശാകല-ഇർസ്വാദ്-തള്മീനും ഖത്വ്‌ഉന്നഅ്തും ശബ്ദനാമങ്ങളും ഹികായയും, സൂക്ഷ്മ അർത്ഥ അവ്യയങ്ങളും (بَلْ / لٰكِنْ / أَمْ / حَتَّى / مُنْذُ / إِذْ), മസ്ദറിന്റെ ക്രിയാപ്രവർത്തനവും ക്രിയാ സ്ത്രീലിംഗീകരണവും നായിബ് മഫ്ഊൽ മുത്‌ലഖും ഇസ്മുൽ അഫ്ആലും, സംയുക്ത നാമങ്ങളും (الْمُرَكَّبُ الْمَزْجِيُّ) തൻവീനിന്റെ 4 വിഭാഗങ്ങളും മഖ്സ്വൂർ-മൻഖൂസ്വ്-മംദൂദ് ദ്വിവചന-ബഹുവചനവും അന്തർലീന ഇഅ്‌റാബും, അലങ്കാര ഇൽതിഫാത്തും كِلَا/كِلْتَا തൗകീദും മൂന്ന് ബദലുകളും, അഞ്ച് സൂക്ഷ്മ മുശ്തഖ്ഖുകളും (സ്വിഫത്തുൽ മുശബ്ബഹ, ഇസ്മുൽ ആല, സമാൻ-മകാൻ, മർറ-ഹൈഅ), لَوْلَا / أَمَّا / مَهْمَا / حَيْثُمَا ശർത്ത് ഘടനകളും, അൽ-ഖസ്‌റ് വൽ-ഹസ്‌റ് (إِنَّمَا · مَا...إِلَّا · التَّقْدِيمُ · الْعَطْفُ), അൽ-ഇശ്തിഗാലും അത്തനാസുഉം (الِاشْتِغَالُ وَالتَّنَازُعُ), ഖബർ-ഇൻശാഅ് ആലങ്കാരിക ഉദ്ദേശ്യങ്ങളും (الْأَغْرَاضُ الْبَلَاغِيَّةُ لِلْخَبَرِ وَالْإِنْشَاءِ), സ്വറഫ്-അർത്ഥസൂക്ഷ്മതകളും (الْفُرُوقُ الدَّلَالِيَّةُ بَيْنَ الصِّيَغِ الصَّرْفِيَّةِ), നൂതന യുക്തിസംയോജകങ്ങളും ഇഅ്‌റാബും (أَدَوَاتُ الرَّبْطِ الْمَنْطِقِيِّ), ഉന്നത ഭാഷാ-തദ്ഖീഖും തഹ്‌ദീർ-ഇഗ്‌റാഅ്-ഇഖ്തിസ്വാസ്വ്-മുത്വാബഖയും, പ്രായോഗിക ഇൽതിഫാത്ത്-തള്‌മീൻ-ഈജാസ്-ഇത്വ്നാബ്-പ്രാരംഭ-ഉപസംഹാര ബലാഗയും, 100-യൂണിറ്റ് ഗ്രാൻഡ് ഫിനാലെ നഹ്‌വ് + സ്വറഫ് + ബലാഗ ത്രിസ്തംഭ സമന്വയവും.
            </p>
          </div>

          {ALL_ADVANCED_GRAMMAR_CARDS.map((card) => (
            <article
              key={card.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="space-y-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 text-[11px] font-extrabold font-latin">
                    UNIT {card.unitNumber}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
                    {card.titleMl}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {card.summaryMl}
                  </p>
                </div>
                <div
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-xl sm:text-2xl font-bold text-[#0369A1] dark:text-sky-300 text-right shrink-0"
                >
                  {card.titleAr}
                </div>
              </div>

              {/* Vocalized Formula Strip */}
              <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 px-4 py-3 space-y-1">
                <div className="text-[11px] font-extrabold text-[#0369A1] dark:text-sky-300">
                  വ്യാകരണ സൂത്രവാക്യം · {card.badgeMl}
                </div>
                <div
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 text-right leading-relaxed"
                >
                  {card.formulaAr}
                </div>
                {card.formulaMl && (
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {card.formulaMl}
                  </div>
                )}
              </div>

              {/* Common Trap Warning */}
              <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
                ⚠️ ശ്രദ്ധിക്കുക: {card.trapWarningMl}
              </div>

              {/* Vocalized Examples with Audio */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {card.examples.map((ex, idx) => {
                  const exKey = `adv-gram-${card.id}-${idx}`;
                  const isPlaying = activeAudioKey === exKey;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSpeak(ex.ar, exKey, 0.92)}
                      className={`w-full rounded-xl border p-3.5 text-left transition space-y-1.5 ${
                        isPlaying
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                          : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-50 leading-relaxed flex-1 text-right"
                        >
                          {ex.ar}
                        </span>
                        <Volume2
                          className={`w-4 h-4 mt-1 shrink-0 ${
                            isPlaying ? 'text-[#0284C7] dark:text-sky-400 animate-pulse' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        {ex.ml}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ex.tr}
                      </div>
                      <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 pt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span dir="rtl" lang="ar" className="font-arabic text-sm font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70">
                          {ex.highlightAr}
                        </span>
                        <span>→ {ex.roleMl}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* SUB-TAB 4: PREPOSITIONS & ATTACHED PRONOUNS */
        <div data-testid="grammar-prepositions-panel" className="space-y-6">
          {/* Core Prepositions Section */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
                  അവ്യയങ്ങൾ — Prepositions (<span dir="rtl" lang="ar" className="font-arabic">حُرُوفُ الْجَرِّ</span>)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  അവ്യയത്തിന് ശേഷം വരുന്ന നാമത്തിന് അവസാനം കസ്റ് (ـِ / ജർ) വരുന്നു — ഉദാ: <span dir="rtl" lang="ar" className="font-arabic font-bold text-slate-900 dark:text-slate-100">الْبَيْتُ → فِي الْبَيْتِ</span>. കേൾക്കാൻ കാർഡിൽ തൊടുക.
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                8 പ്രധാന അവ്യയങ്ങൾ
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GRAMMAR_PREPOSITIONS.map((prep) => {
                const wordKey = `prep-word-${prep.id}`;
                const exKey = `prep-ex-${prep.id}`;
                const exPlaying = activeAudioKey === exKey;
                return (
                  <div
                    key={prep.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-baseline gap-2.5">
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-2xl font-bold text-[#0284C7] dark:text-sky-400 leading-tight"
                          >
                            {prep.ar}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 dark:text-slate-50">
                            {prep.ml}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {prep.tr} · <span className="font-latin">{prep.en}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSpeak(prep.ar.replace(/ـ/g, ''), wordKey, 0.9)}
                        aria-label={`${prep.ar} (${prep.ml}) കേൾക്കുക`}
                        className={`p-2 rounded-lg border transition-colors shrink-0 ${
                          activeAudioKey === wordKey
                            ? 'bg-sky-50 dark:bg-sky-950/60 border-[#0284C7] text-[#0284C7] dark:text-sky-400'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-[#0284C7]'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {prep.usageMl}
                    </p>

                    <button
                      type="button"
                      onClick={() => handleSpeak(prep.exampleAr, exKey, 0.9)}
                      aria-label={`ഉദാഹരണം കേൾക്കുക: ${prep.exampleAr}`}
                      className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1 ${
                        exPlaying
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-50 leading-relaxed"
                        >
                          {prep.exampleAr}
                        </span>
                        <Volume2
                          className={`w-3.5 h-3.5 mt-1 shrink-0 ${
                            exPlaying ? 'text-[#0284C7] dark:text-sky-400' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {prep.exampleMl}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {prep.exampleTr}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Attached Possessive Pronouns Section */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
                  ചേർത്തുപയോഗിക്കുന്ന സർവ്വനാമങ്ങൾ — Attached Pronouns (<span dir="rtl" lang="ar" className="font-arabic">الضَّمَائِرُ الْمُتَّصِلَةُ</span>)
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  ഉടമസ്ഥത കാണിക്കാൻ നാമത്തിന്റെ അവസാനം <span dir="rtl" lang="ar" className="font-arabic font-bold">ـِي · ـكَ · ـكِ · ـهُ · ـهَا</span> ചേർക്കുന്നു.
                </p>
              </div>

              {/* Base Noun Switcher */}
              <div
                role="group"
                aria-label="നാമം തിരഞ്ഞെടുക്കുക"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0"
              >
                {ATTACHED_PRONOUN_NOUNS.map((noun) => {
                  const active = noun.id === selectedPronounNoun;
                  return (
                    <button
                      key={noun.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        setSelectedPronounNoun(noun.id);
                      }}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span dir="rtl" lang="ar" className="font-arabic text-sm mr-1">
                        {noun.baseAr}
                      </span>
                      {noun.meaningMl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              തിരഞ്ഞെടുത്ത നാമം:{' '}
              <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-slate-900 dark:text-slate-100 mx-1">
                {activeNounMeta.baseAr}
              </span>
              ({activeNounMeta.meaningMl} / {activeNounMeta.baseTr})
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {ATTACHED_PRONOUN_ROWS.map((row) => {
                const form = row.forms[selectedPronounNoun];
                const wordKey = `pron-word-${selectedPronounNoun}-${row.key}`;
                const exKey = `pron-ex-${selectedPronounNoun}-${row.key}`;
                const wordPlaying = activeAudioKey === wordKey;
                const exPlaying = activeAudioKey === exKey;

                return (
                  <div
                    key={row.key}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 space-y-2.5 flex flex-col justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => handleSpeak(form.ar, wordKey, 0.9)}
                      aria-label={`${form.ar} (${form.ml}) കേൾക്കുക`}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors space-y-1 ${
                        wordPlaying
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#4AA802] dark:border-emerald-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <span>
                          <span dir="rtl" lang="ar" className="font-arabic text-sm text-slate-800 dark:text-slate-200 mr-1">
                            {row.pronounAr}
                          </span>
                          →{' '}
                          <span dir="rtl" lang="ar" className="font-arabic text-sm text-[#059669] dark:text-emerald-400">
                            {row.suffixAr}
                          </span>
                        </span>
                        <Volume2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            wordPlaying ? 'text-[#059669] dark:text-emerald-400' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div dir="rtl" lang="ar" className="font-arabic text-2xl font-bold leading-snug">
                        <span className="text-slate-900 dark:text-slate-50">{form.stem}</span>
                        <span className="text-[#059669] dark:text-emerald-400">{form.suffix}</span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                          {form.ml}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {form.tr}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeak(form.exampleAr, exKey, 0.9)}
                      aria-label={`ഉദാഹരണം കേൾക്കുക: ${form.exampleAr}`}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors space-y-1 ${
                        exPlaying
                          ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50 leading-relaxed"
                        >
                          {form.exampleAr}
                        </span>
                        <Volume2
                          className={`w-3.5 h-3.5 mt-1 shrink-0 ${
                            exPlaying ? 'text-[#0284C7] dark:text-sky-400' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        {form.exampleMl}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {form.exampleTr}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
