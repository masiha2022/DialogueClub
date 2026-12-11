import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  EyeOff,
  Fingerprint,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AppPreferences,
  BuiltInRoleIconName,
  LastMoveCard,
  ScenarioVisualThemeId,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { getReadableRoleColor, hexToRgba, toPersianDigits } from '../../utils/persian';
import {
  getScenarioStageBackground,
  getThemePatternBackground,
  getThemePatternSize,
  resolveScenarioVisualTheme,
  SCENARIO_VISUAL_THEMES,
  ScenarioVisualThemeConfig,
} from '../../utils/scenarioTheme';
import {
  playCardFlipSound,
  playConfirmClickSound,
  unlockAudioContext,
} from '../../utils/soundEngine';
import { RoleIcon } from '../RoleIcon';

const THEME_VALUES = Object.values(SCENARIO_VISUAL_THEMES);

export interface LastMoveCardVisualMeta {
  icon: BuiltInRoleIconName;
  colorHex: string;
  subtitle: string;
}

export function getLastMoveCardVisualMeta(card: LastMoveCard): LastMoveCardVisualMeta {
  const id = card.id.toLowerCase();
  const title = card.title.trim();

  if (id === 'lm-green-mile' || title.includes('مسیر سبز')) {
    return {
      icon: 'shield-alert',
      colorHex: '#10B981',
      subtitle: 'مصونیت یا استعلام ویژه',
    };
  }
  if (id === 'lm-handcuffs' || title.includes('دستبند')) {
    return {
      icon: 'lock',
      colorHex: '#F59E0B',
      subtitle: 'قفل توانایی شب',
    };
  }
  if (id === 'lm-identity-reveal' || title.includes('افشای هویت')) {
    return {
      icon: 'eye',
      colorHex: '#38BDF8',
      subtitle: 'استعلام و کشف هویت',
    };
  }
  if (id === 'lm-beautiful-mind' || title.includes('ذهن زیبا')) {
    return {
      icon: 'sparkles',
      colorHex: '#C084FC',
      subtitle: 'حدس نقش و بازگشت به بازی',
    };
  }
  if (id === 'lm-silence-lambs' || title.includes('سکوت')) {
    return {
      icon: 'ban',
      colorHex: '#FB7185',
      subtitle: 'سکوت در روز آینده',
    };
  }
  if (id === 'lm-final-shot' || title.includes('شلیک')) {
    return {
      icon: 'crosshair',
      colorHex: '#EF4444',
      subtitle: 'تیر مستقیم',
    };
  }
  if (id === 'lm-face-off' || title.includes('چهره')) {
    return {
      icon: 'venetian-mask',
      colorHex: '#EC4899',
      subtitle: 'تعویض مخفی نقش',
    };
  }
  if (id === 'lm-lie-redirect' || title.includes('مسیر رای') || title.includes('رای')) {
    return {
      icon: 'gavel',
      colorHex: '#FB923C',
      subtitle: 'انتقال حکم خروج',
    };
  }

  return {
    icon: 'scroll-text',
    colorHex: '#F59E0B',
    subtitle: 'کارت حرکت آخر',
  };
}

export function resolveLastMoveVisualTheme(
  themeId: ScenarioVisualThemeId | undefined,
  slotIndex = 0
): ScenarioVisualThemeConfig {
  if (!themeId || themeId === 'auto') {
    const safeIdx = Math.abs(slotIndex) % THEME_VALUES.length;
    return THEME_VALUES[safeIdx] ?? SCENARIO_VISUAL_THEMES.godfather;
  }
  return resolveScenarioVisualTheme(themeId, 'کارت حرکت آخر');
}

interface LastMoveCardMiniCoverProps {
  slotIndex: number;
  themeId?: ScenarioVisualThemeId;
  isDark: boolean;
  isHoldMode?: boolean;
  onSelect: () => void;
}

export const LastMoveCardMiniCover: React.FC<LastMoveCardMiniCoverProps> = ({
  slotIndex,
  themeId,
  isDark,
  isHoldMode = false,
  onSelect,
}) => {
  const themeConfig = resolveLastMoveVisualTheme(themeId, slotIndex);
  const themeAccent = isDark ? themeConfig.accentHex : themeConfig.lightAccentHex;
  const borderTint = hexToRgba(themeAccent, isDark ? 0.45 : 0.38);
  const glowSoft = hexToRgba(themeConfig.accentHex, isDark ? 0.22 : 0.14);
  const cardBackground = isDark ? themeConfig.darkCardBg : themeConfig.lightCardBg;
  const patternBackground = getThemePatternBackground(themeConfig, isDark);
  const patternSize = getThemePatternSize(themeConfig.pattern);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative overflow-hidden w-full min-h-[5.5rem] sm:min-h-[6.25rem] rounded-2xl p-2 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer active:scale-[0.95] hover:-translate-y-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      style={{
        background: cardBackground,
        border: `1.5px solid ${borderTint}`,
        boxShadow: isDark
          ? `0 10px 26px -12px ${hexToRgba(themeConfig.accentHex, 0.38)}, inset 0 1px 0 0 rgba(255,255,255,0.08)`
          : `0 8px 20px -12px ${hexToRgba(themeConfig.accentHex, 0.35)}`,
      }}
      aria-label={`انتخاب کارت مخفی شماره ${toPersianDigits(slotIndex + 1)}`}
    >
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
        className="pointer-events-none absolute inset-1.5 rounded-xl border"
        style={{ borderColor: hexToRgba(themeAccent, isDark ? 0.32 : 0.26) }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${glowSoft} 0%, transparent 72%)`,
        }}
      />

      <div
        className="relative z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-transform group-hover:scale-105"
        style={{
          background: `radial-gradient(circle, ${glowSoft} 0%, ${hexToRgba(themeConfig.secondaryHex, 0.14)} 100%)`,
          border: `1.5px solid ${borderTint}`,
        }}
      >
        {isHoldMode ? (
          <ShieldCheck
            className="w-4 h-4 sm:w-[1.125rem] sm:h-[1.125rem]"
            style={{ color: themeAccent }}
            strokeWidth={1.8}
          />
        ) : (
          <Fingerprint
            className="w-4 h-4 sm:w-[1.125rem] sm:h-[1.125rem]"
            style={{ color: themeAccent }}
            strokeWidth={1.8}
          />
        )}
      </div>

      <span
        className="relative z-10 text-[0.6875rem] sm:text-xs font-extrabold tabular-nums leading-none"
        style={{ color: themeAccent }}
      >
        کارت {toPersianDigits(slotIndex + 1)}
      </span>
    </button>
  );
};

interface LastMoveCardRevealModalProps {
  card: LastMoveCard;
  slotIndex?: number;
  initialRevealed?: boolean;
  preferences?: Partial<AppPreferences>;
  canUndoToDeck?: boolean;
  onReveal?: () => void;
  onUndoToDeck?: () => void;
  onClose: () => void;
}

export const LastMoveCardRevealModal: React.FC<LastMoveCardRevealModalProps> = ({
  card,
  slotIndex = 0,
  initialRevealed = false,
  preferences,
  canUndoToDeck = false,
  onReveal,
  onUndoToDeck,
  onClose,
}) => {
  const [isRevealed, setIsRevealed] = useState(initialRevealed);
  const [holdRevealProgress, setHoldRevealProgress] = useState(0);
  const holdRevealTimerRef = useRef<number | null>(null);
  const holdRevealStartRef = useRef<number>(0);

  const isDark = preferences?.themeMode !== 'light';
  const revealMode = preferences?.revealMode ?? 'tap';
  const holdDurationMs = Math.max(300, preferences?.holdRevealMs ?? 650);
  const largeFont = Boolean(preferences?.largeRevealFont);
  const hapticEnabled = Boolean(preferences?.hapticFeedbackEnabled);

  useEffect(() => {
    setIsRevealed(initialRevealed);
    setHoldRevealProgress(0);
  }, [card.id, initialRevealed]);

  useEffect(() => {
    return () => {
      if (holdRevealTimerRef.current !== null) {
        window.cancelAnimationFrame(holdRevealTimerRef.current);
      }
    };
  }, []);

  const themeConfig = useMemo(
    () => resolveLastMoveVisualTheme(preferences?.cardVisualTheme, slotIndex),
    [preferences?.cardVisualTheme, slotIndex]
  );

  const meta = useMemo(() => getLastMoveCardVisualMeta(card), [card]);

  const themeAccent = isDark ? themeConfig.accentHex : themeConfig.lightAccentHex;
  const themeBorderTint = hexToRgba(themeAccent, isDark ? 0.45 : 0.38);
  const themeGlowStrong = hexToRgba(themeConfig.accentHex, isDark ? 0.36 : 0.24);
  const themeGlowSoft = hexToRgba(themeConfig.accentHex, isDark ? 0.2 : 0.14);
  const stageBackground = getScenarioStageBackground(themeConfig, isDark);
  const cardBackground = isDark ? themeConfig.darkCardBg : themeConfig.lightCardBg;
  const patternBackground = getThemePatternBackground(themeConfig, isDark);
  const patternSize = getThemePatternSize(themeConfig.pattern);

  const readableColor = getReadableRoleColor(meta.colorHex, isDark);
  const glowStrong = hexToRgba(meta.colorHex, isDark ? 0.36 : 0.22);
  const glowSoft = hexToRgba(meta.colorHex, isDark ? 0.18 : 0.14);
  const borderTint = hexToRgba(readableColor, 0.52);

  const triggerReveal = () => {
    if (isRevealed) return;
    unlockAudioContext();
    playCardFlipSound();
    triggerHaptic('roleReveal', hapticEnabled);
    setHoldRevealProgress(0);
    setIsRevealed(true);
    onReveal?.();
  };

  const handleTapToReveal = () => {
    if (revealMode === 'hold') return;
    triggerReveal();
  };

  const startHoldReveal = () => {
    unlockAudioContext();
    if (revealMode !== 'hold' || isRevealed) return;
    triggerHaptic('tap', hapticEnabled);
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

  const handleConfirmClose = () => {
    unlockAudioContext();
    playConfirmClickSound();
    triggerHaptic('confirm', hapticEnabled);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col px-4 pt-safe-page py-5 pb-safe sm:px-6 sm:py-8 select-none overflow-y-auto transition-colors keyboard-scroll-pad"
      style={{ background: stageBackground }}
    >
      {/* Top quiet header matching RoleRevealScreen */}
      <header className="w-full max-w-xl mx-auto flex items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums min-w-0">
          <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
            <span>کارت حرکت آخر</span>
          </span>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
          <span className="font-medium leading-snug truncate" style={{ color: themeAccent }}>
            {slotIndex >= 0 ? `کارت ${toPersianDigits(slotIndex + 1)} (شهروند مافیا)` : 'شهروند مافیا'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap', hapticEnabled);
            onClose();
          }}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-white/15 bg-white/85 dark:bg-black/35 backdrop-blur-sm px-2.5 py-1.5 min-h-10 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="بستن"
        >
          <X className="w-3.5 h-3.5" />
          <span>بستن</span>
        </button>
      </header>

      {/* Main Focal Stage: 3D Flip on Reveal matching RoleRevealScreen */}
      <main className="w-full max-w-xl mx-auto flex-1 flex flex-col justify-center gap-3 py-2.5 sm:py-4">
        <div style={{ perspective: '1200px' }} className="w-full">
          <div className="w-full" style={{ transformStyle: 'preserve-3d' }}>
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
                  className="pointer-events-none absolute inset-3 rounded-2xl border"
                  style={{ borderColor: hexToRgba(themeAccent, isDark ? 0.34 : 0.28) }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4.5 rounded-xl border border-dashed"
                  style={{ borderColor: hexToRgba(themeConfig.secondaryHex, isDark ? 0.3 : 0.22) }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle at 50% 44%, ${themeGlowSoft} 0%, transparent 66%)`,
                  }}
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
                  {slotIndex >= 0
                    ? `کارت حرکت آخر · شماره ${toPersianDigits(slotIndex + 1)}`
                    : 'کارت حرکت آخر'}
                </div>

                <h2
                  className={`relative z-10 font-extrabold text-slate-900 dark:text-white leading-snug text-balance mb-3.5 ${
                    largeFont ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-3xl'
                  }`}
                >
                  {revealMode === 'hold'
                    ? 'انگشتت را نگه دار تا کارت دیده شود'
                    : 'صفحه را لمس کن'}
                </h2>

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
                    ? `برای رو کردن کارت حدود ${toPersianDigits((holdDurationMs / 1000).toFixed(1))} ثانیه نگه دار.`
                    : 'برای نمایش کارت حرکت آخر روی صفحه لمس کن.'}
                </p>

                <div
                  className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{ color: themeAccent }}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>
                    {revealMode === 'hold' ? 'حالت امن: نگه‌داشتن' : 'کارت مخفی حرکت آخر'}
                  </span>
                </div>
              </button>

              {/* Card Back (Revealed Card Face at 180deg) */}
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

                    <p className="relative z-10 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      کارت حرکت آخر · {meta.subtitle}
                    </p>

                    <h2
                      className={`relative z-10 font-extrabold tracking-tight text-balance mb-3.5 ${
                        largeFont ? 'text-3xl sm:text-5xl' : 'text-2xl sm:text-4xl'
                      }`}
                      style={{
                        color: readableColor,
                        textShadow: isDark ? `0 0 28px ${glowStrong}` : 'none',
                      }}
                    >
                      {card.title}
                    </h2>

                    <div
                      className="relative z-10 w-20 h-20 rounded-2xl flex items-center justify-center mb-3.5"
                      style={{
                        backgroundColor: glowSoft,
                        border: `1.5px solid ${borderTint}`,
                        boxShadow: `0 0 32px ${glowSoft}`,
                      }}
                    >
                      <RoleIcon
                        name={meta.icon}
                        className="w-10 h-10"
                        style={{ color: readableColor }}
                        strokeWidth={1.9}
                      />
                    </div>

                    <p
                      className={`relative z-10 text-slate-700 dark:text-slate-200 leading-relaxed max-w-md ${
                        largeFont ? 'text-base sm:text-xl' : 'text-sm sm:text-lg'
                      }`}
                    >
                      {card.description || 'توضیحی برای این کارت ثبت نشده است.'}
                    </p>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Thumb-Zone CTA matching RoleRevealScreen */}
        <div className="w-full min-h-14 flex items-center gap-2">
          {isRevealed ? (
            <>
              <button
                type="button"
                onClick={handleConfirmClose}
                className="flex-1 min-h-14 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg transition-transform cursor-pointer"
                style={{
                  backgroundColor: isDark ? themeConfig.accentHex : undefined,
                  boxShadow: `0 12px 30px -10px ${themeGlowStrong}`,
                }}
              >
                <Check className="w-6 h-6" strokeWidth={2.5} />
                <span>تایید و بستن</span>
              </button>

              {canUndoToDeck && onUndoToDeck && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    onUndoToDeck();
                    onClose();
                  }}
                  className="pb-keyboard-safe min-h-14 px-4 rounded-2xl border border-slate-300 dark:border-white/18 bg-white/85 dark:bg-black/40 hover:bg-white dark:hover:bg-black/60 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  title="برگرداندن این کارت به دسته"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>برگرداندن</span>
                </button>
              )}
            </>
          ) : (
            <div className="w-full min-h-11 flex items-center justify-center text-xs text-slate-600 dark:text-slate-400">
              پس از لمس کارت، اثر حرکت آخر برای بازیکن نمایش داده می‌شود
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
