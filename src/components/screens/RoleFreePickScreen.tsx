import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  EyeOff,
  Fingerprint,
  LayoutGrid,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  AppPreferences,
  AssignedPlayerRole,
  RevealMode,
  RoleBankItem,
  RoleDefinition,
  ScenarioVisualThemeId,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import {
  getReadableRoleColor,
  getRoleTeamLabel,
  hexToRgba,
  inferRoleTeam,
  toPersianDigits,
} from '../../utils/persian';
import {
  buildRandomCardThemes,
  getScenarioStageBackground,
  getThemePatternBackground,
  getThemePatternSize,
  resolveScenarioVisualTheme,
} from '../../utils/scenarioTheme';
import {
  playCardFlipSound,
  playConfirmClickSound,
  unlockAudioContext,
} from '../../utils/soundEngine';
import { RoleIcon } from '../RoleIcon';

type Phase = 'table' | 'reveal' | 'done-handoff';

interface RoleFreePickScreenProps {
  /** Shuffled role cards (playerName on each entry is ignored until pick) */
  deck: AssignedPlayerRole[];
  playerNames: string[];
  scenarioId?: string;
  scenarioName: string;
  tierLabel: string;
  customBankRoles?: RoleBankItem[];
  visualTheme?: ScenarioVisualThemeId;
  revealMode: RevealMode;
  preferences: AppPreferences;
  onComplete: (finalDeck: AssignedPlayerRole[]) => void;
  onAbortGame: () => void;
}

/**
 * Free-pick role distribution: all cards face-down on the table;
 * each player (seat order) chooses one unclaimed card, privately reveals it, then hands the phone on.
 */
export const RoleFreePickScreen: React.FC<RoleFreePickScreenProps> = ({
  deck,
  playerNames,
  scenarioId,
  scenarioName,
  tierLabel,
  customBankRoles = [],
  visualTheme,
  revealMode,
  preferences,
  onComplete,
  onAbortGame,
}) => {
  const total = deck.length;
  const [claimedByCard, setClaimedByCard] = useState<Array<number | null>>(() =>
    Array.from({ length: total }, () => null)
  );
  const [pickedRoles, setPickedRoles] = useState<Array<RoleDefinition | null>>(() =>
    Array.from({ length: total }, () => null)
  );
  const [phase, setPhase] = useState<Phase>('table');
  const [activeCardIndex, setActiveCardIndex] = useState<number | null>(null);
  const [isRoleVisible, setIsRoleVisible] = useState(false);

  const [holdRevealProgress, setHoldRevealProgress] = useState(0);
  const holdRevealTimerRef = useRef<number | null>(null);
  const holdRevealStartRef = useRef(0);

  const [holdAbortProgress, setHoldAbortProgress] = useState(0);
  const holdAbortTimerRef = useRef<number | null>(null);
  const holdAbortStartRef = useRef(0);

  const claimedCount = claimedByCard.filter((v) => v !== null).length;
  const currentSeatIndex = claimedCount; // next player to pick (0-based)
  const allClaimed = claimedCount >= total;

  const randomCardThemes = useMemo(() => buildRandomCardThemes(total), [total]);
  const holdDurationMs = Math.max(300, preferences.holdRevealMs || 650);

  useWakeLock(true);

  useEffect(() => {
    return () => {
      if (holdRevealTimerRef.current !== null) window.cancelAnimationFrame(holdRevealTimerRef.current);
      if (holdAbortTimerRef.current !== null) window.cancelAnimationFrame(holdAbortTimerRef.current);
    };
  }, []);

  const currentPlayerLabel =
    playerNames[currentSeatIndex]?.trim() ||
    `صندلی ${toPersianDigits(currentSeatIndex + 1)}`;

  const activeRole =
    activeCardIndex !== null ? deck[activeCardIndex]?.role : null;

  const resolvedTheme = resolveScenarioVisualTheme(
    visualTheme ?? preferences.cardVisualTheme,
    scenarioName
  );
  const isDark = preferences.themeMode !== 'light';
  const stageBackground = getScenarioStageBackground(resolvedTheme, isDark);

  const clearHoldReveal = () => {
    if (holdRevealTimerRef.current !== null) {
      window.cancelAnimationFrame(holdRevealTimerRef.current);
      holdRevealTimerRef.current = null;
    }
    setHoldRevealProgress(0);
  };

  const clearHoldAbort = () => {
    if (holdAbortTimerRef.current !== null) {
      window.cancelAnimationFrame(holdAbortTimerRef.current);
      holdAbortTimerRef.current = null;
    }
    setHoldAbortProgress(0);
  };

  const startHoldReveal = () => {
    if (isRoleVisible || revealMode !== 'hold') return;
    clearHoldReveal();
    holdRevealStartRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - holdRevealStartRef.current) / holdDurationMs);
      setHoldRevealProgress(p);
      if (p >= 1) {
        unlockAudioContext();
        playCardFlipSound();
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setIsRoleVisible(true);
        setHoldRevealProgress(0);
        holdRevealTimerRef.current = null;
        return;
      }
      holdRevealTimerRef.current = window.requestAnimationFrame(tick);
    };
    holdRevealTimerRef.current = window.requestAnimationFrame(tick);
  };

  const startHoldAbort = () => {
    clearHoldAbort();
    holdAbortStartRef.current = performance.now();
    const duration = 1200;
    const tick = (now: number) => {
      const p = Math.min(1, (now - holdAbortStartRef.current) / duration);
      setHoldAbortProgress(p);
      if (p >= 1) {
        holdAbortTimerRef.current = null;
        onAbortGame();
        return;
      }
      holdAbortTimerRef.current = window.requestAnimationFrame(tick);
    };
    holdAbortTimerRef.current = window.requestAnimationFrame(tick);
  };

  const handlePickCard = (cardIndex: number) => {
    if (phase !== 'table' || allClaimed) return;
    if (claimedByCard[cardIndex] !== null) return;
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    unlockAudioContext();
    setActiveCardIndex(cardIndex);
    setIsRoleVisible(false);
    setPhase('reveal');
  };

  const handleRevealTap = () => {
    if (phase !== 'reveal' || isRoleVisible) return;
    if (revealMode === 'hold') return;
    unlockAudioContext();
    playCardFlipSound();
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setIsRoleVisible(true);
  };

  const handleConfirmAndHide = () => {
    if (activeCardIndex === null || !activeRole || !isRoleVisible) return;
    playConfirmClickSound();
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);

    const seat = currentSeatIndex;
    const nextClaimed = claimedByCard.map((v, i) => (i === activeCardIndex ? seat : v));
    const nextPicked = pickedRoles.map((v, i) => (i === seat ? activeRole : v));
    setClaimedByCard(nextClaimed);
    setPickedRoles(nextPicked);
    setActiveCardIndex(null);
    setIsRoleVisible(false);
    clearHoldReveal();

    const nextClaimedCount = nextClaimed.filter((v) => v !== null).length;
    if (nextClaimedCount >= total) {
      const finalDeck: AssignedPlayerRole[] = Array.from({ length: total }, (_, seatIdx) => {
        const role = nextPicked[seatIdx]!;
        const name =
          playerNames[seatIdx]?.trim() || `بازیکن ${toPersianDigits(seatIdx + 1)}`;
        return {
          playerNumber: seatIdx + 1,
          playerName: name,
          role,
        };
      });
      onComplete(finalDeck);
      return;
    }
    setPhase('done-handoff');
  };

  const handleNextPlayer = () => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setPhase('table');
  };

  const gridCols =
    total <= 6 ? 'grid-cols-3' : total <= 12 ? 'grid-cols-4' : total <= 16 ? 'grid-cols-4' : 'grid-cols-5';

  // ---- Reveal overlay for selected card ----
  if (phase === 'reveal' && activeCardIndex !== null && activeRole) {
    const team = inferRoleTeam(activeRole);
    const roleColor = getReadableRoleColor(activeRole.color, isDark);
    const cardTheme = randomCardThemes[activeCardIndex % randomCardThemes.length];

    return (
      <div
        className="relative z-10 min-h-dvh flex flex-col transition-colors"
        style={{ background: stageBackground }}
      >
        <header className="pt-safe px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[0.65rem] font-bold text-slate-500 dark:text-slate-400 truncate">
              {scenarioName} · {tierLabel}
            </p>
            <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
              انتخاب کارت · {currentPlayerLabel}
            </p>
          </div>
          <button
            type="button"
            onPointerDown={startHoldAbort}
            onPointerUp={clearHoldAbort}
            onPointerLeave={clearHoldAbort}
            onPointerCancel={clearHoldAbort}
            className="relative min-h-11 min-w-11 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center"
            aria-label="لغو بازی"
          >
            <X className="w-5 h-5" />
            {holdAbortProgress > 0 && (
              <span
                className="absolute inset-0 rounded-xl border-2 border-rose-500 pointer-events-none"
                style={{
                  clipPath: `inset(${(1 - holdAbortProgress) * 100}% 0 0 0)`,
                }}
              />
            )}
          </button>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center px-4 pb-8">
          <p className="mb-3 text-xs font-bold text-slate-600 dark:text-slate-300 text-center">
            {isRoleVisible
              ? 'نقش را فقط خودتان ببینید، سپس پنهان کنید'
              : revealMode === 'hold'
                ? 'برای دیدن نقش، انگشت را روی کارت نگه دارید'
                : 'برای دیدن نقش، روی کارت بزنید'}
          </p>

          <motion.button
            type="button"
            onClick={handleRevealTap}
            onPointerDown={() => {
              if (revealMode === 'hold' && !isRoleVisible) startHoldReveal();
            }}
            onPointerUp={clearHoldReveal}
            onPointerLeave={clearHoldReveal}
            onPointerCancel={clearHoldReveal}
            className="relative w-full max-w-sm aspect-[3/4] max-h-[58dvh] rounded-3xl border-2 shadow-xl overflow-hidden cursor-pointer select-none"
            style={{
              borderColor: isRoleVisible ? roleColor : 'rgba(245,158,11,0.45)',
              background: isRoleVisible
                ? `linear-gradient(160deg, ${hexToRgba(roleColor, isDark ? 0.22 : 0.12)}, ${
                    isDark ? '#121620' : '#fff'
                  })`
                : isDark
                  ? '#0E121B'
                  : '#F8F6F2',
            }}
            whileTap={{ scale: 0.98 }}
          >
            {!isRoleVisible && (
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage: getThemePatternBackground(cardTheme, isDark),
                  backgroundSize: getThemePatternSize(cardTheme.pattern),
                }}
              />
            )}
            {revealMode === 'hold' && !isRoleVisible && holdRevealProgress > 0 && (
              <div className="absolute inset-x-6 bottom-6 h-1.5 rounded-full bg-black/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400"
                  style={{ width: `${holdRevealProgress * 100}%` }}
                />
              </div>
            )}
            <div className="relative z-10 h-full flex flex-col items-center justify-center gap-3 p-6">
              {isRoleVisible ? (
                <>
                  <div
                    className="w-20 h-20 rounded-2xl flex items-center justify-center border"
                    style={{
                      backgroundColor: hexToRgba(roleColor, 0.18),
                      borderColor: hexToRgba(roleColor, 0.45),
                    }}
                  >
                    <RoleIcon
                      name={activeRole.icon}
                      className="w-11 h-11"
                      style={{ color: roleColor }}
                      strokeWidth={1.9}
                    />
                  </div>
                  <h2
                    className={`font-black text-center ${
                      preferences.largeRevealFont ? 'text-3xl' : 'text-2xl'
                    } text-slate-900 dark:text-white`}
                  >
                    {activeRole.name}
                  </h2>
                  {preferences.showRoleTeamBadgeOnReveal && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border"
                      style={{
                        color: roleColor,
                        borderColor: hexToRgba(roleColor, 0.4),
                        backgroundColor: hexToRgba(roleColor, 0.12),
                      }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {getRoleTeamLabel(team)}
                    </span>
                  )}
                  {activeRole.description?.trim() && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 text-center leading-relaxed max-w-[90%]">
                      {activeRole.description}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <Fingerprint className="w-14 h-14 text-amber-500/90" />
                  <p className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                    کارت مخفی
                  </p>
                  <p className="text-[0.7rem] text-slate-500 dark:text-slate-400">
                    {revealMode === 'hold' ? 'نگه دارید' : 'ضربه بزنید'}
                  </p>
                </>
              )}
            </div>
          </motion.button>

          {isRoleVisible && (
            <button
              type="button"
              onClick={handleConfirmAndHide}
              className="mt-5 w-full max-w-sm min-h-13 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <EyeOff className="w-5 h-5" />
              <span>نقش را پنهان کن و ادامه بده</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---- Handoff between players ----
  if (phase === 'done-handoff') {
    return (
      <div
        className="relative z-10 min-h-dvh flex flex-col items-center justify-center px-5 transition-colors"
        style={{ background: stageBackground }}
      >
        <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-[#121620]/95 p-6 shadow-xl text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Check className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            نقش پنهان شد
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            گوشی را به نفر بعدی بدهید.
            <br />
            <span className="font-extrabold text-amber-700 dark:text-amber-300">
              نوبت: {currentPlayerLabel}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {toPersianDigits(claimedCount)} از {toPersianDigits(total)} کارت برداشته شده
          </p>
          <button
            type="button"
            onClick={handleNextPlayer}
            className="w-full min-h-12 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
          >
            نمایش میز کارت‌ها
          </button>
        </div>
      </div>
    );
  }

  // ---- Table of face-down cards ----
  return (
    <div
      className="relative z-10 min-h-dvh flex flex-col transition-colors"
      style={{ background: stageBackground }}
    >
      <header className="sticky top-0 z-20 pt-safe px-3 sm:px-5 py-2.5 bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[0.65rem] font-bold text-slate-500 dark:text-slate-400 truncate">
                انتخاب آزاد کارت · {scenarioName}
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                نوبت: {currentPlayerLabel}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-extrabold tabular-nums text-slate-700 dark:text-slate-200 rounded-lg bg-slate-100 dark:bg-white/8 px-2.5 py-1.5">
              {toPersianDigits(claimedCount)}/{toPersianDigits(total)}
            </span>
            <button
              type="button"
              onPointerDown={startHoldAbort}
              onPointerUp={clearHoldAbort}
              onPointerLeave={clearHoldAbort}
              onPointerCancel={clearHoldAbort}
              className="relative min-h-10 min-w-10 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center"
              aria-label="لغو"
            >
              <X className="w-4.5 h-4.5" />
              {holdAbortProgress > 0 && (
                <span
                  className="absolute inset-0 rounded-xl border-2 border-rose-500 pointer-events-none"
                  style={{
                    clipPath: `inset(${(1 - holdAbortProgress) * 100}% 0 0 0)`,
                  }}
                />
              )}
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-[0.7rem] text-slate-600 dark:text-slate-400 leading-relaxed">
          یک کارت رو به پایین انتخاب کنید. نقش فقط برای خودتان نمایش داده می‌شود.
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 pb-keyboard-safe">
        <div className={`grid ${gridCols} gap-2.5 sm:gap-3 max-w-2xl mx-auto`}>
          {deck.map((_, cardIndex) => {
            const claimedBy = claimedByCard[cardIndex];
            const isTaken = claimedBy !== null;
            const theme = randomCardThemes[cardIndex % randomCardThemes.length];
            return (
              <button
                key={cardIndex}
                type="button"
                disabled={isTaken || phase !== 'table'}
                onClick={() => handlePickCard(cardIndex)}
                className={`relative aspect-[3/4] rounded-2xl border-2 overflow-hidden transition-all cursor-pointer disabled:cursor-default ${
                  isTaken
                    ? 'opacity-40 border-slate-300 dark:border-white/10 grayscale'
                    : 'border-amber-500/40 hover:border-amber-400 active:scale-[0.97] shadow-md'
                }`}
                style={{
                  background: isDark ? '#0E121B' : '#F8F6F2',
                }}
              >
                {!isTaken && (
                  <div
                    className="absolute inset-0 opacity-35"
                    style={{
                      backgroundImage: getThemePatternBackground(theme, isDark),
                      backgroundSize: getThemePatternSize(theme.pattern),
                    }}
                  />
                )}
                <div className="relative z-10 h-full flex flex-col items-center justify-center gap-1.5 p-2">
                  {isTaken ? (
                    <>
                      <Check className="w-6 h-6 text-slate-400" />
                      <span className="text-[0.65rem] font-bold text-slate-500 dark:text-slate-400 text-center leading-tight">
                        برداشته‌شده
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-6 h-6 text-amber-500/90" />
                      <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
                        {toPersianDigits(cardIndex + 1)}
                      </span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
