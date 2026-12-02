import React, { useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import {
  MEANING_SHIFT_CHAINS,
  RUBAI_PATTERNS,
  SOUND_WEAK_VERBS,
  THULATHI_MAZID_FORMS,
  THULATHI_MUJARRAD_ABWAB,
  type SarfPatternCategory,
} from '../data/sarfNahwReference';
import { playTone } from '../utils/audio';

interface GrammarSarfPatternsPanelProps {
  soundEnabled: boolean;
  activeAudioKey: string | null;
  onSpeak: (text: string, audioKey: string, rate?: number) => void;
}

const SARF_FILTERS: {
  id: SarfPatternCategory;
  ar: string;
  ml: string;
  subLabel: string;
}[] = [
  {
    id: 'thulathi_mujarrad',
    ar: 'ثُلَاثِيّ مُجَرَّد',
    ml: '3-അക്ഷര മൂലം (6 അബ്‌വാബ്)',
    subLabel: '6 Abwab',
  },
  {
    id: 'thulathi_mazid',
    ar: 'ثُلَاثِيّ مَزِيد',
    ml: 'വർദ്ധിത രൂപങ്ങൾ (Forms II–X)',
    subLabel: '8 Forms',
  },
  {
    id: 'rubai',
    ar: 'رُبَاعِيّ مُجَرَّد & مَزِيد',
    ml: '4-അക്ഷര ക്രിയകൾ',
    subLabel: '4-Letter',
  },
];

export const GrammarSarfPatternsPanel: React.FC<GrammarSarfPatternsPanelProps> = ({
  soundEnabled,
  activeAudioKey,
  onSpeak,
}) => {
  const [category, setCategory] = useState<SarfPatternCategory>('thulathi_mujarrad');

  const sahihVerbs = SOUND_WEAK_VERBS.filter((v) => v.group === 'sahih');
  const mutallVerbs = SOUND_WEAK_VERBS.filter((v) => v.group === 'mutall');

  return (
    <div data-testid="grammar-sarf-panel" className="space-y-6">
      {/* SECTION 1: Verb Root & Pattern Explorer */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5 transition-colors">
        <div className="flex flex-col gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
                ക്രിയാവിഭാഗങ്ങൾ — Verb Root &amp; Pattern Explorer (
                <span dir="rtl" lang="ar" className="font-arabic">
                  الصَّرْف
                </span>
                )
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                മൂലാക്ഷരങ്ങളുടെ എണ്ണവും അധിക അക്ഷരങ്ങളും അനുസരിച്ച് അറബി ക്രിയകൾ മാറുന്ന രീതി. ഉച്ചാരണം കേൾക്കാൻ ഏത് രൂപത്തിലും തൊടുക.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
              100% ഓഫ്‌ലൈൻ ഓഡിയോ
            </span>
          </div>

          {/* Interactive Filter Controls */}
          <div
            role="group"
            aria-label="സ്വറഫ് വിഭാഗം തിരഞ്ഞെടുക്കുക"
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl"
          >
            {SARF_FILTERS.map((f) => {
              const active = category === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`sarf-filter-${f.id}`}
                  onClick={() => {
                    playTone('tap', soundEnabled);
                    setCategory(f.id);
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-lg text-left sm:text-center transition-colors flex flex-col justify-center gap-0.5 ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-slate-700'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic text-base font-bold leading-snug ${
                      active ? 'text-[#059669] dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {f.ar}
                  </span>
                  <span className="text-[11px] font-extrabold truncate">{f.ml}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* FILTER VIEW 1: Thulathi Mujarrad (6 Classic Abwab) */}
        {category === 'thulathi_mujarrad' && (
          <div data-testid="sarf-thulathi-mujarrad-grid" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {THULATHI_MUJARRAD_ABWAB.map((bab) => {
              const mainAudioKey = `bab-main-${bab.id}`;
              const mainPlaying = activeAudioKey === mainAudioKey;
              return (
                <div
                  key={bab.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300 tabular-nums">
                        {bab.babNameMl}
                      </span>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-sm font-bold text-slate-600 dark:text-slate-300"
                      >
                        {bab.babNameAr}
                      </span>
                    </div>

                    {/* Pattern & Primary Example Audio Button */}
                    <button
                      type="button"
                      onClick={() => onSpeak(`${bab.pastAr} ${bab.presentAr}`, mainAudioKey, 0.88)}
                      aria-label={`${bab.pastAr} ${bab.presentAr} (${bab.meaningMl}) കേൾക്കുക`}
                      className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1.5 ${
                        mainPlaying
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#059669] dark:border-emerald-500'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-lg font-bold text-[#0284C7] dark:text-sky-400"
                        >
                          {bab.patternAr}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {bab.vowelShiftLabel}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl font-bold text-slate-900 dark:text-slate-50 leading-snug"
                        >
                          {bab.pastAr} — {bab.presentAr}
                        </span>
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${
                            mainPlaying ? 'text-[#059669] dark:text-emerald-400' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="font-extrabold text-slate-800 dark:text-slate-200">
                          {bab.meaningMl}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          ആജ്ഞ: <span dir="rtl" lang="ar" className="font-arabic font-bold text-slate-800 dark:text-slate-200">{bab.imperativeAr}</span> · മസ്ദർ:{' '}
                          <span dir="rtl" lang="ar" className="font-arabic font-bold text-slate-800 dark:text-slate-200">{bab.masdarAr}</span>
                        </span>
                      </div>
                    </button>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {bab.explanationMl}
                    </p>
                  </div>

                  {/* Additional Root Examples (Tap-to-Listen) */}
                  <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                    <div className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400">
                      കൂടുതൽ ഉദാഹരണങ്ങൾ (കേൾക്കാൻ തൊടുക):
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {bab.moreExamples.map((ex, idx) => {
                        const exKey = `bab-ex-${bab.id}-${idx}`;
                        const exPlaying = activeAudioKey === exKey;
                        return (
                          <button
                            key={ex.ar}
                            type="button"
                            onClick={() => onSpeak(ex.ar.replace('—', ' '), exKey, 0.88)}
                            aria-label={`${ex.ar} (${ex.ml}) കേൾക്കുക`}
                            className={`px-2 py-1.5 rounded-lg border text-center transition-colors ${
                              exPlaying
                                ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <div
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug"
                            >
                              {ex.ar}
                            </div>
                            <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 truncate">
                              {ex.ml}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* FILTER VIEW 2: Thulathi Mazid (Augmented Forms II–X) */}
        {category === 'thulathi_mazid' && (
          <div data-testid="sarf-thulathi-mazid-grid" className="space-y-4">
            {/* Meaning-Shift Chains */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {MEANING_SHIFT_CHAINS.map((chain) => (
                <div
                  key={chain.id}
                  className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 space-y-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300">
                      {chain.titleMl}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-xs font-bold text-slate-600 dark:text-slate-300"
                    >
                      മൂലം: {chain.rootAr}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {chain.steps.map((step, idx) => {
                      const key = `chain-${chain.id}-${idx}`;
                      const playing = activeAudioKey === key;
                      return (
                        <button
                          key={step.ar}
                          type="button"
                          onClick={() => onSpeak(step.ar, key, 0.88)}
                          aria-label={`${step.ar} (${step.ml}) കേൾക്കുക`}
                          className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1 ${
                            playing
                              ? 'bg-emerald-100/80 dark:bg-emerald-900/50 border-[#059669]'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                              {step.formLabel}
                            </span>
                            <Volume2 className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                          </div>
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-50 leading-snug"
                          >
                            {step.ar}
                          </div>
                          <div className="text-xs font-extrabold text-[#065F46] dark:text-emerald-300">
                            {step.ml}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* 8 Major Derived Form Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {THULATHI_MAZID_FORMS.map((form) => {
                const exKey = `mazid-ex-${form.id}`;
                const exPlaying = activeAudioKey === exKey;
                const fourForms = [
                  { k: 'past', label: 'ഭൂതം · Past', ar: form.pastAr },
                  { k: 'present', label: 'വർത്തമാനം', ar: form.presentAr },
                  { k: 'imp', label: 'ആജ്ഞ', ar: form.imperativeAr },
                  { k: 'masdar', label: 'മസ്ദർ', ar: form.masdarAr },
                ];
                return (
                  <div
                    key={form.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-extrabold text-[#075985] dark:text-sky-300 font-latin">
                            {form.formRoman}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {form.addedLettersMl}
                          </span>
                        </div>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl font-bold text-[#0284C7] dark:text-sky-400"
                        >
                          {form.patternAr}
                        </span>
                      </div>

                      {/* Meaning Shift Callout */}
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-slate-700 dark:text-slate-300">
                            {form.baseRootAr}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">({form.baseMeaningMl})</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-400 shrink-0" aria-hidden="true" />
                          <span dir="rtl" lang="ar" className="font-arabic text-base font-bold text-[#059669] dark:text-emerald-400">
                            {form.derivedAr}
                          </span>
                          <span className="font-extrabold text-slate-900 dark:text-slate-100">
                            ({form.derivedMeaningMl})
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {form.meaningShiftMl}
                      </p>

                      {/* 4 Key Conjugation Forms (Past, Present, Imperative, Masdar) */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {fourForms.map((item) => {
                          const cellKey = `mazid-${form.id}-${item.k}`;
                          const cellPlaying = activeAudioKey === cellKey;
                          return (
                            <button
                              key={item.k}
                              type="button"
                              onClick={() => onSpeak(item.ar, cellKey, 0.88)}
                              aria-label={`${item.label}: ${item.ar} കേൾക്കുക`}
                              className={`p-2 rounded-lg border text-center transition-colors ${
                                cellPlaying
                                  ? 'bg-sky-50 dark:bg-sky-950/50 border-[#0284C7] dark:border-sky-500'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                {item.label}
                              </div>
                              <div
                                dir="rtl"
                                lang="ar"
                                className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-50 leading-snug mt-0.5"
                              >
                                {item.ar}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Sentence Example */}
                    <button
                      type="button"
                      onClick={() => onSpeak(form.exampleAr, exKey, 0.9)}
                      aria-label={`ഉദാഹരണം കേൾക്കുക: ${form.exampleAr}`}
                      className={`w-full p-2.5 rounded-lg border text-left transition-colors space-y-0.5 ${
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
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* FILTER VIEW 3: Rubai Mujarrad & Mazid (4-Letter Roots & Augmented) */}
        {category === 'rubai' && (
          <div data-testid="sarf-rubai-grid" className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {RUBAI_PATTERNS.map((rubai) => (
              <div
                key={rubai.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#5B21B6] dark:text-violet-300">
                      {rubai.kindLabelMl}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0"
                    >
                      {rubai.kindLabelAr}
                    </span>
                  </div>
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-xl font-bold text-[#6D28D9] dark:text-violet-300 py-1.5 border-y border-slate-200/80 dark:border-slate-700/80"
                  >
                    {rubai.patternAr}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {rubai.explanationMl}
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  {rubai.examples.map((ex) => {
                    const key = `rubai-${rubai.id}-${ex.pastAr}`;
                    const playing = activeAudioKey === key;
                    return (
                      <button
                        key={ex.pastAr}
                        type="button"
                        onClick={() =>
                          onSpeak(`${ex.pastAr} ${ex.presentAr} ${ex.masdarAr}`, key, 0.88)
                        }
                        aria-label={`${ex.pastAr} (${ex.ml}) കേൾക്കുക`}
                        className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1.5 ${
                          playing
                            ? 'bg-violet-50 dark:bg-violet-950/50 border-[#6D28D9] dark:border-violet-500'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-50"
                          >
                            {ex.pastAr} — {ex.presentAr}
                          </span>
                          <Volume2
                            className={`w-4 h-4 shrink-0 ${
                              playing ? 'text-[#6D28D9] dark:text-violet-400' : 'text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                          {ex.ml}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          ആജ്ഞ: <span dir="rtl" lang="ar" className="font-arabic font-bold text-slate-800 dark:text-slate-200">{ex.imperativeAr}</span> · മസ്ദർ:{' '}
                          <span dir="rtl" lang="ar" className="font-arabic font-bold text-slate-800 dark:text-slate-200">{ex.masdarAr}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 2: Sound vs. Weak Verbs Visual Guide Card (الصَّحِيح وَالمُعْتَلّ) */}
      <div
        data-testid="sound-weak-verbs-card"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
              ബലമുള്ളതും ദുർബലവുമായ ക്രിയകൾ — Sound vs. Weak Verbs (
              <span dir="rtl" lang="ar" className="font-arabic">
                الصَّحِيح وَالمُعْتَلّ
              </span>
              )
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              മൂലാക്ഷരങ്ങളിൽ ദുർബല അക്ഷരങ്ങൾ (<span dir="rtl" lang="ar" className="font-arabic font-bold">و ا ي</span>) ഇല്ലാത്തവ <strong>الصَّحِيح</strong> എന്നും അവയുള്ളവ <strong>المُعْتَلّ</strong> എന്നും അറിയപ്പെടുന്നു.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
            6 പ്രധാന വിഭാഗങ്ങൾ
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Column 1: الصَّحِيح (Sound Verbs) */}
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/15 p-3.5 space-y-3">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-emerald-200/60 dark:border-emerald-900/50">
              <div className="text-xs sm:text-sm font-extrabold text-[#065F46] dark:text-emerald-300">
                ബലമുള്ള ക്രിയകൾ · Sound Verbs
              </div>
              <span
                dir="rtl"
                lang="ar"
                className="font-arabic text-base font-bold text-[#059669] dark:text-emerald-400"
              >
                الصَّحِيح
              </span>
            </div>
            <div className="space-y-2.5">
              {sahihVerbs.map((item) => {
                const key = `sw-${item.id}`;
                const playing = activeAudioKey === key;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onSpeak(
                        `${item.examplePastAr} ${item.examplePresentAr} ${item.exampleImperativeAr}`,
                        key,
                        0.88
                      )
                    }
                    aria-label={`${item.typeMl}: ${item.examplePastAr} കേൾക്കുക`}
                    className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1.5 ${
                      playing
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-[#059669] dark:border-emerald-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-lg font-bold text-[#059669] dark:text-emerald-400"
                        >
                          {item.typeAr}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          {item.typeMl}
                        </span>
                      </div>
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          playing ? 'text-[#059669] dark:text-emerald-400' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-50"
                      >
                        {item.examplePastAr} — {item.examplePresentAr} — {item.exampleImperativeAr}
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {item.meaningMl}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.conjugationTipMl}
                    </p>
                    <div className="text-[11px] font-bold text-[#065F46] dark:text-emerald-300 pt-0.5">
                      {item.changeDemoAr}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column 2: المُعْتَلّ (Weak Verbs) */}
          <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/15 p-3.5 space-y-3">
            <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-amber-200/60 dark:border-amber-900/50">
              <div className="text-xs sm:text-sm font-extrabold text-[#92400E] dark:text-amber-300">
                ദുർബല ക്രിയകൾ (و ا ي) · Weak Verbs
              </div>
              <span
                dir="rtl"
                lang="ar"
                className="font-arabic text-base font-bold text-[#B45309] dark:text-amber-400"
              >
                المُعْتَلّ
              </span>
            </div>
            <div className="space-y-2.5">
              {mutallVerbs.map((item) => {
                const key = `sw-${item.id}`;
                const playing = activeAudioKey === key;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onSpeak(
                        `${item.examplePastAr} ${item.examplePresentAr} ${item.exampleImperativeAr}`,
                        key,
                        0.88
                      )
                    }
                    aria-label={`${item.typeMl}: ${item.examplePastAr} കേൾക്കുക`}
                    className={`w-full p-3 rounded-lg border text-left transition-colors space-y-1.5 ${
                      playing
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-[#D97706] dark:border-amber-500'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-lg font-bold text-[#B45309] dark:text-amber-400"
                        >
                          {item.typeAr}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          {item.typeMl}
                        </span>
                      </div>
                      <Volume2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          playing ? 'text-[#B45309] dark:text-amber-400' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-50"
                      >
                        {item.examplePastAr} — {item.examplePresentAr} — {item.exampleImperativeAr}
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {item.meaningMl}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.conjugationTipMl}
                    </p>
                    <div className="text-[11px] font-bold text-[#92400E] dark:text-amber-300 pt-0.5">
                      {item.changeDemoAr}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
