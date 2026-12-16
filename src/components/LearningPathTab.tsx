import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Lock, Rocket, Star, Volume2, X } from 'lucide-react';
import { UNITS } from '../data/curriculum';
import type { Lesson, Unit } from '../types/learning';
import {
  computeJumpButtonDirection,
  computeVisibleUnitIndex,
  getActiveNodeTargetId,
  isLessonUnlocked,
  isUnitUnlocked,
  type JumpButtonDirection,
} from '../utils/learningEngine';
import { playTone, speakArabic } from '../utils/audio';

interface RotatingUnitColor {
  bg: string;
  border: string;
  ring: string;
}

const ROTATING_UNIT_COLORS: readonly RotatingUnitColor[] = [
  {
    bg: 'bg-emerald-600',
    border: 'border-emerald-800',
    ring: 'ring-emerald-300/60 dark:ring-emerald-800/60',
  },
  {
    bg: 'bg-indigo-600',
    border: 'border-indigo-800',
    ring: 'ring-indigo-300/60 dark:ring-indigo-800/60',
  },
  {
    bg: 'bg-rose-500',
    border: 'border-rose-700',
    ring: 'ring-rose-300/60 dark:ring-rose-800/60',
  },
  {
    bg: 'bg-amber-500',
    border: 'border-amber-700',
    ring: 'ring-amber-300/60 dark:ring-amber-800/60',
  },
  {
    bg: 'bg-purple-600',
    border: 'border-purple-800',
    ring: 'ring-purple-300/60 dark:ring-purple-800/60',
  },
  {
    bg: 'bg-teal-600',
    border: 'border-teal-800',
    ring: 'ring-teal-300/60 dark:ring-teal-800/60',
  },
  {
    bg: 'bg-sky-600',
    border: 'border-sky-800',
    ring: 'ring-sky-300/60 dark:ring-sky-800/60',
  },
] as const;

function getRotatingUnitColor(unitIndex: number): RotatingUnitColor {
  const len = ROTATING_UNIT_COLORS.length;
  const safeIdx = ((Math.floor(Number(unitIndex) || 0) % len) + len) % len;
  return ROTATING_UNIT_COLORS[safeIdx];
}

function formatUnitBannerTitle(unit: Unit): string {
  const prefix = `യൂണിറ്റ് ${unit.number}:`;
  return unit.title.startsWith(prefix) || unit.title.startsWith(`യൂണിറ്റ് ${unit.number} `)
    ? unit.title
    : `${prefix} ${unit.title}`;
}

interface LearningPathTabProps {
  completedLessons: string[];
  legendaryLessons?: string[];
  soundEnabled: boolean;
  focusTrigger?: number;
  onVisibleUnitChange?: (unitId: string) => void;
  onStartLesson: (lesson: Lesson) => void;
  onStartReview?: (lesson: Lesson) => void;
  onStartLegendary?: (lesson: Lesson) => void;
  onClaimChest?: (lesson: Lesson) => void;
  onStartUnitJump: (unitIndex: number) => void;
}

// Smooth 7-node, 8-node, 9-node & 10-node S-curve offsets matching Duolingo's winding path (Trophy always centered)
const S_CURVE_OFFSETS_7 = [
  'translate-x-0',
  '-translate-x-8 sm:-translate-x-12',
  '-translate-x-11 sm:-translate-x-16',
  'translate-x-0',
  'translate-x-11 sm:translate-x-16',
  'translate-x-7 sm:translate-x-11',
  'translate-x-0',
];

const S_CURVE_OFFSETS_8 = [
  'translate-x-0',
  '-translate-x-8 sm:-translate-x-12',
  '-translate-x-12 sm:-translate-x-18',
  '-translate-x-6 sm:-translate-x-9',
  'translate-x-5 sm:translate-x-7',
  'translate-x-12 sm:translate-x-18',
  'translate-x-7 sm:translate-x-11',
  'translate-x-0',
];

const S_CURVE_OFFSETS_9 = [
  'translate-x-0',
  '-translate-x-8 sm:-translate-x-12',
  '-translate-x-12 sm:-translate-x-18',
  '-translate-x-6 sm:-translate-x-9',
  'translate-x-4 sm:translate-x-6',
  'translate-x-11 sm:translate-x-16',
  'translate-x-12 sm:translate-x-18',
  'translate-x-6 sm:translate-x-9',
  'translate-x-0',
];

const S_CURVE_OFFSETS_10 = [
  'translate-x-0',
  '-translate-x-8 sm:-translate-x-12',
  '-translate-x-12 sm:-translate-x-18',
  '-translate-x-8 sm:-translate-x-12',
  'translate-x-2 sm:translate-x-3',
  'translate-x-10 sm:translate-x-14',
  'translate-x-12 sm:translate-x-18',
  'translate-x-8 sm:translate-x-12',
  'translate-x-4 sm:translate-x-6',
  'translate-x-0',
];

export const LearningPathTab: React.FC<LearningPathTabProps> = ({
  completedLessons,
  legendaryLessons = [],
  soundEnabled,
  focusTrigger = 0,
  onVisibleUnitChange,
  onStartLesson,
  onStartReview,
  onStartLegendary,
  onClaimChest,
  onStartUnitJump,
}) => {
  const [guidebookUnit, setGuidebookUnit] = useState<Unit | null>(null);
  const [activePopoverId, setActivePopoverId] = useState<string | null>(null);

  const activeNodeId = useMemo(
    () => getActiveNodeTargetId(completedLessons, UNITS),
    [completedLessons]
  );

  const activeUnitIndex = useMemo(() => {
    if (!activeNodeId) return 0;
    const idx = UNITS.findIndex((u) => u.lessons.some((l) => l.id === activeNodeId));
    return idx >= 0 ? idx : 0;
  }, [activeNodeId]);

  const [visibleUnitIndex, setVisibleUnitIndex] = useState<number>(activeUnitIndex);
  const [jumpDirection, setJumpDirection] = useState<JumpButtonDirection>(null);

  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const activeNodeRef = useRef<HTMLDivElement | null>(null);
  const lastScrolledTargetRef = useRef<string | null>(null);
  const hasInitialPositionedRef = useRef(false);

  const scrollToActiveNode = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const target = activeNodeRef.current;
    if (!target) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({
      behavior: prefersReduced ? 'auto' : behavior,
      block: 'center',
      inline: 'nearest',
    });
  }, []);

  const syncScrollIndicators = useCallback(() => {
    if (typeof window === 'undefined') return;
    const isDesktop = window.innerWidth >= 1024;
    const stickyAnchorY = Math.max(
      isDesktop ? 140 : 168,
      Math.round(window.innerHeight * 0.42)
    );

    const rects = sectionRefs.current
      .map((el, idx) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { unitIndex: idx, top: r.top, bottom: r.bottom };
      })
      .filter((r): r is { unitIndex: number; top: number; bottom: number } => r !== null);

    if (rects.length > 0) {
      const nextVisible = computeVisibleUnitIndex(rects, stickyAnchorY);
      setVisibleUnitIndex((prev) => (prev === nextVisible ? prev : nextVisible));
      const unitId = UNITS[nextVisible]?.id;
      if (unitId && onVisibleUnitChange) {
        onVisibleUnitChange(unitId);
      }
    }

    const activeEl = activeNodeRef.current;
    if (activeEl) {
      const ar = activeEl.getBoundingClientRect();
      const topOffset = isDesktop ? 104 : 132;
      const bottomOffset = isDesktop ? 44 : 96;
      const dir = computeJumpButtonDirection(
        { top: ar.top, bottom: ar.bottom },
        window.innerHeight,
        topOffset,
        bottomOffset
      );
      setJumpDirection((prev) => (prev === dir ? prev : dir));
    } else {
      setJumpDirection(null);
    }
  }, [onVisibleUnitChange]);

  // Immediately position on active node before first paint on launch/refresh, and smoothly scroll on later tab/progress updates
  useLayoutEffect(() => {
    const triggerKey = `${activeNodeId ?? ''}:${focusTrigger}`;
    if (lastScrolledTargetRef.current === triggerKey) return;
    lastScrolledTargetRef.current = triggerKey;

    const isInitial = !hasInitialPositionedRef.current;
    hasInitialPositionedRef.current = true;
    const behavior: ScrollBehavior = isInitial ? 'auto' : 'smooth';

    if (isInitial) {
      scrollToActiveNode('auto');
      syncScrollIndicators();
    }

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        scrollToActiveNode(behavior);
        syncScrollIndicators();
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [activeNodeId, focusTrigger, scrollToActiveNode, syncScrollIndicators]);

  // Keep sticky Unit Banner and floating Jump button synchronized on scroll & resize
  useEffect(() => {
    let ticking = false;
    const handleScrollOrResize = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        syncScrollIndicators();
        ticking = false;
      });
    };

    syncScrollIndicators();
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [syncScrollIndicators]);

  const stickyUnit = UNITS[visibleUnitIndex] ?? UNITS[0];
  const stickyColor = getRotatingUnitColor(visibleUnitIndex);
  const stickyUnitUnlocked = isUnitUnlocked(visibleUnitIndex, completedLessons, UNITS);
  const stickyUnitCompletedCount = stickyUnit.lessons.filter((l) =>
    completedLessons.includes(l.id)
  ).length;

  return (
    <div className="space-y-10 pb-12 relative">
      {/* Synchronized Sticky Unit Banner */}
      <div
        data-testid="sticky-unit-banner"
        data-unit-number={stickyUnit.number}
        className={`sticky top-14 lg:top-16 z-20 rounded-2xl px-4 py-3 sm:px-5 sm:py-4 text-white border-b-4 shadow-md transition-colors duration-200 ${stickyColor.bg} ${stickyColor.border}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] sm:text-xs font-bold text-white/95 font-latin tabular-nums">
              യൂണിറ്റ് {stickyUnit.number} · {stickyUnitCompletedCount}/{stickyUnit.lessons.length} പൂർത്തിയായി
            </div>
            <h2 className="font-extrabold text-base sm:text-xl leading-snug mt-0.5 truncate">
              {formatUnitBannerTitle(stickyUnit)}
            </h2>
            <p className="text-xs sm:text-sm text-white/90 mt-0.5 truncate">
              {stickyUnit.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!stickyUnitUnlocked && (
              <button
                type="button"
                data-testid="sticky-jump-unit-btn"
                onClick={() => {
                  playTone('tap', soundEnabled);
                  onStartUnitJump(visibleUnitIndex);
                }}
                className="btn-3d hidden sm:inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-extrabold text-xs sm:text-sm px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border-b-4 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Rocket className="w-4 h-4 text-[#0284C7] dark:text-sky-400" aria-hidden="true" />
                <span>Jump Here?</span>
              </button>
            )}
            <button
              type="button"
              data-testid="sticky-guidebook-btn"
              aria-label={`യൂണിറ്റ് ${stickyUnit.number} ഗൈഡ്‌ബുക്ക് തുറക്കുക`}
              onClick={() => {
                playTone('tap', soundEnabled);
                setGuidebookUnit(stickyUnit);
              }}
              className="btn-3d inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border-2 border-b-4 border-white/40 whitespace-nowrap shrink-0"
            >
              <span>📖 ഗൈഡ്</span>
            </button>
          </div>
        </div>
      </div>

      {completedLessons.includes('u100_n7') && (
        <div
          data-testid="curriculum-100-milestone-banner"
          className="rounded-2xl p-4 sm:p-5 text-white border-2 border-amber-300/80 shadow-md"
          style={{ background: 'linear-gradient(135deg, #92400E 0%, #047857 100%)' }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl bg-white/15 border border-amber-200/40 flex items-center justify-center text-2xl shrink-0"
              aria-hidden="true"
            >
              🏆
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-extrabold tracking-wider uppercase text-amber-100 font-latin">
                100 UNITS MILESTONE · النَّحْوُ + الصَّرْفُ + الْبَلَاغَةُ
              </div>
              <h3 className="text-sm sm:text-base font-extrabold leading-snug mt-0.5">
                100-യൂണിറ്റ് സമ്പൂർണ്ണ അറബി പ്രാവീണ്യ ചാമ്പ്യൻ!
              </h3>
              <p className="text-xs text-white/90 mt-0.5 leading-relaxed">
                യൂണിറ്റ് 1 മുതൽ 100-ാം ഗ്രാൻഡ് ഫിനാലെ വരെയുള്ള എല്ലാ നാഴികക്കല്ലുകളും നിങ്ങൾ വിജയകരമായി കീഴടക്കിയിരിക്കുന്നു.
              </p>
            </div>
          </div>
        </div>
      )}

      {UNITS.map((unit, uIdx) => {
        const unitColor = getRotatingUnitColor(uIdx);
        const unitUnlocked = isUnitUnlocked(uIdx, completedLessons, UNITS);
        const unitCompletedCount = unit.lessons.filter((l) =>
          completedLessons.includes(l.id)
        ).length;

        return (
          <section
            key={unit.id}
            ref={(el) => {
              sectionRefs.current[uIdx] = el;
            }}
            data-unit-index={uIdx}
            aria-labelledby={`unit-heading-${unit.id}`}
            className="pt-2 scroll-mt-36"
          >
            {unit.number === 100 && (
              <div
                data-testid="unit-100-finale-header"
                className="mb-4 rounded-2xl px-4 py-3 text-center text-white border-2 border-amber-300/70 shadow-sm"
                style={{ background: 'linear-gradient(135deg, #92400E 0%, #047857 100%)' }}
              >
                <div className="text-[11px] font-extrabold tracking-wider uppercase text-amber-100 font-latin">
                  🏆 GRAND FINALE · التَّحَدِّي الشَّامِلُ وَالْإِتْقَانُ
                </div>
                <div className="text-sm font-extrabold mt-0.5">
                  100-യൂണിറ്റ് ഗ്രാൻഡ് ഫിനാലെ: നഹ്‌വ് + സ്വറഫ് + ബലാഗ സമ്പൂർണ്ണ സംയോജനം
                </div>
              </div>
            )}

            {/* Colored Rounded Unit Header Banner for Units 1–100 */}
            <div
              data-testid={`unit-header-banner-${unit.number}`}
              className={`rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 text-white border-b-4 shadow-md mb-6 transition-colors ${unitColor.bg} ${unitColor.border}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] sm:text-xs font-bold text-white/95 font-latin tabular-nums">
                    യൂണിറ്റ് {unit.number} · {unitCompletedCount}/{unit.lessons.length} പൂർത്തിയായി
                  </div>
                  <h2
                    id={`unit-heading-${unit.id}`}
                    className="font-extrabold text-base sm:text-xl leading-snug mt-0.5 text-balance"
                  >
                    {formatUnitBannerTitle(unit)}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/90 mt-0.5 leading-snug">
                    {unit.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid={`unit-guidebook-btn-${unit.number}`}
                  aria-label={`യൂണിറ്റ് ${unit.number} ഗൈഡ്‌ബുക്ക് തുറക്കുക`}
                  onClick={() => {
                    playTone('tap', soundEnabled);
                    setGuidebookUnit(unit);
                  }}
                  className="btn-3d inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border-2 border-b-4 border-white/40 whitespace-nowrap shrink-0"
                >
                  <span>📖 ഗൈഡ്</span>
                </button>
              </div>
            </div>

            {!unitUnlocked && (
              <div className="mb-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    playTone('tap', soundEnabled);
                    onStartUnitJump(uIdx);
                  }}
                  className="btn-3d inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-extrabold text-xs px-3.5 py-2 rounded-xl border-2 border-b-4 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Rocket className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" aria-hidden="true" />
                  <span>Jump Here?</span>
                </button>
              </div>
            )}

            {/* Winding S-Curve Path */}
            <div className="relative max-w-[440px] mx-auto flex flex-col items-center space-y-6 pt-3 pb-4">
              {unit.lessons.map((lesson, nIdx) => {
                const isCompleted = completedLessons.includes(lesson.id);
                const isLegendary = legendaryLessons.includes(lesson.id);
                const isUnlocked = isLessonUnlocked(lesson.id, completedLessons, UNITS);
                const isCurrent = isUnlocked && !isCompleted;
                const isScrollTarget = lesson.id === activeNodeId;
                const isChest = lesson.nodeType === 'chest';
                const isTrophy = lesson.nodeType === 'trophy';
                const isStory = lesson.nodeType === 'story';
                const isVideoCall = lesson.nodeType === 'video_call';
                const isRoleplayCloze = lesson.nodeType === 'roleplay_cloze';
                const isGoldenGradTrophy =
                  lesson.id === 'u50_n8' ||
                  lesson.id === 'u55_n7' ||
                  lesson.id === 'u60_n7' ||
                  lesson.id === 'u65_n7' ||
                  lesson.id === 'u68_n7' ||
                  lesson.id === 'u71_n7' ||
                  lesson.id === 'u74_n7' ||
                  lesson.id === 'u77_n7' ||
                  lesson.id === 'u80_n7' ||
                  lesson.id === 'u83_n7' ||
                  lesson.id === 'u86_n7' ||
                  lesson.id === 'u89_n7' ||
                  lesson.id === 'u92_n7' ||
                  lesson.id === 'u95_n7' ||
                  lesson.id === 'u98_n7' ||
                  lesson.id === 'u99_n7' ||
                  lesson.id === 'u100_n7';
                const isPopoverOpen = activePopoverId === lesson.id;
                const curve =
                  unit.lessons.length >= 10
                    ? S_CURVE_OFFSETS_10
                    : unit.lessons.length >= 9
                      ? S_CURVE_OFFSETS_9
                      : unit.lessons.length === 7
                        ? S_CURVE_OFFSETS_7
                        : S_CURVE_OFFSETS_8;
                const offsetClass = curve[nIdx % curve.length];

                return (
                  <div
                    key={lesson.id}
                    ref={isScrollTarget ? activeNodeRef : undefined}
                    data-node-id={lesson.id}
                    data-node-type={lesson.nodeType ?? 'lesson'}
                    data-active-node={isScrollTarget ? 'true' : undefined}
                    className={`relative flex flex-col items-center ${offsetClass} ${isPopoverOpen ? 'z-30' : 'z-10'}`}
                  >
                    {isCurrent && (
                      <div
                        aria-hidden="true"
                        className={`animate-bounce-slow mb-2 bg-white dark:bg-slate-900 font-extrabold text-xs px-3.5 py-1 rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-sm tracking-wide ${
                          isChest
                            ? 'text-amber-600 dark:text-amber-400'
                            : isGoldenGradTrophy
                              ? 'text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                              : isVideoCall
                                ? 'text-[#0284C7] dark:text-sky-400'
                                : isRoleplayCloze
                                  ? 'text-indigo-700 dark:text-indigo-300'
                                  : isStory
                                    ? 'text-violet-700 dark:text-violet-300'
                                    : 'text-[#357A00] dark:text-emerald-400'
                        }`}
                      >
                        {isChest
                          ? 'തുറക്കുക!'
                          : lesson.id === 'u100_n7'
                            ? '🏆 100-യൂണിറ്റ് ഗ്രാൻഡ് ഫിനാലെ ചാമ്പ്യൻ ട്രോഫി!'
                          : lesson.id === 'u99_n7'
                            ? '👑 99-യൂണിറ്റ് വാഗ്‌ധോരണി & സാഹിത്യ ട്രോഫി!'
                          : lesson.id === 'u98_n7'
                            ? '👑 98-യൂണിറ്റ് സോവറിൻ-സഫയർ മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u95_n7'
                            ? '👑 95-യൂണിറ്റ് ഡയമണ്ട്-സെനിത്ത് മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u92_n7'
                            ? '👑 92-യൂണിറ്റ് പ്ലാറ്റിനം-ഹൊറൈസൺ മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u89_n7'
                            ? '👑 89-യൂണിറ്റ് റോയൽ-കൊബാൾട്ട് മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u86_n7'
                            ? '👑 86-യൂണിറ്റ് എമറാൾഡ്-സോവറിൻ മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u83_n7'
                            ? '👑 83-യൂണിറ്റ് സഫയർ-സോവറിൻ മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u80_n7'
                            ? '👑 80-യൂണിറ്റ് ഡയമണ്ട്-സോവറിൻ മാസ്റ്ററി ട്രോഫി!'
                          : lesson.id === 'u77_n7'
                            ? '👑 77-യൂണിറ്റ് സോവറിൻ മാസ്റ്ററി ട്രോഫി!'
                            : lesson.id === 'u74_n7'
                              ? '👑 74-യൂണിറ്റ് ഇംപീരിയൽ മാസ്റ്ററി ട്രോഫി!'
                            : lesson.id === 'u71_n7'
                              ? '👑 71-യൂണിറ്റ് റോയൽ മാസ്റ്ററി ട്രോഫി!'
                            : lesson.id === 'u68_n7'
                              ? '💎 68-യൂണിറ്റ് ഡയമണ്ട് മാസ്റ്ററി ട്രോഫി!'
                            : lesson.id === 'u65_n7'
                              ? '👑 65-യൂണിറ്റ് പ്ലാറ്റിനം മാസ്റ്ററി ട്രോഫി!'
                              : lesson.id === 'u60_n7'
                              ? '👑 60-യൂണിറ്റ് ഗ്രാൻഡ് മാസ്റ്ററി ട്രോഫി!'
                              : lesson.id === 'u55_n7'
                                ? '🏛️ 55-യൂണിറ്റ് പണ്ഡിത ട്രോഫി!'
                                : isGoldenGradTrophy
                                  ? '🏆 50-യൂണിറ്റ് ഗോൾഡൻ ട്രോഫി!'
                              : isVideoCall
                                ? '📹 വീഡിയോ കോൾ'
                                : isRoleplayCloze
                                  ? '🎭 റോൾപ്ലേ & വ്യാകരണം'
                                  : isStory
                                    ? '📖 കഥ വായിക്കാം'
                                    : 'തുടങ്ങുക'}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!isUnlocked}
                      aria-label={`${lesson.title} — ${
                        isLegendary
                          ? 'ലെജൻഡറി പൂർത്തിയായി'
                          : isCompleted
                            ? 'പൂർത്തിയായി'
                            : isCurrent
                              ? isChest
                                ? 'നിധിപ്പെട്ടി തുറക്കുക'
                                : isVideoCall
                                  ? 'വീഡിയോ കോൾ തുടങ്ങുക'
                                  : isRoleplayCloze
                                    ? 'സംഭാഷണവും വ്യാകരണവും തുടങ്ങുക'
                                    : 'ഇപ്പോൾ തുടങ്ങുക'
                              : 'ലോക്ക് ചെയ്തിരിക്കുന്നു'
                      }`}
                      onClick={() => {
                        if (!isUnlocked) return;
                        playTone('tap', soundEnabled);
                        if (isChest && onClaimChest) {
                          setActivePopoverId(null);
                          onClaimChest(lesson);
                        } else if (isCompleted) {
                          setActivePopoverId((prev) => (prev === lesson.id ? null : lesson.id));
                        } else {
                          setActivePopoverId(null);
                          onStartLesson(lesson);
                        }
                      }}
                      className={`btn-3d ${
                        isChest ? 'w-20 h-[76px] rounded-2xl' : 'w-20 h-20 rounded-full'
                      } flex items-center justify-center text-3xl font-bold border-b-[7px] relative transition ${
                        isChest
                          ? isCompleted
                            ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                            : isUnlocked
                              ? 'bg-amber-400 border-amber-600 text-white ring-8 ring-amber-200/80 dark:ring-amber-900/50'
                              : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                          : isLegendary
                            ? 'bg-gradient-to-b from-purple-500 via-violet-600 to-indigo-700 border-purple-900 text-amber-300 ring-4 ring-amber-300/85 shadow-lg shadow-purple-400/50'
                            : isGoldenGradTrophy && isUnlocked
                              ? 'border-[#78350F] text-white ring-8 ring-amber-300/75 shadow-lg shadow-amber-500/35'
                              : isCompleted
                                ? 'bg-amber-400 border-amber-600 text-white hover:bg-amber-400/95'
                                : isCurrent
                                  ? isVideoCall
                                    ? 'bg-gradient-to-b from-[#0EA5E9] to-[#0284C7] border-[#0369A1] text-white ring-8 ring-sky-200/85 dark:ring-sky-900/60'
                                    : isRoleplayCloze
                                      ? 'bg-gradient-to-b from-violet-500 to-indigo-600 border-indigo-800 text-white ring-8 ring-indigo-200/85 dark:ring-indigo-900/60'
                                      : `${unitColor.bg} ${unitColor.border} text-white ring-8 ${unitColor.ring}`
                                  : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      }`}
                      style={
                        isGoldenGradTrophy && isUnlocked && !isLegendary
                          ? { background: 'linear-gradient(135deg, #92400E 0%, #D97706 55%, #B45309 100%)', borderBottomColor: '#78350F' }
                          : undefined
                      }
                    >
                      {isChest ? (
                        <span aria-hidden="true">{isCompleted ? '✨' : '🎁'}</span>
                      ) : isLegendary ? (
                        <span aria-hidden="true">👑</span>
                      ) : isGoldenGradTrophy && isUnlocked ? (
                        <span aria-hidden="true">🏆</span>
                      ) : isCompleted ? (
                        isTrophy ? (
                          <span aria-hidden="true">🏆</span>
                        ) : isVideoCall ? (
                          <span aria-hidden="true">📹</span>
                        ) : isRoleplayCloze ? (
                          <span aria-hidden="true">🎭</span>
                        ) : isStory ? (
                          <span aria-hidden="true">📖</span>
                        ) : (
                          <Star className="w-9 h-9 fill-white text-white" aria-hidden="true" />
                        )
                      ) : isUnlocked ? (
                        <span aria-hidden="true">{lesson.icon}</span>
                      ) : isVideoCall ? (
                        <span aria-hidden="true" className="opacity-55 text-2xl">📹</span>
                      ) : isRoleplayCloze ? (
                        <span aria-hidden="true" className="opacity-55 text-2xl">🎭</span>
                      ) : (
                        <Lock className="w-7 h-7 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                      )}

                      {isCompleted && (
                        <span
                          aria-hidden="true"
                          className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-2 border-white dark:border-slate-950 flex items-center justify-center text-white ${
                            isLegendary
                              ? 'bg-amber-400 text-purple-900 text-xs font-extrabold'
                              : isGoldenGradTrophy
                                ? 'bg-amber-500 text-white text-xs font-extrabold'
                                : 'bg-[#4AA802]'
                          }`}
                        >
                          {isLegendary ? '★' : isGoldenGradTrophy ? '🎓' : <Check className="w-4 h-4 stroke-[3]" />}
                        </span>
                      )}
                    </button>

                    <span
                      className={`mt-2 text-xs sm:text-sm font-bold text-center max-w-[175px] leading-snug ${
                        isLegendary
                          ? 'text-purple-800 dark:text-purple-300'
                          : isUnlocked
                            ? 'text-slate-800 dark:text-slate-100'
                            : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {lesson.title}
                    </span>

                    {/* Completed Node Popover: REVIEW (+5 XP) & LEGENDARY (+40 XP) */}
                    {isPopoverOpen && isCompleted && !isChest && (
                      <div
                        role="dialog"
                        aria-label={`${lesson.title} ഓപ്ഷനുകൾ`}
                        className="mt-3 w-72 bg-white dark:bg-slate-900 rounded-2xl border-2 border-b-4 border-slate-200 dark:border-slate-700 shadow-xl p-4 space-y-2.5 animate-pop relative"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-white dark:bg-slate-900 border-l-2 border-t-2 border-slate-200 dark:border-slate-700 rotate-45"
                        />
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400 dark:text-slate-400">
                              {isLegendary ? '👑 ലെജൻഡറി മാസ്റ്ററി' : '✓ പൂർത്തിയായ ഘട്ടം'}
                            </div>
                            <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-50 leading-snug mt-0.5">
                              {lesson.title}
                            </h4>
                          </div>
                          <button
                            type="button"
                            aria-label="പോപ്പ്ഓവർ അടയ്ക്കുക"
                            onClick={() => setActivePopoverId(null)}
                            className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {isVideoCall && lesson.videoCall ? (
                          <button
                            type="button"
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              setActivePopoverId(null);
                              onStartLesson(lesson);
                            }}
                            className="btn-3d w-full py-2.5 px-4 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2"
                          >
                            <span className="whitespace-nowrap">📹 വീണ്ടും വിളിക്കുക</span>
                            <span className="text-[11px] font-bold opacity-90 whitespace-nowrap shrink-0">
                              {lesson.videoCall.characterNameMl} · +15–50 XP
                            </span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                playTone('tap', soundEnabled);
                                setActivePopoverId(null);
                                if (onStartReview) onStartReview(lesson);
                                else onStartLesson(lesson);
                              }}
                              className="btn-3d w-full py-2.5 px-4 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2"
                            >
                              <span className="whitespace-nowrap">REVIEW +5 XP</span>
                              <span className="text-[11px] font-bold opacity-90 whitespace-nowrap shrink-0">5 ചോദ്യങ്ങൾ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                playTone('tap', soundEnabled);
                                setActivePopoverId(null);
                                if (onStartLegendary) onStartLegendary(lesson);
                                else onStartLesson(lesson);
                              }}
                              className="btn-3d w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 via-violet-600 to-amber-500 border-b-4 border-purple-900 text-white font-extrabold text-xs sm:text-sm flex items-center justify-between gap-2"
                            >
                              <span className="whitespace-nowrap">👑 LEGENDARY +40 XP</span>
                              <span className="text-[11px] font-bold opacity-95 whitespace-nowrap shrink-0">3 ❤️ · സൂചനകളില്ല</span>
                            </button>

                            {isStory && lesson.story && (
                              <button
                                type="button"
                                onClick={() => {
                                  playTone('tap', soundEnabled);
                                  setActivePopoverId(null);
                                  onStartLesson(lesson);
                                }}
                                className="w-full py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-xs"
                              >
                                📖 കഥ വീണ്ടും വായിക്കാം
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Floating "Jump to Current Lesson" Pill Button */}
      {!guidebookUnit && (
        <div
          className={`fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-[calc(50%+144px)] xl:left-[calc(50%-48px)] z-30 transition-[opacity,transform] duration-200 ${
            jumpDirection
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-3 pointer-events-none'
          }`}
          aria-hidden={!jumpDirection}
        >
          <button
            type="button"
            data-testid="jump-to-current-btn"
            data-direction={jumpDirection ?? ''}
            tabIndex={jumpDirection ? 0 : -1}
            aria-label="ഇപ്പോഴത്തെ പാഠത്തിലേക്ക് പോകുക"
            onClick={() => {
              playTone('tap', soundEnabled);
              scrollToActiveNode('smooth');
            }}
            className="btn-3d h-11 px-4 rounded-full bg-slate-900/95 hover:bg-slate-800 text-white border border-slate-700 border-b-4 border-b-slate-950 shadow-xl flex items-center gap-2 font-extrabold text-xs sm:text-sm whitespace-nowrap"
          >
            <span
              className="w-6 h-6 rounded-full bg-[#58CC02] text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {jumpDirection === 'up' ? (
                <ArrowUp className="w-3.5 h-3.5 stroke-[3]" />
              ) : (
                <ArrowDown className="w-3.5 h-3.5 stroke-[3]" />
              )}
            </span>
            <span>🎯 ഇപ്പോഴത്തെ പാഠം</span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-[#86EFAC]">തുടരുക</span>
          </button>
        </div>
      )}

      {/* Unit Guidebook Modal */}
      {guidebookUnit && (() => {
        const gbIdx = Math.max(0, UNITS.findIndex((u) => u.id === guidebookUnit.id));
        const gbColor = getRotatingUnitColor(gbIdx);
        return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guidebook-title"
          className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/75 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-transparent dark:border-slate-800 animate-pop">
            <div
              className={`${gbColor.bg} text-white p-5 flex items-start justify-between gap-3`}
            >
              <div>
                <div className="text-xs font-bold text-white/90">
                  യൂണിറ്റ് {guidebookUnit.number} ഗൈഡ്‌ബുക്ക്
                </div>
                <h3 id="guidebook-title" className="text-lg font-extrabold mt-0.5">
                  {formatUnitBannerTitle(guidebookUnit)}
                </h3>
              </div>
              <button
                type="button"
                aria-label="ഗൈഡ്‌ബുക്ക് അടയ്ക്കുക"
                onClick={() => setGuidebookUnit(null)}
                className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div data-scroll-container="true" className="flex-1 min-h-0 p-5 overflow-y-auto space-y-4">
              {guidebookUnit.guidebookTip && (
                <div className="bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                  {guidebookUnit.guidebookTip}
                </div>
              )}

              <div className="space-y-2.5">
                {(guidebookUnit.guidebook ?? []).map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60"
                  >
                    <button
                      type="button"
                      aria-label={`${entry.tr} കേൾക്കുക`}
                      onClick={() => speakArabic(entry.ar.split(' / ')[0], soundEnabled, 1.0)}
                      className="btn-3d w-10 h-10 rounded-xl bg-[#1CB0F6] border-b-4 border-[#1899D6] text-white flex items-center justify-center shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <div className="flex-1 min-w-0 text-right">
                      <div className="font-arabic text-2xl font-bold text-slate-900 dark:text-slate-50">{entry.ar}</div>
                      <div dir="ltr" className="text-xs font-bold text-[#0369A1] dark:text-sky-400">
                        {entry.tr}
                      </div>
                      <div dir="ltr" className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                        {entry.ml}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
