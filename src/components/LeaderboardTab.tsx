import React, { useEffect, useState } from 'react';
import { Flame, RefreshCw, Trophy, UserPlus, X } from 'lucide-react';
import type { LeaderboardEntry } from '../types/learning';
import { isValidRealLearnerName } from '../utils/learningEngine';
import { playTone } from '../utils/audio';

interface LeaderboardTabProps {
  entries: LeaderboardEntry[];
  currentUserName: string;
  loading?: boolean;
  soundEnabled?: boolean;
  onSaveRealName: (newName: string) => void;
  onRefresh?: () => void;
}

export const LeaderboardTab: React.FC<LeaderboardTabProps> = ({
  entries,
  currentUserName,
  loading = false,
  soundEnabled = true,
  onSaveRealName,
  onRefresh,
}) => {
  const hasRealName = isValidRealLearnerName(currentUserName);
  const [showNameModal, setShowNameModal] = useState(!hasRealName);
  const [draftName, setDraftName] = useState(hasRealName ? currentUserName : '');
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasRealName) {
      setShowNameModal(true);
    } else {
      setShowNameModal(false);
    }
  }, [hasRealName]);

  const userRank = entries.findIndex((e) => e.isCurrentUser) + 1;

  const handleSaveModalName = () => {
    const trimmed = draftName.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setNameError('ദയവായി നിങ്ങളുടെ യഥാർത്ഥ പേര് നൽകുക.');
      playTone('wrong', soundEnabled);
      return;
    }
    if (!isValidRealLearnerName(trimmed)) {
      setNameError('"പഠിതാവ്", "Guest", "Learner" പോലുള്ള പൊതുവായ പേരുകൾ ഉപയോഗിക്കരുത് — നിങ്ങളുടെ യഥാർത്ഥ പേര് നൽകുക.');
      playTone('wrong', soundEnabled);
      return;
    }
    setNameError(null);
    playTone('correct', soundEnabled);
    onSaveRealName(trimmed);
    setShowNameModal(false);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-5 sm:p-6 text-white border-b-4 border-orange-700 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-amber-50">
            തത്സമയ പഠന ലീഗ് · {entries.length} യഥാർത്ഥ പഠിതാക്കൾ
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-1 flex items-center gap-2">
            <Trophy className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span>ലീഡർബോർഡ്</span>
          </h1>
          <p className="text-sm text-amber-50 mt-1">
            പാഠങ്ങൾ പൂർത്തിയാക്കി കൂടുതൽ XP നേടി ഒന്നാം സ്ഥാനത്തേക്ക് എത്തൂ
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {userRank > 0 && (
            <div className="bg-white/15 border border-white/25 rounded-2xl px-4 py-2 text-center min-w-[88px]">
              <div className="text-[11px] font-semibold text-amber-50">നിങ്ങളുടെ റാങ്ക്</div>
              <div className="text-2xl font-extrabold font-latin tabular-nums leading-tight mt-0.5">
                #{userRank}
              </div>
            </div>
          )}

          {onRefresh && (
            <button
              type="button"
              onClick={() => {
                playTone('tap', soundEnabled);
                onRefresh();
              }}
              aria-label="ലീഡർബോർഡ് പുതുക്കുക"
              className="btn-3d bg-white/15 hover:bg-white/25 border border-white/30 rounded-xl px-3.5 py-2.5 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>പുതുക്കുക</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Real-Name Prompt Banner when user hasn't set a real name yet */}
      {!hasRealName && (
        <div
          data-testid="leaderboard-name-banner"
          className="bg-sky-50 dark:bg-sky-950/40 border-2 border-sky-200 dark:border-sky-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-[#0284C7] dark:text-sky-300 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                ലീഡർബോർഡിൽ നിങ്ങളുടെ പേര് ചേർക്കൂ
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                യഥാർത്ഥ പേര് നൽകിയ പഠിതാക്കൾ മാത്രമാണ് റാങ്ക് പട്ടികയിൽ കാണിക്കുക.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setNameError(null);
              setShowNameModal(true);
            }}
            className="btn-3d px-4 py-2.5 rounded-xl bg-[#4AA802] border-b-4 border-[#388000] hover:bg-[#429602] text-white font-extrabold text-xs whitespace-nowrap"
          >
            പേര് നൽകുക
          </button>
        </div>
      )}

      {/* Standings List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 transition-colors">
        {loading && entries.length === 0 ? (
          <div className="px-5 py-10 text-center space-y-2">
            <div className="inline-flex w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 items-center justify-center mx-auto">
              <RefreshCw className="w-5 h-5 animate-spin" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
              പഠിതാക്കളുടെ വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു...
            </p>
          </div>
        ) : entries.length === 0 ? (
          <div className="px-5 py-10 text-center space-y-3">
            <div className="text-3xl" aria-hidden="true">
              🏆
            </div>
            <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
              ഇതുവരെ ആരും ലീഡർബോർഡിൽ ചേർന്നിട്ടില്ല
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              നിങ്ങളുടെ യഥാർത്ഥ പേര് നൽകി പാഠങ്ങൾ പഠിച്ചു തുടങ്ങൂ — തത്സമയം റാങ്ക് പട്ടികയിൽ എത്താം.
            </p>
            {!hasRealName && (
              <button
                type="button"
                onClick={() => setShowNameModal(true)}
                className="btn-3d mt-2 px-5 py-2.5 rounded-xl bg-[#4AA802] border-b-4 border-[#388000] text-white font-extrabold text-xs"
              >
                പേര് നൽകി ചേരുക
              </button>
            )}
          </div>
        ) : (
          entries.map((entry, idx) => {
            const rank = idx + 1;
            const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

            return (
              <div
                key={entry.id}
                data-testid={entry.isCurrentUser ? 'leaderboard-current-user' : undefined}
                className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 first:rounded-t-2xl last:rounded-b-2xl transition-colors ${
                  entry.isCurrentUser
                    ? 'bg-[#F0FBE6] dark:bg-emerald-950/45'
                    : 'bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-8 flex items-center justify-center shrink-0">
                    {medal ? (
                      <span className="text-2xl" aria-label={`റാങ്ക് ${rank}`}>
                        {medal}
                      </span>
                    ) : (
                      <span className="font-extrabold text-sm text-slate-500 dark:text-slate-400 font-latin tabular-nums">
                        {rank}
                      </span>
                    )}
                  </div>

                  <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xl shrink-0">
                    <span aria-hidden="true">{entry.avatar}</span>
                  </div>

                  <div className="min-w-0">
                    <div className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                      {entry.name}
                      {entry.isCurrentUser && (
                        <span className="text-xs font-bold text-[#357A00] dark:text-emerald-400 ml-2">
                          · നിങ്ങൾ
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 font-latin tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
                        {entry.streak} ദിവസം
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.lessonsCount} പാഠങ്ങൾ</span>
                    </div>
                  </div>
                </div>

                <div className="font-extrabold text-amber-600 dark:text-amber-400 text-sm sm:text-base font-latin tabular-nums shrink-0">
                  {entry.xp} XP
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Real Name Entry Modal */}
      {showNameModal && !hasRealName && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leaderboard-name-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-700 animate-pop space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="leaderboard-name-modal-title"
                    className="text-lg font-extrabold text-slate-900 dark:text-slate-50"
                  >
                    ലീഡർബോർഡിൽ ചേരാം
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    യഥാർത്ഥ പേര് നൽകിയ പഠിതാക്കൾ മാത്രം
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNameModal(false)}
                aria-label="അടയ്ക്കുക"
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              നിങ്ങളുടെ സ്കോറും റാങ്കും മറ്റ് പഠിതാക്കളോടൊപ്പം കാണിക്കാൻ ദയവായി നിങ്ങളുടെ യഥാർത്ഥ പേര് നൽകുക.
            </p>

            <div>
              <label
                htmlFor="leaderboard-real-name-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                നിങ്ങളുടെ പേര്
              </label>
              <input
                id="leaderboard-real-name-input"
                type="text"
                maxLength={25}
                autoFocus
                value={draftName}
                onChange={(e) => {
                  setDraftName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveModalName();
                  if (e.key === 'Escape') setShowNameModal(false);
                }}
                placeholder="ഉദാ: സജ്ജാദ്, ഫാത്തിമ, ആഇശ..."
                aria-invalid={Boolean(nameError)}
                className={`w-full px-4 py-3 rounded-2xl border-2 text-sm font-bold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 ${
                  nameError
                    ? 'border-rose-500 focus:border-rose-500'
                    : 'border-slate-200 dark:border-slate-700 focus:border-[#4AA802]'
                }`}
              />
              {nameError && (
                <p
                  role="alert"
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-1.5"
                >
                  {nameError}
                </p>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowNameModal(false)}
                className="flex-1 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 font-bold text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                പിന്നീട്
              </button>
              <button
                type="button"
                onClick={handleSaveModalName}
                className="btn-3d flex-1 py-3 rounded-xl bg-[#4AA802] border-b-4 border-[#388000] hover:bg-[#429602] text-white font-extrabold text-sm"
              >
                സേവ് ചെയ്ത് ചേരുക
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
