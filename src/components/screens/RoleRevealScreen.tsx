import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight, Check, EyeOff, Fingerprint, ShieldCheck, Sparkles, Tag, Timer, X } from 'lucide-react';
import { useWakeLock } from '../../hooks/useWakeLock';
import {
  AppPreferences,
  AssignedPlayerRole,
  RevealMode,
  RoleBankItem,
  ScenarioVisualThemeId,
} from '../../types/game';
import { resolveRoleCardMeta } from '../../utils/roleBank';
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
  resolveCardBackSrc,
  resolveCardFaceSrc,
} from '../../utils/scenarioCardAssets';
import {
  playCardFlipSound,
  playConfirmClickSound,
  unlockAudioContext,
} from '../../utils/soundEngine';
import { RoleIcon } from '../RoleIcon';

interface RoleRevealScreenProps {
  deck: AssignedPlayerRole[];
  scenarioId?: string;
  scenarioName: string;
  /** Optional shared card-back image for this scenario */
  roleCardBackImage?: string;
  tierLabel: string;
  customBankRoles?: RoleBankItem[];
  visualTheme?: ScenarioVisualThemeId;
  revealMode: RevealMode;
  preferences: AppPreferences;
  initialIndex?: number;
  onProgressChange?: (nextIndex: number) => void;
  onComplete: () => void;
  onAbortGame: () => void;
}

const HOLD_EXIT_DURATION_MS = 1200;

export const RoleRevealScreen: React.FC<RoleRevealScreenProps> = ({
  deck,
  scenarioId,
  scenarioName,
  roleCardBackImage,
  tierLabel,
  customBankRoles = [],
  visualTheme,
  revealMode,
  preferences,
  initialIndex = 0,
  onProgressChange,
  onComplete,
  onAbortGame,
}) => {
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.max(0, Math.min(initialIndex, Math.max(0, deck.length - 1)))
  );
  const [revealedIndex, setRevealedIndex] = useState<number | null>(null);
  const [autoHideRemaining, setAutoHideRemaining] = useState<number>(0);

  const [holdAbortProgress, setHoldAbortProgress] = useState(0);
  const holdAbortTimerRef = useRef<number | null>(null);
  const holdAbortStartRef = useRef<number>(0);

  const [holdRevealProgress, setHoldRevealProgress] = useState(0);
  const holdRevealTimerRef = useRef<number | null>(null);
  const holdRevealStartRef = useRef<number>(0);
  const [faceImgFailed, setFaceImgFailed] = useState(false);
  const [backImgFailed, setBackImgFailed] = useState(false);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const onProgressChangeRef = useRef(onProgressChange);
  onProgressChangeRef.current = onProgressChange;

  const randomCardThemes = useMemo(
    () => buildRandomCardThemes(deck.length),
    [deck]
  );

  const totalPlayers = deck.length;
  const currentAssignment = deck[currentIndex];
  const isRevealed = revealedIndex === currentIndex;
  const holdDurationMs = Math.max(300, preferences.holdRevealMs || 650);

  // Prevent screen from sleeping while passing phone around the table
  useWakeLock(true);

  useEffect(() => {
    return () => {
      if (holdAbortTimerRef.current !== null) {
        window.cancelAnimationFrame(holdAbortTimerRef.current);
      }
      if (holdRevealTimerRef.current !== null) {
        window.cancelAnimationFrame(holdRevealTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setFaceImgFailed(false);
    setBackImgFailed(false);
  }, [currentIndex, scenarioId, roleCardBackImage]);

  const advanceToNextPlayer = () => {
    if (currentIndex >= totalPlayers - 1) {
      onCompleteRef.current();
    } else {
      const nextIndex = currentIndex + 1;
      setRevealedIndex(null);
      setCurrentIndex(nextIndex);
      onProgressChangeRef.current?.(nextIndex);
    }
  };

  const handleConfirmNext = () => {
    if (!isRevealed) return;
    unlockAudioContext();
    playConfirmClickSound();
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    advanceToNextPlayer();
  };

  // Deterministic Auto-Hide Role Countdown when player leaves screen open
  useEffect(() => {
    const limit = preferences.autoHideAfterSeconds;
    if (!isRevealed || limit <= 0) {
      setAutoHideRemaining(0);
      return;
    }

    setAutoHideRemaining(limit);
    let left = limit;
    const interval = window.setInterval(() => {
      left -= 1;
      setAutoHideRemaining(Math.max(0, left));
      if (left <= 0) {
        window.clearInterval(interval);
        if (currentIndex >= totalPlayers - 1) {
          onCompleteRef.current();
        } else {
          const nextIndex = currentIndex + 1;
          setRevealedIndex(null);
          setCurrentIndex(nextIndex);
          onProgressChangeRef.current?.(nextIndex);
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRevealed, currentIndex, totalPlayers, preferences.autoHideAfterSeconds]);

  const startHoldAbort = () => {
    holdAbortStartRef.current = performance.now();
    const tick = (now: number) => {
      const elapsed = now - holdAbortStartRef.current;
      const ratio = Math.min(1, elapsed / HOLD_EXIT_DURATION_MS);
      setHoldAbortProgress(ratio);
      if (ratio >= 1) {
        holdAbortTimerRef.current = null;
        triggerHaptic('warning', preferences.hapticFeedbackEnabled);
        onAbortGame();
        return;
      }
      holdAbortTimerRef.current = window.requestAnimationFrame(tick);
    };
    holdAbortTimerRef.current = window.requestAnimationFrame(tick);
  };

  const cancelHoldAbort = () => {
    if (holdAbortTimerRef.current !== null) {
      window.cancelAnimationFrame(holdAbortTimerRef.current);
      holdAbortTimerRef.current = null;
    }
    setHoldAbortProgress(0);
  };

  const triggerReveal = () => {
    if (isRevealed) return;
    unlockAudioContext();
    playCardFlipSound();
    triggerHaptic('roleReveal', preferences.hapticFeedbackEnabled);
    setHoldRevealProgress(0);
    setRevealedIndex(currentIndex);
  };

  const handleTapToReveal = () => {
    if (revealMode === 'hold') return;
    triggerReveal();
  };

  const startHoldReveal = () => {
    unlockAudioContext();
    if (revealMode !== 'hold' || isRevealed) return;
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    holdRevealStartRef.current = performance.now();
    const tick = (now: number) => {
      const elapsed = now - holdRevealStartRef.current;
      const ratio = Math.min(1, elapsed / holdDurationMs);
      setHoldRevealProgress(ratio);
      if (ratio >= 1) {
        holdRevealTimerRef.current = null;
        triggerReveal();
        return;
      }
      holdRevealTimerRef.current = window.requestAnimationFrame(tick);
    };
    holdRevealTimerRef.current = window.requestAnimationFrame(tick);
  };

  const cancelHoldReveal = () => {
    if (holdRevealTimerRef.current !== null) {
      window.cancelAnimationFrame(holdRevealTimerRef.current);
      holdRevealTimerRef.current = null;
    }
    setHoldRevealProgress(0);
  };

  if (!currentAssignment) {
    return null;
  }

  const { role, playerName, playerNumber } = currentAssignment;
  const isDark = preferences.themeMode !== 'light';
  const themeConfig =
    !visualTheme || visualTheme === 'auto'
      ? randomCardThemes[currentIndex] ?? resolveScenarioVisualTheme(visualTheme, scenarioName)
      : resolveScenarioVisualTheme(visualTheme, scenarioName);
  const themeAccent = isDark ? themeConfig.accentHex : themeConfig.lightAccentHex;
  const themeBorderTint = hexToRgba(themeAccent, isDark ? 0.45 : 0.38);
  const themeGlowStrong = hexToRgba(themeConfig.accentHex, isDark ? 0.36 : 0.24);
  const themeGlowSoft = hexToRgba(themeConfig.accentHex, isDark ? 0.2 : 0.14);
  const stageBackground = getScenarioStageBackground(themeConfig, isDark);
  const cardBackground = isDark ? themeConfig.darkCardBg : themeConfig.lightCardBg;
  const patternBackground = getThemePatternBackground(themeConfig, isDark);
  const patternSize = getThemePatternSize(themeConfig.pattern);

  const readableColor = getReadableRoleColor(role.color, isDark);
  const displayName = playerName || `بازیکن ${toPersianDigits(playerNumber)}`;
  const glowStrong = hexToRgba(role.color, isDark ? 0.36 : 0.22);
  const glowSoft = hexToRgba(role.color, isDark ? 0.18 : 0.14);
  const borderTint = hexToRgba(readableColor, 0.52);
  const teamLabel = getRoleTeamLabel(inferRoleTeam(role));
  const cardMeta = resolveRoleCardMeta(role, scenarioId, scenarioName, customBankRoles);
  const sid = scenarioId || '';
  const roleWithFace = role as typeof role & { cardFaceImage?: string };
  const cardFaceSrc = sid
    ? resolveCardFaceSrc({ enabled: preferences.showRoleCardImages !== false, scenarioId: sid, role: roleWithFace })
    : roleWithFace.cardFaceImage || null;
  const cardBackSrc = sid
    ? resolveCardBackSrc({ enabled: preferences.showRoleCardImages !== false, scenarioId: sid, scenarioBack: roleCardBackImage })
    : roleCardBackImage || null;

  return (
    <div
      className="min-h-dvh flex flex-col px-4 pt-safe-page py-5 pb-safe sm:px-6 sm:py-8 select-none transition-colors"
      style={{ background: stageBackground }}
    >
      {/* Top quiet header */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums min-w-0">
          <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
            نفر {toPersianDigits(currentIndex + 1)} از {toPersianDigits(totalPlayers)}
          </span>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
          <span className="font-medium leading-snug truncate" style={{ color: themeAccent }}>
            {scenarioName} ({tierLabel})
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('warning', preferences.hapticFeedbackEnabled);
            onAbortGame();
          }}
          className="relative inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 min-h-10 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
          title="خروج از توزیع نقش"
          aria-label="خروج از توزیع نقش"
        >
          <X className="w-3.5 h-3.5" />
          <span>خروج</span>
        </button>
      </header>

      {/* Main Focal Stage: 3D Flip on Reveal (instant switch without fade-out) */}
      <main className="w-full max-w-xl mx-auto flex-1 flex flex-col justify-center gap-3 py-2.5 sm:py-4">
        <div style={{ perspective: '1200px' }} className="w-full">
          <div
            key={`card-slot-${currentIndex}`}
            className="w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
              <motion.div
                initial={false}
                animate={{ rotateY: isRevealed ? 180 : 0 }}
                transition={{
                  duration: 0.56,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ transformStyle: 'preserve-3d' }}
                className="grid w-full"
              >
                {/* Card Front (Face-down Cover) */}
                <button
                  type="button"
                  onClick={handleTapToReveal}
                  onPointerDown={startHoldReveal}
                  onPointerUp={cancelHoldReveal}
                  onPointerLeave={cancelHoldReveal}
                  onPointerCancel={cancelHoldReveal}
                  disabled={isRevealed}
                  tabIndex={isRevealed ? -1 : 0}
                  aria-hidden={isRevealed}
                  className="col-start-1 row-start-1 relative overflow-hidden group w-full min-h-[19.5rem] sm:min-h-[25rem] rounded-3xl p-5 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer active:scale-[0.985] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg)',
                    pointerEvents: isRevealed ? 'none' : 'auto',
                    background: cardBackground,
                    border: `2px solid ${themeBorderTint}`,
                    boxShadow: isDark
                      ? `0 24px 64px -18px ${themeGlowStrong}, inset 0 1px 0 0 rgba(255,255,255,0.1)`
                      : `0 20px 50px -18px ${themeGlowStrong}`,
                  }}
                >
                  {/* Custom card-back image when available */}
                  {cardBackSrc && !backImgFailed ? (
                    <img
                      src={cardBackSrc}
                      alt=""
                      className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                      onError={() => setBackImgFailed(true)}
                    />
                  ) : (
                    <>
                      {/* Theme texture overlay */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          backgroundImage: patternBackground,
                          backgroundSize: patternSize,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(circle at 50% 44%, ${themeGlowSoft} 0%, transparent 66%)`,
                        }}
                      />
                    </>
                  )}

                  {/* Ornamental double border & corner accents */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3 rounded-2xl border"
                    style={{ borderColor: hexToRgba(themeAccent, isDark ? 0.34 : 0.28) }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-4.5 rounded-xl border border-dashed"
                    style={{ borderColor: hexToRgba(themeConfig.secondaryHex, isDark ? 0.3 : 0.22) }}
                  />

                  {revealMode === 'hold' && holdRevealProgress > 0 && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none origin-bottom transition-none"
                      style={{
                        backgroundColor: hexToRgba(themeConfig.accentHex, 0.18),
                        transform: `scaleY(${holdRevealProgress})`,
                      }}
                    />
                  )}

                  <div
                    className="relative z-10 text-sm font-extrabold mb-1.5 tabular-nums"
                    style={{ color: themeAccent }}
                  >
                    نوبت «{displayName}»
                  </div>

                  <h1
                    className={`relative z-10 font-extrabold text-slate-900 dark:text-white leading-snug text-balance mb-3.5 ${
                      preferences.largeRevealFont ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-3xl'
                    }`}
                  >
                    {revealMode === 'hold'
                      ? 'انگشتت را نگه دار تا نقشت دیده شود'
                      : 'صفحه را لمس کن'}
                  </h1>

                  <div className="relative z-10 mb-3.5 flex items-center justify-center">
                    <div
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center transition-transform group-hover:scale-105"
                      style={{
                        background: `radial-gradient(circle, ${themeGlowSoft} 0%, ${hexToRgba(themeConfig.secondaryHex, 0.14)} 100%)`,
                        border: `2px solid ${themeBorderTint}`,
                        boxShadow: `0 0 36px ${themeGlowSoft}`,
                      }}
                    >
                      {revealMode === 'hold' ? (
                        <ShieldCheck
                          className="w-10 h-10 sm:w-11 sm:h-11"
                          style={{ color: themeAccent }}
                          strokeWidth={1.75}
                        />
                      ) : (
                        <Fingerprint
                          className="w-10 h-10 sm:w-11 sm:h-11"
                          style={{ color: themeAccent }}
                          strokeWidth={1.75}
                        />
                      )}
                    </div>
                  </div>

                  <p className="relative z-10 text-xs sm:text-sm text-slate-700 dark:text-slate-300 max-w-xs leading-relaxed">
                    {revealMode === 'hold'
                      ? `در خلوت حدود ${toPersianDigits((holdDurationMs / 1000).toFixed(1))} ثانیه نگه دار.`
                      : 'در خلوت برای دیدن نقشت لمس کن.'}
                  </p>

                  <div
                    className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-xs font-bold"
                    style={{ color: themeAccent }}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>
                      {revealMode === 'hold' ? 'حالت امن: نگه‌داشتن' : 'نمایش محرمانه'}
                    </span>
                  </div>
                </button>

                {/* Card Back (Revealed Role Card at 180deg) */}
                <div
                  aria-hidden={!isRevealed}
                  className="col-start-1 row-start-1 relative w-full min-h-[19.5rem] sm:min-h-[25rem] rounded-3xl p-5 sm:p-8 flex flex-col items-center justify-center text-center overflow-hidden"
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    pointerEvents: isRevealed ? 'auto' : 'none',
                    background: cardBackground,
                    border: `2px solid ${borderTint}`,
                    boxShadow: isDark
                      ? `0 0 68px -12px ${glowStrong}, inset 0 1px 0 0 rgba(255,255,255,0.08)`
                      : `0 18px 48px -16px ${glowStrong}`,
                  }}
                >
                  {isRevealed && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          backgroundImage: patternBackground,
                          backgroundSize: patternSize,
                          opacity: 0.7,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-3 rounded-2xl border"
                        style={{ borderColor: hexToRgba(readableColor, 0.24) }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(circle at 50% 42%, ${glowSoft} 0%, transparent 68%)`,
                        }}
                      />

                      {preferences.autoHideAfterSeconds > 0 && autoHideRemaining > 0 && (
                        <div className="relative z-10 mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          <Timer className="w-3.5 h-3.5" />
                          <span>قفل خودکار تا {toPersianDigits(autoHideRemaining)} ثانیه</span>
                        </div>
                      )}

                      {/* 1. شماره صندلی: ساید */}
                      <p className="relative z-10 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5 tabular-nums">
                        صندلی {toPersianDigits(playerNumber)}: {teamLabel}
                      </p>

                      {/* 2. عنوان نقش و نام‌های جایگزین */}
                      <h1
                        className={`relative z-10 font-extrabold tracking-tight text-balance ${
                          cardMeta.alternateNames.length > 0 ? 'mb-1.5' : 'mb-3.5'
                        } ${
                          preferences.largeRevealFont
                            ? 'text-3xl sm:text-5xl'
                            : 'text-2xl sm:text-4xl'
                        }`}
                        style={{
                          color: readableColor,
                          textShadow: isDark ? `0 0 28px ${glowStrong}` : 'none',
                        }}
                      >
                        {role.name}
                      </h1>

                      {cardMeta.alternateNames.length > 0 && (
                        <div className="relative z-10 mb-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-300/70 dark:border-white/15 bg-white/70 dark:bg-black/30 px-2.5 py-0.5 text-[0.6875rem] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                          <Tag className="w-3 h-3 shrink-0 opacity-80" />
                          <span>
                            نام‌های دیگر: {cardMeta.alternateNames.join('، ')}
                          </span>
                        </div>
                      )}

                      {/* 3. تصویر کارت نقش یا آیکون */}
                      {cardFaceSrc && !faceImgFailed ? (
                        <div className="relative z-10 w-[min(72%,11rem)] aspect-[3/4] max-h-44 rounded-2xl overflow-hidden mb-3.5 border shadow-md"
                          style={{ borderColor: borderTint, boxShadow: `0 0 28px ${glowSoft}` }}
                        >
                          <img
                            src={cardFaceSrc}
                            alt={role.name}
                            className="w-full h-full object-cover"
                            onError={() => setFaceImgFailed(true)}
                          />
                        </div>
                      ) : (
                        <div
                          className="relative z-10 w-20 h-20 rounded-2xl flex items-center justify-center mb-3.5"
                          style={{
                            backgroundColor: glowSoft,
                            border: `1.5px solid ${borderTint}`,
                            boxShadow: `0 0 32px ${glowSoft}`,
                          }}
                        >
                          <RoleIcon
                            name={role.icon}
                            className="w-10 h-10"
                            style={{ color: readableColor }}
                            strokeWidth={1.9}
                          />
                        </div>
                      )}

                      {/* 4. توضیحات نقش */}
                      <p
                        className={`relative z-10 text-slate-700 dark:text-slate-200 leading-relaxed max-w-md ${
                          preferences.largeRevealFont ? 'text-base sm:text-xl' : 'text-sm sm:text-lg'
                        }`}
                      >
                        {role.description || 'توضیحی برای این نقش ثبت نشده است.'}
                      </p>

                      {cardMeta.counterpartRole && (
                        <div className="relative z-10 mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 max-w-md text-xs sm:text-sm text-rose-900 dark:text-rose-200 leading-relaxed inline-flex items-center gap-1.5">
                          <ArrowLeftRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0" />
                          <span>
                            <span className="font-extrabold">نقش مقابل: </span>
                            {cardMeta.counterpartRole}
                          </span>
                        </div>
                      )}

                      {cardMeta.specialAbility && (
                        <div className="relative z-10 mt-2.5 rounded-2xl border border-purple-500/35 bg-purple-500/12 px-3.5 py-2 max-w-md text-xs sm:text-sm text-purple-900 dark:text-purple-200 leading-relaxed flex items-start gap-1.5 text-right">
                          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-300 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-extrabold">توانایی ویژه: </span>
                            {cardMeta.specialAbility}
                          </div>
                        </div>
                      )}

                      {role.roleplayTip && (
                        <div className="relative z-10 mt-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 max-w-md text-xs sm:text-sm text-amber-900 dark:text-amber-200 leading-relaxed">
                          <span className="font-extrabold">نکته: </span>
                          {role.roleplayTip}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </motion.div>
          </div>
        </div>

        {/* Thumb-Zone Confirmation CTA closely paired with card */}
        <div className="w-full min-h-14 flex items-center">
          {isRevealed ? (
            <button
              key={`confirm-btn-${currentIndex}`}
              type="button"
              onClick={handleConfirmNext}
              className="w-full min-h-14 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg transition-transform cursor-pointer"
              style={{
                backgroundColor: isDark ? themeConfig.accentHex : undefined,
                boxShadow: `0 12px 30px -10px ${themeGlowStrong}`,
              }}
            >
              <Check className="w-6 h-6" strokeWidth={2.5} />
              <span>متوجه شدم / نفر بعدی</span>
            </button>
          ) : (
            <div
              key={`hint-text-${currentIndex}`}
              className="w-full min-h-11 flex items-center justify-center text-xs text-slate-600 dark:text-slate-400"
            >
              پس از تایید، بازگشت به نفر قبل ممکن نیست
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
