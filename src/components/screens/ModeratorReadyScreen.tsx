import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  MessageSquare,
  Play,
  Send,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { AssignedPlayerRole, ScenarioVisualThemeId } from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import {
  getReadableRoleColor,
  getRoleTeamLabel,
  hexToRgba,
  inferRoleTeam,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/persian';
import {
  getScenarioStageBackground,
  getThemePatternBackground,
  getThemePatternSize,
  resolveScenarioVisualTheme,
} from '../../utils/scenarioTheme';
import { RoleIcon } from '../RoleIcon';

interface ModeratorReadyScreenProps {
  scenarioName: string;
  tierLabel: string;
  playerCount: number;
  deck: AssignedPlayerRole[];
  playerPhones?: string[];
  playerPhoneOptions?: string[][];
  visualTheme?: ScenarioVisualThemeId;
  isDark?: boolean;
  hapticEnabled?: boolean;
  onStartReveal: () => void;
  onCompleteSmsDistribution: () => void;
  onReshuffle: () => void;
  onOpenRules: () => void;
  onBackToSetup: () => void;
}

export const ModeratorReadyScreen: React.FC<ModeratorReadyScreenProps> = ({
  scenarioName,
  tierLabel,
  playerCount,
  deck,
  playerPhones = [],
  playerPhoneOptions,
  visualTheme,
  isDark = true,
  hapticEnabled = true,
  onStartReveal,
  onCompleteSmsDistribution,
  onReshuffle,
  onOpenRules,
  onBackToSetup,
}) => {
  const [shuffleCount, setShuffleCount] = useState(0);
  const [showRoleList, setShowRoleList] = useState(false);
  const [showSmsModal, setShowSmsModal] = useState(false);
  const [sentPlayerNumbers, setSentPlayerNumbers] = useState<number[]>([]);
  const [selectedPhoneIdxByRow, setSelectedPhoneIdxByRow] = useState<Record<number, number>>({});

  const themeConfig = resolveScenarioVisualTheme(visualTheme, scenarioName);
  const themeAccent = isDark ? themeConfig.accentHex : themeConfig.lightAccentHex;
  const stageBackground = getScenarioStageBackground(themeConfig, isDark);
  const cardBackground = isDark ? themeConfig.darkCardBg : themeConfig.lightCardBg;
  const patternBackground = getThemePatternBackground(themeConfig, isDark);
  const patternSize = getThemePatternSize(themeConfig.pattern);

  const normalizedPhoneOptions = useMemo(
    () =>
      deck.map((_, idx) => {
        const opts = playerPhoneOptions?.[idx];
        const rawList =
          Array.isArray(opts) && opts.length > 0
            ? opts
            : playerPhones[idx]
            ? [playerPhones[idx]]
            : [];
        return rawList
          .map((raw) => toEnglishDigits(raw).replace(/[^\d+]/g, '').trim())
          .filter(Boolean);
      }),
    [deck, playerPhones, playerPhoneOptions]
  );

  const normalizedPhones = useMemo(
    () =>
      deck.map((_, idx) => {
        const opts = normalizedPhoneOptions[idx] ?? [];
        const chosenIdx = selectedPhoneIdxByRow[idx] ?? 0;
        return opts[chosenIdx] ?? opts[0] ?? '';
      }),
    [deck, normalizedPhoneOptions, selectedPhoneIdxByRow]
  );

  const missingPhoneCount = useMemo(
    () => normalizedPhones.filter((p) => !p).length,
    [normalizedPhones]
  );

  const allPlayersHavePhone = deck.length > 0 && missingPhoneCount === 0;

  const sentSet = useMemo(() => new Set(sentPlayerNumbers), [sentPlayerNumbers]);

  const nextUnsentIndex = useMemo(
    () => deck.findIndex((item) => !sentSet.has(item.playerNumber)),
    [deck, sentSet]
  );

  const buildSmsHref = (phone: string, item: AssignedPlayerRole): string => {
    const teamLabel = getRoleTeamLabel(inferRoleTeam(item.role));
    const lines = [
      `کافه دیالوگ — ${scenarioName} (${tierLabel})`,
      item.playerName || `صندلی ${toPersianDigits(item.playerNumber)}`,
      `نقش شما: ${item.role.name} (${teamLabel})`,
      item.role.description ? `توضیح: ${item.role.description}` : '',
    ].filter(Boolean);
    return `sms:${phone}?body=${encodeURIComponent(lines.join('\n'))}`;
  };

  const markSmsSent = (playerNumber: number) => {
    triggerHaptic('confirm', hapticEnabled);
    setSentPlayerNumbers((prev) =>
      prev.includes(playerNumber) ? prev : [...prev, playerNumber]
    );
  };

  const handleReshuffle = () => {
    triggerHaptic('tap', hapticEnabled);
    onReshuffle();
    setShuffleCount((c) => c + 1);
    setSentPlayerNumbers([]);
  };

  return (
    <div
      className="relative z-10 min-h-dvh flex flex-col px-4 pt-safe-page py-5 pb-safe sm:px-6 sm:py-8 transition-colors"
      style={{ background: stageBackground }}
    >
      <header className="w-full max-w-2xl mx-auto flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/18 bg-white/90 dark:bg-[#161B28]/90 hover:bg-slate-100 dark:hover:bg-white/10 px-4 py-2 min-h-[46px] text-sm font-bold text-slate-800 dark:text-white transition-colors cursor-pointer shadow-xs dark:shadow-none"
        >
          <ArrowRight className="w-5 h-5" />
          <span>بازگشت</span>
        </button>

        <span
          className="text-xs font-extrabold tabular-nums"
          style={{ color: themeAccent }}
        >
          {tierLabel}
        </span>
      </header>

      <main className="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-center gap-3 py-3">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-3xl p-4 sm:p-7 text-center shadow-sm dark:shadow-none"
          style={{
            background: cardBackground,
            border: `2px solid ${hexToRgba(themeAccent, isDark ? 0.44 : 0.34)}`,
            boxShadow: isDark
              ? `0 24px 60px -22px ${hexToRgba(themeConfig.accentHex, 0.34)}`
              : `0 18px 46px -20px ${hexToRgba(themeConfig.lightAccentHex, 0.22)}`,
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
            className="relative z-10 w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4"
            style={{
              backgroundColor: hexToRgba(themeConfig.accentHex, 0.16),
              border: `1.5px solid ${hexToRgba(themeAccent, 0.45)}`,
            }}
          >
            <Users className="w-6 h-6 sm:w-7 sm:h-7" style={{ color: themeAccent }} strokeWidth={1.9} />
          </div>

          <p className="relative z-10 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
            {scenarioName} <span aria-hidden="true">·</span> {toPersianDigits(playerCount)} بازیکن
          </p>

          <h1 className="relative z-10 text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white text-balance mb-4 sm:mb-5">
            آماده توزیع نقش؟
          </h1>

          {/* All secondary controls in one compact row */}
          <div className="relative z-10 grid grid-cols-3 gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={handleReshuffle}
              className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/18 bg-white/80 dark:bg-[#161B28]/85 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.98] px-2 py-2.5 min-h-11 text-[0.6875rem] sm:text-xs font-bold text-slate-900 dark:text-white transition-all cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
              <span>
                {shuffleCount > 0 ? `بُر (${toPersianDigits(shuffleCount)})` : 'بُر زدن'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                setShowRoleList((prev) => !prev);
              }}
              aria-expanded={showRoleList}
              className={`w-full inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2.5 min-h-11 text-[0.6875rem] sm:text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                showRoleList
                  ? 'border-amber-500 bg-amber-500/18 text-amber-900 dark:text-amber-200'
                  : 'border-slate-200 dark:border-white/18 bg-white/80 dark:bg-[#161B28]/85 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-900 dark:text-white'
              }`}
            >
              {showRoleList ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
                  <span>بستن لیست</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
                  <span>نقش‌ها</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              className="w-full inline-flex items-center justify-center gap-1 rounded-xl border border-blue-500/35 bg-blue-500/12 dark:bg-blue-500/15 hover:bg-blue-500/20 dark:hover:bg-blue-500/25 px-2 py-2.5 min-h-11 text-[0.6875rem] sm:text-xs font-bold text-blue-800 dark:text-blue-100 transition-all cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-300 shrink-0" />
              <span>قوانین شب</span>
            </button>
          </div>

          {showRoleList && (
            <div className="relative z-10 mt-4 text-right rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/95 dark:bg-[#0C0F17]/95 p-3 max-h-[15rem] overflow-y-auto space-y-1.5">
              {deck.map((item) => {
                const readableColor = getReadableRoleColor(item.role.color, isDark);
                return (
                  <div
                    key={item.playerNumber}
                    className="flex items-center justify-between gap-2.5 py-1.5 px-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/6"
                  >
                    <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-300 tabular-nums leading-snug">
                      {item.playerName || `صندلی ${toPersianDigits(item.playerNumber)}`}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-2 py-0.5 rounded-lg shrink-0"
                      style={{
                        color: readableColor,
                        backgroundColor: hexToRgba(item.role.color, isDark ? 0.14 : 0.16),
                      }}
                    >
                      <RoleIcon name={item.role.icon} className="w-3.5 h-3.5" style={{ color: readableColor }} />
                      <span>{item.role.name}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('confirm', hapticEnabled);
              onStartReveal();
            }}
            className="w-full min-h-14 sm:min-h-[3.75rem] rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg transition-all cursor-pointer"
            style={{
              backgroundColor: isDark ? themeConfig.accentHex : undefined,
              boxShadow: `0 12px 30px -10px ${hexToRgba(themeConfig.accentHex, 0.4)}`,
            }}
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>توزیع نقش</span>
          </button>

          <button
            type="button"
            disabled={!allPlayersHavePhone}
            onClick={() => {
              if (!allPlayersHavePhone) return;
              triggerHaptic('confirm', hapticEnabled);
              setShowSmsModal(true);
            }}
            className={`w-full min-h-11 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 px-3 py-2 transition-all tabular-nums ${
              allPlayersHavePhone
                ? 'border-emerald-500/50 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white shadow-sm shadow-emerald-600/25 cursor-pointer'
                : 'border-slate-200 dark:border-white/10 bg-white/60 dark:bg-[#121620]/70 text-slate-400 dark:text-slate-500 cursor-not-allowed'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span>
              {allPlayersHavePhone
                ? 'توزیع نقش با پیامک'
                : `توزیع با پیامک (${toPersianDigits(missingPhoneCount)} بدون شماره)`}
            </span>
          </button>
        </div>
      </main>

      {/* SMS Distribution Modal */}
      {showSmsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowSmsModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  توزیع نقش با پیامک
                </h2>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                  {toPersianDigits(sentSet.size)} از {toPersianDigits(deck.length)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowSmsModal(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {nextUnsentIndex !== -1 && (
                <a
                  href={buildSmsHref(normalizedPhones[nextUnsentIndex], deck[nextUnsentIndex])}
                  onClick={() => markSmsSent(deck[nextUnsentIndex].playerNumber)}
                  className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    ارسال پیامک بعدی: {deck[nextUnsentIndex].playerName}
                  </span>
                </a>
              )}

              <div className="divide-y divide-slate-200 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#090B10]/70 overflow-hidden">
                {deck.map((item, idx) => {
                  const phone = normalizedPhones[idx];
                  const phoneOptions = normalizedPhoneOptions[idx] ?? [];
                  const isSent = sentSet.has(item.playerNumber);
                  return (
                    <div
                      key={item.playerNumber}
                      className={`px-3 py-2.5 flex items-center justify-between gap-2.5 ${
                        isSent ? 'bg-emerald-500/8' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {item.playerName}
                        </div>
                        {phoneOptions.length > 1 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {phoneOptions.map((optPhone, optIdx) => {
                              const isSelected = optPhone === phone;
                              return (
                                <button
                                  key={`${optPhone}-${optIdx}`}
                                  type="button"
                                  dir="ltr"
                                  onClick={() => {
                                    triggerHaptic('tap', hapticEnabled);
                                    setSelectedPhoneIdxByRow((prev) => ({
                                      ...prev,
                                      [idx]: optIdx,
                                    }));
                                  }}
                                  className={`px-1.5 py-0.5 rounded-md border text-[0.625rem] font-bold tabular-nums cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-500 dark:text-slate-400 hover:border-amber-500/40'
                                  }`}
                                >
                                  {toPersianDigits(optPhone)}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div
                            dir="ltr"
                            className="text-[0.6875rem] text-slate-500 dark:text-slate-400 text-right tabular-nums"
                          >
                            {toPersianDigits(phone)}
                          </div>
                        )}
                      </div>

                      <a
                        href={buildSmsHref(phone, item)}
                        onClick={() => markSmsSent(item.playerNumber)}
                        className={`min-h-[38px] px-3 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                          isSent
                            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold'
                        }`}
                      >
                        {isSent ? (
                          <>
                            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                            <span>ارسال مجدد</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>ارسال پیامک</span>
                          </>
                        )}
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0E121B] shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  setShowSmsModal(false);
                  onCompleteSmsDistribution();
                }}
                className={`w-full min-h-[48px] rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  sentSet.size >= deck.length
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <Check className="w-4 h-4" strokeWidth={2.5} />
                <span>اتمام توزیع پیامکی و ورود به پنل گرداننده</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
