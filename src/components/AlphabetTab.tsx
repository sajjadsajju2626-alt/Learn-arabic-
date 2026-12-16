import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Turtle, Volume2, X } from 'lucide-react';
import { ARABIC_ALPHABET } from '../data/curriculum';
import { UNITS_51_TO_55_VOCABULARY } from '../data/units51to55';
import { UNITS_56_TO_60_VOCABULARY } from '../data/units56to60';
import { UNITS_61_TO_65_VOCABULARY } from '../data/units61to65';
import { UNITS_66_TO_68_VOCABULARY } from '../data/units66to68';
import { UNITS_69_TO_71_VOCABULARY } from '../data/units69to71';
import { UNITS_72_TO_74_VOCABULARY } from '../data/units72to74';
import { UNITS_75_TO_77_VOCABULARY } from '../data/units75to77';
import { UNITS_78_TO_80_VOCABULARY } from '../data/units78to80';
import { UNITS_81_TO_83_VOCABULARY } from '../data/units81to83';
import { UNITS_84_TO_86_VOCABULARY } from '../data/units84to86';
import { UNITS_87_TO_89_VOCABULARY } from '../data/units87to89';
import { UNITS_90_TO_92_VOCABULARY } from '../data/units90to92';
import { UNITS_93_TO_95_VOCABULARY } from '../data/units93to95';
import { UNITS_96_TO_98_VOCABULARY } from '../data/units96to98';
import { UNITS_99_TO_100_VOCABULARY } from '../data/units99to100';
import type { ArabicLetter, VowelMode } from '../types/learning';
import { getLetterDisplay } from '../utils/learningEngine';
import {
  getArabicAudioState,
  playTone,
  preloadArabicAudioBatch,
  speakArabic,
  stopArabicAudio,
  subscribeArabicAudioState,
  type ArabicAudioState,
} from '../utils/audio';

interface AlphabetTabProps {
  soundEnabled: boolean;
}

type AlphabetSubView = 'letters' | 'vocab51to55';

const VOWEL_TABS: { id: VowelMode; label: string; sample: string; note: string }[] = [
  { id: 'base', label: 'അടിസ്ഥാനം', sample: 'ا ب ت', note: '28 അറബി അടിസ്ഥാന അക്ഷരങ്ങൾ' },
  { id: 'fatha', label: 'ഫത്ഹ് ( َ )', sample: 'بَ تَ', note: "മുകളിൽ വര — 'അ' ശബ്ദം" },
  { id: 'kasra', label: 'കസ്റ് ( ِ )', sample: 'بِ تِ', note: "താഴെ വര — 'ഇ' ശബ്ദം" },
  { id: 'damma', label: 'ളമ്മ് ( ُ )', sample: 'بُ تُ', note: "മുകളിൽ വാവ് രൂപം — 'ഉ' ശബ്ദം" },
  { id: 'tanween', label: 'തൻവീൻ ( ً )', sample: 'بًا تًا', note: "ഇരട്ട ഫത്ഹ് — 'അൻ' ശബ്ദം" },
];

const ALL_ADVANCED_VOCABULARY = [
  ...UNITS_51_TO_55_VOCABULARY,
  ...UNITS_56_TO_60_VOCABULARY,
  ...UNITS_61_TO_65_VOCABULARY,
  ...UNITS_66_TO_68_VOCABULARY,
  ...UNITS_69_TO_71_VOCABULARY,
  ...UNITS_72_TO_74_VOCABULARY,
  ...UNITS_75_TO_77_VOCABULARY,
  ...UNITS_78_TO_80_VOCABULARY,
  ...UNITS_81_TO_83_VOCABULARY,
  ...UNITS_84_TO_86_VOCABULARY,
  ...UNITS_87_TO_89_VOCABULARY,
  ...UNITS_90_TO_92_VOCABULARY,
  ...UNITS_93_TO_95_VOCABULARY,
  ...UNITS_96_TO_98_VOCABULARY,
  ...UNITS_99_TO_100_VOCABULARY,
];

const VOCAB_UNIT_FILTERS: { unit: number | 'all'; label: string }[] = [
  { unit: 'all', label: `എല്ലാം (${ALL_ADVANCED_VOCABULARY.length})` },
  { unit: 51, label: 'U51 കായികം' },
  { unit: 52, label: 'U52 കൃഷി & സമുദ്രം' },
  { unit: 53, label: 'U53 സിനിമ & നാടകം' },
  { unit: 54, label: 'U54 സന്നദ്ധസേവനം' },
  { unit: 55, label: 'U55 പുരാവസ്തു' },
  { unit: 56, label: 'U56 ഏവിയേഷൻ & സമുദ്രം' },
  { unit: 57, label: 'U57 കരകൗശലം & സുഗന്ധം' },
  { unit: 58, label: 'U58 സൈബർ & മാധ്യമം' },
  { unit: 59, label: 'U59 ഭൂവിജ്ഞാനീയം & ഊർജ്ജം' },
  { unit: 60, label: 'U60 വന്യജീവി & സസ്യശാസ്ത്രം' },
  { unit: 61, label: 'U61 കാലാവസ്ഥാ നിരീക്ഷണം' },
  { unit: 62, label: 'U62 വാച്ച് & ഇലക്ട്രോണിക്സ്' },
  { unit: 63, label: 'U63 ഭാഷാശാസ്ത്രം & വിവർത്തനം' },
  { unit: 64, label: 'U64 സ്മാർട്ട് നഗരങ്ങൾ' },
  { unit: 65, label: 'U65 റെയിൽവേ & ലോജിസ്റ്റിക്സ്' },
  { unit: 66, label: 'U66 ഡിജിറ്റൽ മാധ്യമം & പോഡ്‌കാസ്റ്റ്' },
  { unit: 67, label: 'U67 ഗവേഷണം & ലൈബ്രറികൾ' },
  { unit: 68, label: 'U68 ധനകാര്യം & സംരംഭകത്വം' },
  { unit: 69, label: 'U69 പൊതുഭരണം & ഇ-ഗവൺമെന്റ്' },
  { unit: 70, label: 'U70 ബയോടെക് & പ്രതിരോധ വൈദ്യം' },
  { unit: 71, label: 'U71 കവിത & വൃത്തശാസ്ത്രം' },
  { unit: 72, label: 'U72 പോഷകാഹാരം & ആരോഗ്യം' },
  { unit: 73, label: 'U73 AI നൈതികത & ക്വാണ്ടം' },
  { unit: 74, label: 'U74 ആഗോള വ്യാപാരം & ബൗദ്ധികാവകാശം' },
  { unit: 75, label: 'U75 പെരുമാറ്റ സാമ്പത്തികശാസ്ത്രം' },
  { unit: 76, label: 'U76 വാസ്തുവിദ്യാ പൈതൃക സംരക്ഷണം' },
  { unit: 77, label: 'U77 താരതമ്യ സാഹിത്യം & അറബി ഗദ്യം' },
  { unit: 78, label: 'U78 ജലശുദ്ധീകരണം & ഹൈഡ്രോളിക്സ്' },
  { unit: 79, label: 'U79 പൊതുജനാരോഗ്യം & പകർച്ചവ്യാധികൾ' },
  { unit: 80, label: 'U80 നാണയശാസ്ത്രം & കയ്യെഴുത്തുപ്രതികൾ' },
  { unit: 81, label: 'U81 ശബ്ദ എഞ്ചിനീയറിംഗ് & ഉച്ചാരണം' },
  { unit: 82, label: 'U82 രത്ന-ലോഹശാസ്ത്രം & പദാർത്ഥങ്ങൾ' },
  { unit: 83, label: 'U83 ധ്രുവ പര്യവേക്ഷണം & ഭൂപടശാസ്ത്രം' },
  { unit: 84, label: 'U84 നാനോടെക്നോളജി & ഫോട്ടോണിക്സ്' },
  { unit: 85, label: 'U85 തേനീച്ച വളർത്തൽ & കീടശാസ്ത്രം' },
  { unit: 86, label: 'U86 കുതിരസവാരി & മൃഗവൈദ്യം' },
  { unit: 87, label: 'U87 പവിഴപ്പുറ്റുകൾ & കണ്ടൽക്കാടുകൾ' },
  { unit: 88, label: 'U88 കൈത്തറി & സെറാമിക് കല' },
  { unit: 89, label: 'U89 സിവിൽ ഡിഫൻസ് & രക്ഷാപ്രവർത്തനം' },
  { unit: 90, label: 'U90 സ്പെഷ്യാലിറ്റി കോഫി & ആതിഥ്യം' },
  { unit: 91, label: 'U91 കലാത്മക മരപ്പണി & ഊദ്' },
  { unit: 92, label: 'U92 പർവ്വതാരോഹണം & ഗുഹകൾ' },
  { unit: 93, label: 'U93 ന്യൂറോസയൻസ് & ഓർമ്മശക്തി' },
  { unit: 94, label: 'U94 പ്രഭാഷണകല & സംവാദം' },
  { unit: 95, label: 'U95 മാനുഷിക ദുരിതാശ്വാസം' },
  { unit: 96, label: 'U96 സുഗന്ധദ്രവ്യ & ഊദ് വാറ്റൽ' },
  { unit: 97, label: 'U97 സമുദ്രാന്തര കേബിൾ & ക്ലൗഡ്' },
  { unit: 98, label: 'U98 സർക്കുലർ എക്കണോമി & കാർബൺ' },
  { unit: 99, label: 'U99 ബലാഗ & സാഹിത്യ പൈതൃകം' },
  { unit: 100, label: 'U100 ഗ്രാൻഡ് ഫിനാലെ · ആഗോള വിജ്ഞാനം' },
];

export const AlphabetTab: React.FC<AlphabetTabProps> = ({ soundEnabled }) => {
  const [subView, setSubView] = useState<AlphabetSubView>('letters');
  const [vowel, setVowel] = useState<VowelMode>('base');
  const [activeLetter, setActiveLetter] = useState<ArabicLetter>(ARABIC_ALPHABET[0]);
  const [vocabUnitFilter, setVocabUnitFilter] = useState<number | 'all'>('all');
  const [vocabSearch, setVocabSearch] = useState('');
  const [audioState, setAudioState] = useState<ArabicAudioState>(() => getArabicAudioState());

  useEffect(() => {
    const unsub = subscribeArabicAudioState(setAudioState);
    return () => {
      unsub();
      stopArabicAudio();
    };
  }, []);

  useEffect(() => {
    if (subView === 'letters') {
      preloadArabicAudioBatch(
        ARABIC_ALPHABET.map((letter) => getLetterDisplay(letter, vowel).arabic)
      );
    }
  }, [vowel, subView]);

  const filteredVocab = useMemo(() => {
    const q = vocabSearch.trim().toLowerCase();
    return ALL_ADVANCED_VOCABULARY.filter((item) => {
      if (vocabUnitFilter !== 'all' && item.unitNumber !== vocabUnitFilter) return false;
      if (!q) return true;
      return (
        item.ar.includes(vocabSearch.trim()) ||
        item.tr.toLowerCase().includes(q) ||
        item.ml.toLowerCase().includes(q) ||
        item.grammarTagMl.toLowerCase().includes(q) ||
        item.categoryMl.toLowerCase().includes(q)
      );
    });
  }, [vocabUnitFilter, vocabSearch]);

  const activeVowelInfo = VOWEL_TABS.find((t) => t.id === vowel) ?? VOWEL_TABS[0];
  const activeDisplay = getLetterDisplay(activeLetter, vowel);
  const normalBusy = audioState.sourceId === 'alpha-normal';
  const slowBusy = audioState.sourceId === 'alpha-slow';

  const handleSelectLetter = (letter: ArabicLetter) => {
    setActiveLetter(letter);
    const { arabic } = getLetterDisplay(letter, vowel);
    playTone('tap', soundEnabled);
    speakArabic(arabic, soundEnabled, 1.0, 'alpha-normal');
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-50">
            {subView === 'letters'
              ? 'അറബി അക്ഷരമാലയും ഹറകത്തുകളും'
              : 'നൂതന അറബി പദശേഖരം · യൂണിറ്റ് 51–100'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {subView === 'letters'
              ? 'ഉച്ചാരണം കേൾക്കാൻ ഓരോ അക്ഷരത്തിലും തൊടുക · വലത്തുനിന്ന് ഇടത്തോട്ട് (RTL) വായിക്കാം'
              : `കായികം, സ്മാർട്ട് നഗരങ്ങൾ, കവിത-വൃത്തശാസ്ത്രം മുതൽ സർക്കുലർ എക്കണോമി, ക്ലാസിക്കൽ-ആധുനിക ബലാഗ & സാഹിത്യ പൈതൃകം, ആഗോള വിജ്ഞാനവും നാഗരിക സംവാദവും വരെയുള്ള 50 നൂതന മേഖലകളിലെ ${ALL_ADVANCED_VOCABULARY.length} ഹറകത്തുള്ള പദങ്ങൾ`}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="അക്ഷരങ്ങൾ അല്ലെങ്കിൽ പദങ്ങൾ"
          className="inline-grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'letters'}
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubView('letters');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
              subView === 'letters'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            അക്ഷരമാല (28)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'vocab51to55'}
            data-testid="alphabet-vocab-51-55-tab"
            onClick={() => {
              playTone('tap', soundEnabled);
              setSubView('vocab51to55');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
              subView === 'vocab51to55'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            നൂതന പദങ്ങൾ · U51–100 ({ALL_ADVANCED_VOCABULARY.length})
          </button>
        </div>
      </div>

      {subView === 'letters' ? (
        <>
          {/* Selected Letter Spotlight Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center shrink-0">
                <span className="font-arabic text-4xl font-bold text-slate-900 dark:text-slate-50 leading-normal pt-1">
                  {activeDisplay.arabic}
                </span>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  തിരഞ്ഞെടുത്ത അക്ഷരം · {activeVowelInfo.label}
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-slate-50 mt-0.5" dir="ltr">
                  {activeDisplay.translit}{' '}
                  <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    ({activeLetter.name})
                  </span>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeVowelInfo.note}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-audio-state={normalBusy ? audioState.status : 'idle'}
                onClick={() => speakArabic(activeDisplay.arabic, soundEnabled, 1.0, 'alpha-normal')}
                className={`btn-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white font-bold text-sm whitespace-nowrap transition ${
                  normalBusy ? 'ring-4 ring-sky-300/70' : ''
                } ${normalBusy && audioState.status === 'playing' ? 'animate-pulse' : ''}`}
              >
                {normalBusy && audioState.status === 'loading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>കേൾക്കുക</span>
              </button>
              <button
                type="button"
                data-audio-state={slowBusy ? audioState.status : 'idle'}
                onClick={() => speakArabic(activeDisplay.arabic, soundEnabled, 0.65, 'alpha-slow')}
                aria-label="പതുക്കെ കേൾക്കുക"
                title="പതുക്കെ കേൾക്കുക"
                className={`btn-3d inline-flex items-center justify-center w-11 h-11 rounded-xl border-2 border-b-4 transition ${
                  slowBusy
                    ? 'bg-sky-50 dark:bg-sky-950/60 border-[#0284C7] text-[#0369A1] dark:text-sky-300 ring-4 ring-sky-200 dark:ring-sky-900'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                } ${slowBusy && audioState.status === 'playing' ? 'animate-pulse' : ''}`}
              >
                {slowBusy && audioState.status === 'loading' ? (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Turtle className="w-5 h-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Harakat Vowel Switcher */}
          <div
            role="tablist"
            aria-label="ഹറകത്ത് തിരഞ്ഞെടുക്കുക"
            className="grid grid-cols-2 sm:grid-cols-5 gap-2"
          >
            {VOWEL_TABS.map((tab) => {
              const isSelected = vowel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    playTone('tap', soundEnabled);
                    setVowel(tab.id);
                  }}
                  className={`btn-3d py-2.5 px-3 rounded-xl text-xs font-extrabold border-2 border-b-4 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap ${
                    isSelected
                      ? 'border-[#388000] bg-[#4AA802] text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-arabic text-base leading-normal">{tab.sample}</span>
                </button>
              );
            })}
          </div>

          {/* 28 Arabic Letters Grid (RTL) */}
          <div
            dir="rtl"
            data-testid="alphabet-grid"
            className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 gap-2.5 sm:gap-3"
          >
            {ARABIC_ALPHABET.map((letter) => {
              const { arabic, translit } = getLetterDisplay(letter, vowel);
              const isSelected = activeLetter.base === letter.base;
              return (
                <button
                  key={letter.base}
                  type="button"
                  aria-label={`${letter.name} — ${translit}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectLetter(letter)}
                  className={`btn-3d rounded-2xl border-2 border-b-4 p-3 min-h-[88px] flex flex-col items-center justify-center ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/60 border-[#0284C7] dark:border-sky-500 ring-2 ring-sky-200 dark:ring-sky-900'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="font-arabic text-3xl font-bold text-slate-900 dark:text-slate-50 leading-normal">
                    {arabic}
                  </span>
                  <span dir="ltr" className="text-xs font-extrabold text-[#0369A1] dark:text-sky-400 mt-0.5">
                    {translit}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div data-testid="advanced-vocab-deck" className="space-y-4">
          {/* Unit Filter & Search Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {VOCAB_UNIT_FILTERS.map((flt) => {
                const active = vocabUnitFilter === flt.unit;
                return (
                  <button
                    key={String(flt.unit)}
                    type="button"
                    onClick={() => {
                      playTone('tap', soundEnabled);
                      setVocabUnitFilter(flt.unit);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                      active
                        ? 'bg-[#0284C7] text-white border-[#0369A1]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {flt.label}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={vocabSearch}
                onChange={(e) => setVocabSearch(e.target.value)}
                placeholder="പദം തിരയുക (മലയാളം / അറബി / വ്യാകരണം)"
                aria-label="പദം തിരയുക"
                className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-[#0284C7]"
              />
              {vocabSearch && (
                <button
                  type="button"
                  aria-label="തിരയൽ മായ്ക്കുക"
                  onClick={() => setVocabSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* 90 Vocabulary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredVocab.map((entry, idx) => {
              const wordAudioId = `v51-word-${entry.unitNumber}-${idx}`;
              const exAudioId = `v51-ex-${entry.unitNumber}-${idx}`;
              const wordPlaying = audioState.sourceId === wordAudioId && audioState.status === 'playing';
              const exPlaying = audioState.sourceId === exAudioId && audioState.status === 'playing';
              return (
                <div
                  key={entry.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-extrabold font-latin">
                          U{entry.unitNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold">
                          {entry.grammarTagMl}
                        </span>
                      </div>
                      <div className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {entry.ml}
                      </div>
                      <div className="text-xs font-semibold text-[#0369A1] dark:text-sky-300">
                        {entry.tr}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        speakArabic(entry.ar, soundEnabled, 0.95, wordAudioId);
                      }}
                      aria-label={`${entry.ar} കേൾക്കുക`}
                      className={`shrink-0 px-3 py-2 rounded-xl border-2 text-right transition flex items-center gap-2 ${
                        wordPlaying
                          ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/60'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-sky-400'
                      }`}
                    >
                      <Volume2
                        className={`w-4 h-4 shrink-0 ${
                          wordPlaying ? 'text-[#0284C7] animate-pulse' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-2xl font-bold text-slate-900 dark:text-slate-50 leading-normal"
                      >
                        {entry.ar}
                      </span>
                    </button>
                  </div>

                  {/* Example Sentence */}
                  <button
                    type="button"
                    onClick={() => {
                      playTone('tap', soundEnabled);
                      speakArabic(entry.exampleAr, soundEnabled, 0.92, exAudioId);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition space-y-1 ${
                      exPlaying
                        ? 'border-[#0284C7] bg-sky-50/70 dark:bg-sky-950/50'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-100 leading-relaxed flex-1 text-right"
                      >
                        {entry.exampleAr}
                      </span>
                      <Volume2
                        className={`w-4 h-4 mt-1 shrink-0 ${
                          exPlaying ? 'text-[#0284C7] animate-pulse' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {entry.exampleMl}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
