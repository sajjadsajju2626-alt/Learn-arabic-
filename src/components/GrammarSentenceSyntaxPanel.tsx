import React from 'react';
import { Volume2 } from 'lucide-react';
import {
  IRAB_ENDING_LEGEND,
  SENTENCE_TYPE_COMPARISONS,
  TRANSITIVITY_GROUPS,
  type IrabCaseKind,
  type SyntaxSentenceExample,
} from '../data/sarfNahwReference';

interface GrammarSentenceSyntaxPanelProps {
  activeAudioKey: string | null;
  onSpeak: (text: string, audioKey: string, rate?: number) => void;
}

function getCaseTextTone(caseKind: IrabCaseKind): string {
  switch (caseKind) {
    case 'raf':
      return 'text-[#059669] dark:text-emerald-400';
    case 'nasb':
      return 'text-[#BE123C] dark:text-rose-400';
    case 'jarr':
      return 'text-[#0284C7] dark:text-sky-400';
    default:
      return 'text-[#92400E] dark:text-amber-300';
  }
}

function getCaseSurfaceTone(caseKind: IrabCaseKind): string {
  switch (caseKind) {
    case 'raf':
      return 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/80';
    case 'nasb':
      return 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/80';
    case 'jarr':
      return 'bg-sky-50/80 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/80';
    default:
      return 'bg-amber-50/70 dark:bg-amber-950/35 border-amber-200 dark:border-amber-800/70';
  }
}

export const GrammarSentenceSyntaxPanel: React.FC<GrammarSentenceSyntaxPanelProps> = ({
  activeAudioKey,
  onSpeak,
}) => {
  const renderSentenceCard = (ex: SyntaxSentenceExample, prefixKey: string) => {
    const fullKey = `${prefixKey}-${ex.id}`;
    const fullPlaying = activeAudioKey === fullKey;
    return (
      <div
        key={ex.id}
        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
          fullPlaying
            ? 'bg-sky-50/80 dark:bg-sky-950/40 border-[#0284C7] dark:border-sky-500'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
        }`}
      >
        {/* Full Sentence Header (Tap to listen) */}
        <button
          type="button"
          onClick={() => onSpeak(ex.ar, fullKey, 0.88)}
          aria-label={`വാക്യം കേൾക്കുക: ${ex.ar} (${ex.ml})`}
          className="w-full text-left flex items-start justify-between gap-2 group"
        >
          <div className="space-y-1 flex-1 min-w-0">
            <div
              dir="rtl"
              lang="ar"
              className="font-arabic text-2xl font-bold text-slate-900 dark:text-slate-50 leading-relaxed flex flex-wrap gap-x-2 justify-end"
            >
              {ex.tokens.map((tok, idx) => (
                <span key={`${ex.id}-hd-${idx}`} className="inline-block">
                  <span>{tok.stem}</span>
                  {tok.ending && (
                    <span className={`${getCaseTextTone(tok.caseKind)} font-extrabold`}>
                      {tok.ending}
                    </span>
                  )}
                </span>
              ))}
            </div>
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{ex.ml}</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{ex.tr}</div>
          </div>
          <span
            className={`p-2 rounded-lg border shrink-0 transition-colors ${
              fullPlaying
                ? 'bg-sky-100 dark:bg-sky-900/60 border-[#0284C7] text-[#0284C7] dark:text-sky-300'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 group-hover:text-[#0284C7]'
            }`}
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>

        {/* Word-by-Word Grammatical Role & Color-Coded Harakat Breakdown (RTL order) */}
        <div
          dir="rtl"
          className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800"
        >
          {ex.tokens.map((tok, idx) => {
            const wordText = `${tok.stem}${tok.ending}`;
            const tokKey = `${fullKey}-tok-${idx}`;
            const tokPlaying = activeAudioKey === tokKey;
            return (
              <button
                key={`${ex.id}-tok-${idx}`}
                type="button"
                onClick={() => onSpeak(wordText, tokKey, 0.88)}
                aria-label={`${wordText}: ${tok.roleMl} (${tok.meaningMl}) കേൾക്കുക`}
                className={`px-2.5 py-1.5 rounded-lg border text-right transition-colors ${getCaseSurfaceTone(
                  tok.caseKind
                )} ${tokPlaying ? 'ring-2 ring-[#0284C7]' : ''}`}
              >
                <div lang="ar" className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50 leading-snug">
                  <span>{tok.stem}</span>
                  {tok.ending && (
                    <span className={`${getCaseTextTone(tok.caseKind)} font-extrabold`}>
                      {tok.ending}
                    </span>
                  )}
                </div>
                <div className={`text-[10px] font-extrabold leading-tight mt-0.5 ${getCaseTextTone(tok.caseKind)}`}>
                  <span lang="ar" className="font-arabic text-xs">
                    {tok.roleAr}
                  </span>
                </div>
                <div dir="ltr" className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 text-left">
                  {tok.roleMl}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div data-testid="grammar-nahw-panel" className="space-y-6">
      {/* Color-Coded Harakat Ending Legend (Accessible: Color + Explicit Arabic & Malayalam Labels) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
              വാക്യഘടന — Sentence Syntax (
              <span dir="rtl" lang="ar" className="font-arabic">
                النَّحْو
              </span>
              )
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              അറബി വാക്യങ്ങളിലെ അവസാന ഹറകത്ത് (<span dir="rtl" lang="ar" className="font-arabic font-bold">ـُ / ـَ / ـِ</span>) പദത്തിന്റെ വ്യാകരണ സ്ഥാനം വ്യക്തമാക്കുന്നു. കേൾക്കാൻ വാക്യത്തിലോ പദത്തിലോ തൊടുക.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
            ഇഅ്‌റാബ് സൂചിക
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {IRAB_ENDING_LEGEND.map((item) => (
            <div
              key={item.caseKind}
              className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${getCaseSurfaceTone(
                item.caseKind
              )}`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className={`text-xs font-extrabold ${getCaseTextTone(item.caseKind)}`}>
                  {item.nameMl}
                </div>
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 leading-snug">
                  {item.rolesMl}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic text-xl font-extrabold leading-none ${getCaseTextTone(
                    item.caseKind
                  )}`}
                >
                  {item.markerAr}
                </div>
                <div dir="rtl" lang="ar" className="font-arabic text-xs font-bold text-slate-500 dark:text-slate-400 mt-1">
                  {item.nameAr}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 1: Nominal vs. Verbal Sentences (الجُمْلَة الاِسْمِيَّة vs الجُمْلَة الفِعْلِيَّة) */}
      <div
        data-testid="sentence-types-comparison"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
      >
        {SENTENCE_TYPE_COMPARISONS.map((group) => {
          const isNominal = group.id === 'ismiyyah';
          return (
            <div
              key={group.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 flex flex-col justify-between transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3
                      className={`text-base font-extrabold ${
                        isNominal
                          ? 'text-[#065F46] dark:text-emerald-300'
                          : 'text-[#9F1239] dark:text-rose-300'
                      }`}
                    >
                      {group.titleMl} · {group.titleEn}
                    </h3>
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                      {group.formulaMl}
                    </div>
                  </div>
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic text-xl font-bold shrink-0 ${
                      isNominal
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-[#BE123C] dark:text-rose-400'
                    }`}
                  >
                    {group.titleAr}
                  </span>
                </div>

                <div
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-50 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-center"
                >
                  {group.formulaAr}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {group.ruleMl}
                </p>

                <div className="space-y-3 pt-1">
                  {group.examples.map((ex) => renderSentenceCard(ex, `sent-${group.id}`))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* SECTION 2: Intransitive vs. Transitive Verbs (اللَّازِم وَالمُتَعَدِّي) */}
      <div
        data-testid="lazim-mutaaddi-comparison"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-50">
              അകർമ്മകവും സകർമ്മകവും — Intransitive vs. Transitive (
              <span dir="rtl" lang="ar" className="font-arabic">
                اللَّازِم وَالمُتَعَدِّي
              </span>
              )
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              ക്രിയയ്ക്ക് നേരിട്ട് കർമ്മം (<span dir="rtl" lang="ar" className="font-arabic font-bold">مَفْعُول بِهِ</span> — <span className="text-[#BE123C] dark:text-rose-400 font-bold">ـَ</span>) ആവശ്യമുണ്ടോ ഇല്ലയോ എന്നതിനെ അടിസ്ഥാനമാക്കിയുള്ള വിഭജനം.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
            താരതമ്യ പഠനം
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {TRANSITIVITY_GROUPS.map((group) => {
            const isLazim = group.id === 'lazim';
            return (
              <div
                key={group.id}
                className={`rounded-xl border p-4 space-y-3 ${
                  isLazim
                    ? 'border-sky-200/80 dark:border-sky-900/60 bg-sky-50/30 dark:bg-sky-950/15'
                    : 'border-rose-200/80 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/15'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div
                    className={`text-sm font-extrabold ${
                      isLazim
                        ? 'text-[#075985] dark:text-sky-300'
                        : 'text-[#9F1239] dark:text-rose-300'
                    }`}
                  >
                    {group.titleMl} · {group.titleEn}
                  </div>
                  <span
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic text-base font-bold ${
                      isLazim
                        ? 'text-[#0284C7] dark:text-sky-400'
                        : 'text-[#BE123C] dark:text-rose-400'
                    }`}
                  >
                    {group.titleAr}
                  </span>
                </div>

                <div
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-base font-bold text-slate-900 dark:text-slate-50 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 text-center"
                >
                  {group.formulaAr}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {group.ruleMl}
                </p>

                <div className="space-y-3">
                  {group.examples.map((ex) => renderSentenceCard(ex, `trans-${group.id}`))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
