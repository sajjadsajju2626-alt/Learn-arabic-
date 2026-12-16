import React, { useEffect, useRef } from 'react';
import { Flame, Star } from 'lucide-react';
import type { SessionResult } from '../types/learning';
import { playTone } from '../utils/audio';

interface CompleteModalProps {
  result: SessionResult;
  streak: number;
  soundEnabled: boolean;
  onDone: () => void;
}

export const CompleteModal: React.FC<CompleteModalProps> = ({
  result,
  streak,
  soundEnabled,
  onDone,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    playTone('complete', soundEnabled);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#4AA802', '#0284C7', '#F59E0B', '#E11D48', '#9333EA'];
    const pieces = Array.from({ length: 65 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      r: Math.random() * 5 + 4,
      c: colors[Math.floor(Math.random() * colors.length)],
      vy: Math.random() * 3 + 2.2,
      vx: Math.random() * 2 - 1,
    }));

    let frame = 0;
    let rafId = 0;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.y += p.vy;
        p.x += p.vx;
      }
      frame += 1;
      if (frame < 120) {
        rafId = window.requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [soundEnabled]);

  const isGrandFinale100 = result.lessonId === 'u100_n7';
  const isGrandGraduation = result.lessonId === 'u50_n8' || isGrandFinale100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-modal-title"
      className="fixed inset-0 z-50 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-y-auto flex flex-col items-center justify-center p-6 text-center transition-colors"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-10"
      />

      <div className="relative z-20 max-w-md w-full space-y-6 animate-pop">
        <div>
          {isGrandGraduation ? (
            <div
              className="mx-auto mb-5 w-32 h-32 rounded-3xl flex flex-col items-center justify-center text-white shadow-xl border-b-4 border-[#78350F] ring-8 ring-amber-300/60"
              style={{
                background: isGrandFinale100
                  ? 'linear-gradient(135deg, #92400E 0%, #047857 100%)'
                  : 'linear-gradient(135deg, #92400E 0%, #B45309 100%)',
              }}
              aria-hidden="true"
            >
              <span className="text-5xl">{isGrandFinale100 ? '🏆' : '🏆'}</span>
              <span className="text-[10px] font-extrabold tracking-wider uppercase mt-1 text-amber-100">
                {isGrandFinale100 ? '100 UNITS' : '50 UNITS'}
              </span>
            </div>
          ) : (
            <div className="text-7xl mb-4" aria-hidden="true">
              {result.emoji}
            </div>
          )}
          <h2
            id="complete-modal-title"
            className={`text-2xl sm:text-3xl font-extrabold text-balance ${
              isGrandFinale100
                ? 'text-emerald-800 dark:text-amber-300'
                : isGrandGraduation
                  ? 'text-amber-800 dark:text-amber-300'
                  : 'text-[#357A00] dark:text-emerald-400'
            }`}
          >
            {result.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            {result.subtitle}
          </p>
        </div>

        {isGrandFinale100 && (
          <div
            data-testid="milestone-100-complete-banner"
            className="rounded-2xl p-4 border-2 border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 text-left space-y-1.5"
          >
            <div className="text-xs font-extrabold tracking-wide text-amber-900 dark:text-amber-300">
              100-യൂണിറ്റ് സമ്പൂർണ്ണ നാഴികക്കല്ല് പൂർത്തിയായി · النَّحْوُ + الصَّرْفُ + الْبَلَاغَةُ
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              അറബി അക്ഷരമാല മുതൽ ക്ലാസിക്കൽ-ആധുനിക സാഹിത്യവും ആഗോള വിജ്ഞാന സംവാദവും വരെയുള്ള 100 യൂണിറ്റുകളും നിങ്ങൾ സമ്പൂർണ്ണ മികവോടെ പൂർത്തിയാക്കി!
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-200 dark:border-amber-800/70 rounded-2xl p-4">
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">നേടിയ XP</div>
            <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 font-latin tabular-nums mt-1.5 flex items-center justify-center gap-1.5">
              <span>+{result.earnedXp}</span>
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" aria-hidden="true" />
            </div>
          </div>

          <div className="bg-orange-50 dark:bg-orange-950/40 border-2 border-orange-200 dark:border-orange-800/70 rounded-2xl p-4">
            <div className="text-xs font-bold text-orange-700 dark:text-orange-300">സ്ട്രീക്ക്</div>
            <div className="text-2xl font-extrabold text-orange-600 dark:text-orange-400 font-latin tabular-nums mt-1.5 flex items-center justify-center gap-1.5">
              <span>{streak}</span>
              <Flame className="w-5 h-5 fill-orange-500 text-orange-500" aria-hidden="true" />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            playTone('tap', soundEnabled);
            onDone();
          }}
          className={`btn-3d w-full py-4 rounded-2xl border-b-4 text-white font-extrabold text-base ${
            isGrandGraduation
              ? 'border-[#78350F] hover:brightness-110'
              : 'bg-[#4AA802] border-[#388000] hover:bg-[#429602]'
          }`}
          style={
            isGrandFinale100
              ? { background: 'linear-gradient(135deg, #92400E 0%, #047857 100%)' }
              : isGrandGraduation
                ? { background: 'linear-gradient(135deg, #92400E 0%, #B45309 100%)' }
                : undefined
          }
        >
          തുടരുക
        </button>
      </div>
    </div>
  );
};
