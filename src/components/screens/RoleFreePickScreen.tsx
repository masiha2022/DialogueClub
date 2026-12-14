import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  EyeOff,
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
  resolveCardBackSrc,
  resolveCardFaceSrc,
} from '../../utils/scenarioCardAssets';
import {
  playCardFlipSound,
  playConfirmClickSound,
  unlockAudioContext,
} from '../../utils/soundEngine';
import { getFreePickGridLayout } from '../../utils/freePickGrid';
import { RoleIcon } from '../RoleIcon';

type Phase = 'table' | 'reveal';

interface RoleFreePickScreenProps {
  /** Shuffled role cards (playerName on each entry is ignored until pick) */
  deck: AssignedPlayerRole[];
  playerNames: string[];
  scenarioId?: string;
  scenarioName: string;
  roleCardBackImage?: string;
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
 *
 * UX rules (2026-12-11):
 * - Card size scales to the largest possible based on count
 * - Single tap on a card is enough to show the role (no second touch)
 * - "Hide role" returns directly to the card table (no intermediate handoff screen)
 * - Animated transition between table and reveal
 * - X button exits immediately (no hold required)
 */
export const RoleFreePickScreen: React.FC<RoleFreePickScreenProps> = ({
  deck,
  playerNames,
  scenarioId,
  scenarioName,
  roleCardBackImage,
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
  const [faceImgFailed, setFaceImgFailed] = useState(false);
  const [backImgFailed, setBackImgFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>('table');
  const [activeCardIndex, setActiveCardIndex] = useState<number | null>(null);
  const [isRoleVisible, setIsRoleVisible] = useState(false);

  const claimedCount = claimedByCard.filter((v) => v !== null).length;
  const currentSeatIndex = claimedCount; // next player to pick (0-based)
  const allClaimed = claimedCount >= total;

  const randomCardThemes = useMemo(() => buildRandomCardThemes(total), [total]);

  useWakeLock(true);

  const currentPlayerLabel =
    playerNames[currentSeatIndex]?.trim() ||
    `صندلی ${toPersianDigits(currentSeatIndex + 1)}`;

  const activeRole =
    activeCardIndex !== null ? deck[activeCardIndex]?.role : null;

  useEffect(() => {
    setFaceImgFailed(false);
  }, [activeCardIndex]);

  const resolvedTheme = resolveScenarioVisualTheme(
    visualTheme ?? preferences.cardVisualTheme,
    scenarioName
  );
  const isDark = preferences.themeMode !== 'light';
  const stageBackground = getScenarioStageBackground(resolvedTheme, isDark);

  const { gridColsClass, cardMaxWidth, tableMaxWidth } = useMemo(
    () => getFreePickGridLayout(total),
    [total]
  );

  const handlePickCard = (cardIndex: number) => {
    if (phase !== 'table' || allClaimed) return;
    if (claimedByCard[cardIndex] !== null) return;

    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    unlockAudioContext();
    playCardFlipSound();
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);

    // Single tap is enough: go straight to visible role
    setActiveCardIndex(cardIndex);
    setIsRoleVisible(true);
    setPhase('reveal');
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

    // Directly back to the card table — no intermediate handoff screen
    setPhase('table');
  };

  const handleAbort = () => {
    triggerHaptic('warning', preferences.hapticFeedbackEnabled);
    onAbortGame();
  };

  // ---- Reveal overlay for selected card ----
  if (phase === 'reveal' && activeCardIndex !== null && activeRole) {
    const team = inferRoleTeam(activeRole);
    const roleColor = getReadableRoleColor(activeRole.color, isDark);
    const cardTheme = randomCardThemes[activeCardIndex % randomCardThemes.length];
    const sid = scenarioId || '';
    const roleWithFace = activeRole as RoleDefinition & { cardFaceImage?: string };
    const cardFaceSrc = sid
      ? resolveCardFaceSrc({ enabled: preferences.showRoleCardImages !== false, scenarioId: sid, role: roleWithFace })
      : roleWithFace.cardFaceImage || null;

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
            onClick={handleAbort}
            className="relative min-h-11 min-w-11 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center active:scale-95 transition-transform"
            aria-label="خروج از توزیع نقش"
            title="خروج از توزیع نقش"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center px-4 pb-8">
          <p className="mb-3 text-xs font-bold text-slate-600 dark:text-slate-300 text-center">
            نقش را فقط خودتان ببینید، سپس پنهان کنید
          </p>

          <AnimatePresence mode="wait">
            <motion.div
              key={`reveal-${activeCardIndex}`}
              initial={{ scale: 0.72, opacity: 0, rotateY: -28, y: 36 }}
              animate={{ scale: 1, opacity: 1, rotateY: 0, y: 0 }}
              exit={{ scale: 0.88, opacity: 0, y: -18 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26, mass: 0.85 }}
              className="relative w-full max-w-sm aspect-[3/4] max-h-[70dvh] rounded-3xl border-2 shadow-xl overflow-hidden select-none"
              style={{
                borderColor: roleColor,
                background:
                  cardFaceSrc && !faceImgFailed
                    ? (isDark ? '#0a0c12' : '#0f1117')
                    : `linear-gradient(160deg, ${hexToRgba(roleColor, isDark ? 0.22 : 0.12)}, ${
                        isDark ? '#121620' : '#fff'
                      })`,
                transformStyle: 'preserve-3d',
              }}
            >
              {/* وقتی تصویر کارت نقش فعال و موجود است: کارت کامل بدون کادر اعلام نقش */}
              {cardFaceSrc && !faceImgFailed ? (
                <>
                  <img
                    src={cardFaceSrc}
                    alt={activeRole.name}
                    className="absolute inset-0 w-full h-full object-contain bg-black"
                    onError={() => setFaceImgFailed(true)}
                  />
                  {/* برچسب اختیاری تیم — گوشه پایین؛ مزاحم تصویر کامل نیست */}
                  {preferences.showRoleTeamBadgeOnReveal && (
                    <span
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold border backdrop-blur-sm shadow-md"
                      style={{
                        color: roleColor,
                        borderColor: hexToRgba(roleColor, 0.45),
                        backgroundColor: hexToRgba(isDark ? '#0a0c12' : '#111827', 0.72),
                      }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {getRoleTeamLabel(team)}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <div
                    className="absolute inset-0 opacity-25 pointer-events-none"
                    style={{
                      backgroundImage: getThemePatternBackground(cardTheme, isDark),
                      backgroundSize: getThemePatternSize(cardTheme.pattern),
                    }}
                  />
                  <div className="relative z-10 h-full flex flex-col items-center justify-center gap-3 p-6">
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
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.28 }}
            onClick={handleConfirmAndHide}
            className="mt-5 w-full max-w-sm min-h-13 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.98] transition-transform"
          >
            <EyeOff className="w-5 h-5" />
            <span>نقش را پنهان کن</span>
          </motion.button>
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
              onClick={handleAbort}
              className="relative min-h-10 min-w-10 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300 flex items-center justify-center active:scale-95 transition-transform"
              aria-label="خروج از توزیع نقش"
              title="خروج از توزیع نقش"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-[0.7rem] text-slate-600 dark:text-slate-400 leading-relaxed">
          یک کارت رو به پایین انتخاب کنید. نقش بلافاصله نمایش داده می‌شود.
        </p>
      </header>

      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-4 pb-keyboard-safe">
        <AnimatePresence>
          <motion.div
            key="card-table"
            initial={{ opacity: 0.6, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`grid ${gridColsClass} gap-2.5 sm:gap-3 ${tableMaxWidth} w-full mx-auto justify-items-center`}
          >
            {deck.map((_, cardIndex) => {
              const claimedBy = claimedByCard[cardIndex];
              const isTaken = claimedBy !== null;
              const theme = randomCardThemes[cardIndex % randomCardThemes.length];
              const sid = scenarioId || '';
              const tableBackSrc = sid
                ? resolveCardBackSrc({
                    enabled: preferences.showRoleCardImages !== false,
                    scenarioId: sid,
                    scenarioBack: roleCardBackImage,
                  })
                : roleCardBackImage || null;
              return (
                <motion.button
                  key={cardIndex}
                  type="button"
                  layout
                  disabled={isTaken || phase !== 'table'}
                  onClick={() => handlePickCard(cardIndex)}
                  whileTap={!isTaken ? { scale: 0.94 } : undefined}
                  className={`relative aspect-[3/4] w-full ${cardMaxWidth} rounded-2xl border-2 overflow-hidden transition-all cursor-pointer disabled:cursor-default ${
                    isTaken
                      ? 'opacity-40 border-slate-300 dark:border-white/10 grayscale'
                      : 'border-amber-500/40 hover:border-amber-400 shadow-md'
                  }`}
                  style={{
                    background: isDark ? '#0E121B' : '#F8F6F2',
                  }}
                >
                  {!isTaken && tableBackSrc && !backImgFailed ? (
                    <img
                      src={tableBackSrc}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={() => setBackImgFailed(true)}
                    />
                  ) : !isTaken ? (
                    <div
                      className="absolute inset-0 opacity-35"
                      style={{
                        backgroundImage: getThemePatternBackground(theme, isDark),
                        backgroundSize: getThemePatternSize(theme.pattern),
                      }}
                    />
                  ) : null}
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
                </motion.button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
