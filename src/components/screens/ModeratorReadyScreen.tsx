import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  MessageCircle,
  MessageCircleMore,
  MessageSquare,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  AssignedPlayerRole,
  BaristaMessageMethod,
  RoleBankItem,
  ScenarioVisualThemeId,
} from '../../types/game';
import { resolveRoleCardMeta } from '../../utils/roleBank';
import { triggerHaptic } from '../../utils/haptics';
import { copyTextToClipboard } from '../../utils/mobileClipboard';
import {
  canSendDirectSmsInApp,
  sendBatchPersonalizedSms,
} from '../../utils/mobileSms';
import { NativeServices } from '../../services/nativeServices';
import {
  buildDirectMessageHref,
  getReadableRoleColor,
  getRoleTeamLabel,
  hexToRgba,
  inferRoleTeam,
  normalizePhoneForMatch,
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
  scenarioId?: string;
  scenarioName: string;
  tierLabel: string;
  playerCount: number;
  deck: AssignedPlayerRole[];
  customBankRoles?: RoleBankItem[];
  playerPhones?: string[];
  playerPhoneOptions?: string[][];
  playerIsNamed?: boolean[];
  onSavePlayerPhone?: (
    seatIndex: number,
    cleanPlayerName: string,
    phone: string
  ) => void;
  distributionMethod?: BaristaMessageMethod;
  onDistributionMethodChange?: (method: BaristaMessageMethod) => void;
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
  scenarioId,
  scenarioName,
  tierLabel,
  playerCount,
  deck,
  customBankRoles = [],
  playerPhones = [],
  playerPhoneOptions,
  playerIsNamed,
  onSavePlayerPhone,
  distributionMethod,
  onDistributionMethodChange,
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
  const [editingPhoneTarget, setEditingPhoneTarget] = useState<{
    seatIndex: number;
    cleanName: string;
    displayName: string;
  } | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [localMethod, setLocalMethod] = useState<BaristaMessageMethod>(
    distributionMethod ?? 'sms'
  );
  const activeMethod = distributionMethod ?? localMethod;
  const setActiveMethod = (method: BaristaMessageMethod) => {
    setLocalMethod(method);
    onDistributionMethodChange?.(method);
  };
  const [sentPlayerNumbers, setSentPlayerNumbers] = useState<number[]>([]);
  const [selectedPhoneIdxByRow, setSelectedPhoneIdxByRow] = useState<Record<number, number>>({});
  const [isBatchSmsActive, setIsBatchSmsActive] = useState(false);
  const [smsStatusBanner, setSmsStatusBanner] = useState<string | null>(null);
  const [isSmsSending, setIsSmsSending] = useState(false);
  const batchTimerRef = useRef<number | null>(null);
  const lastAutoAdvanceAtRef = useRef<number>(0);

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

  const playerMeta = useMemo(
    () =>
      deck.map((item, idx) => {
        const displayName = item.playerName || `صندلی ${toPersianDigits(item.playerNumber)}`;
        const cleanName = displayName.replace(/^صندلی\s+[۰-۹0-9]+\s*·\s*/, '').trim();
        const isNamed =
          playerIsNamed?.[idx] ??
          (Boolean(cleanName) && !/^صندلی\s+[۰-۹0-9]+$/.test(cleanName));
        return {
          seatIndex: idx,
          playerNumber: item.playerNumber,
          displayName,
          cleanName,
          isNamed,
          hasPhone: Boolean(normalizedPhones[idx]),
        };
      }),
    [deck, normalizedPhones, playerIsNamed]
  );

  const missingPhonePlayers = useMemo(
    () => playerMeta.filter((entry) => !entry.hasPhone),
    [playerMeta]
  );

  const hasAnyNamedMissingPhone = useMemo(
    () => missingPhonePlayers.some((entry) => entry.isNamed),
    [missingPhonePlayers]
  );

  const missingPhoneCount = missingPhonePlayers.length;

  const allPlayersHavePhone = deck.length > 0 && missingPhoneCount === 0;

  const openQuickPhoneModal = (meta: {
    seatIndex: number;
    cleanName: string;
    displayName: string;
    isNamed: boolean;
  }) => {
    if (!meta.isNamed || !onSavePlayerPhone) return;
    triggerHaptic('tap', hapticEnabled);
    setEditingPhoneTarget({
      seatIndex: meta.seatIndex,
      cleanName: meta.cleanName,
      displayName: meta.displayName,
    });
    setPhoneDraft('');
    setPhoneError(null);
  };

  const handleSaveQuickPhone = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingPhoneTarget || !onSavePlayerPhone) return;
    const rawDigits = toEnglishDigits(phoneDraft).replace(/\D/g, '');
    const normalized = normalizePhoneForMatch(phoneDraft);
    if (rawDigits.length < 8 || !normalized) {
      setPhoneError('لطفاً شماره موبایل معتبر وارد کنید.');
      return;
    }
    triggerHaptic('confirm', hapticEnabled);
    onSavePlayerPhone(
      editingPhoneTarget.seatIndex,
      editingPhoneTarget.cleanName,
      phoneDraft.trim()
    );
    setEditingPhoneTarget(null);
    setPhoneDraft('');
    setPhoneError(null);
  };

  const sentSet = useMemo(() => new Set(sentPlayerNumbers), [sentPlayerNumbers]);

  const nextUnsentIndex = useMemo(
    () => deck.findIndex((item) => !sentSet.has(item.playerNumber)),
    [deck, sentSet]
  );

  const unsentCount = useMemo(
    () => deck.filter((item) => !sentSet.has(item.playerNumber)).length,
    [deck, sentSet]
  );

const buildRoleMessageText = (item: AssignedPlayerRole): string => {
    const roleName = item.role.name.trim();
    const roleDescription = (item.role.description ?? '').trim();
    return [`سناریو: ${scenarioName}`, `نقش: ${roleName}`, roleDescription].filter(Boolean).join('\n');
  };

  const buildRoleHref = (phone: string, item: AssignedPlayerRole): string =>
    buildDirectMessageHref(phone, activeMethod, buildRoleMessageText(item));

  // این بخش برای Capacitor آماده شده: ارسال پیامک نقش از مسیر دوگانه (مستقیم اندروید یا Composer)
  const dispatchRoleSmsViaCentralModule = async (
    phone: string,
    item: AssignedPlayerRole
  ): Promise<boolean> => {
        setIsSmsSending(true);
    setSmsStatusBanner('در حال ارسال پیامک…');
    try {
    const res = await NativeServices.sms.dispatch({
      phones: phone,
      message: buildRoleMessageText(item), preferredMode: 'direct-android',
    });
    } finally {
      setIsSmsSending(false);
    }
    if (!res.ok) {
      setSmsStatusBanner(res.errorMessage || 'ارسال پیامک انجام نشد.');
      return false;
    }
    if (res.mode !== 'intent-fallback') {
      setSmsStatusBanner(
        `پیامک نقش ${item.playerName || `صندلی ${toPersianDigits(item.playerNumber)}`} مستقیماً ارسال شد.`
      );
    } else {
      setSmsStatusBanner(null);
    }
    return true;
  };

  const clearPendingBatchTimer = () => {
    if (batchTimerRef.current !== null) {
      window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = null;
    }
  };

  const stopBatchSms = () => {
    clearPendingBatchTimer();
    setIsBatchSmsActive(false);
  };

  const markMessageSent = (item: AssignedPlayerRole) => {
    triggerHaptic('confirm', hapticEnabled);
    if (activeMethod === 'bale') {
      const msg = buildRoleMessageText(item);
      void copyTextToClipboard(msg);
    }
    setSentPlayerNumbers((prev) =>
      prev.includes(item.playerNumber) ? prev : [...prev, item.playerNumber]
    );
  };

  const handleStartBatchSms = async () => {
    if (activeMethod !== 'sms' || nextUnsentIndex === -1) return;
    clearPendingBatchTimer();
    setSmsStatusBanner(null);

    // If native Android direct SMS bridge is active, dispatch all unsent players right inside app
    if (canSendDirectSmsInApp()) {
      const unsentEntries = deck
        .map((item, idx) => ({
          item,
          phone: normalizedPhones[idx] ?? '',
          message: buildRoleMessageText(item), preferredMode: 'direct-android',
        }))
        .filter((entry) => !sentSet.has(entry.item.playerNumber) && Boolean(entry.phone));

      if (unsentEntries.length === 0) return;

      setIsSmsSending(true);
      setSmsStatusBanner(`در حال ارسال پیامک برای ${toPersianDigits(unsentEntries.length)} بازیکن…`);
      try {
        const batchResult = await sendBatchPersonalizedSms(
          unsentEntries.map((entry) => ({
            id: entry.item.playerNumber,
            label: entry.item.playerName,
            phone: entry.phone,
            message: entry.message,
          })),
          {
            onItemSent: (_batchItem, idx) => {
              const target = unsentEntries[idx];
              if (target) markMessageSent(target.item);
            },
            onProgress: (ev) => {
              if (ev.message) setSmsStatusBanner(ev.message);
            },
          }
        );

        if (batchResult.ok) {
          setSmsStatusBanner(
            `پیامک مستقیم برای ${toPersianDigits(batchResult.sentCount)} بازیکن ارسال شد.`
          );
        } else if (batchResult.errorMessage) {
          setSmsStatusBanner(batchResult.errorMessage);
        }
      } finally {
        setIsSmsSending(false);
      }
      return;
    }

    const firstItem = deck[nextUnsentIndex];
    const firstPhone = normalizedPhones[nextUnsentIndex];
    if (!firstItem || !firstPhone) return;

    const remainingAfterFirst = deck.some(
      (item, idx) => idx !== nextUnsentIndex && !sentSet.has(item.playerNumber)
    );
    lastAutoAdvanceAtRef.current = Date.now();
    setIsBatchSmsActive(remainingAfterFirst);
    markMessageSent(firstItem);
    await dispatchRoleSmsViaCentralModule(firstPhone, firstItem);
  };

  const batchContextRef = useRef<{
    active: boolean;
    showModal: boolean;
    method: BaristaMessageMethod;
    nextIdx: number;
    nextItem: AssignedPlayerRole | undefined;
    nextPhone: string;
    markSent: (item: AssignedPlayerRole) => void;
    sendViaCentral: (phone: string, item: AssignedPlayerRole) => Promise<boolean>;
  }>({
    active: false,
    showModal: false,
    method: 'sms',
    nextIdx: -1,
    nextItem: undefined,
    nextPhone: '',
    markSent: () => {},
    sendViaCentral: async () => false,
  });

  batchContextRef.current = {
    active: isBatchSmsActive,
    showModal: showSmsModal,
    method: activeMethod,
    nextIdx: nextUnsentIndex,
    nextItem: nextUnsentIndex !== -1 ? deck[nextUnsentIndex] : undefined,
    nextPhone: nextUnsentIndex !== -1 ? normalizedPhones[nextUnsentIndex] ?? '' : '',
    markSent: markMessageSent,
    sendViaCentral: dispatchRoleSmsViaCentralModule,
  };

  useEffect(() => {
    if (!showSmsModal || activeMethod !== 'sms' || nextUnsentIndex === -1) {
      if (isBatchSmsActive) {
        clearPendingBatchTimer();
        setIsBatchSmsActive(false);
      }
    }
  }, [showSmsModal, activeMethod, nextUnsentIndex, isBatchSmsActive]);

  useEffect(() => {
    if (!isBatchSmsActive || !showSmsModal || activeMethod !== 'sms') return;

    const scheduleNextSms = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastAutoAdvanceAtRef.current < 1200) return;

      const ctx = batchContextRef.current;
      if (!ctx.active || !ctx.showModal || ctx.method !== 'sms') return;
      if (!ctx.nextItem || !ctx.nextPhone) {
        setIsBatchSmsActive(false);
        return;
      }

      clearPendingBatchTimer();
      batchTimerRef.current = window.setTimeout(() => {
        batchTimerRef.current = null;
        const latest = batchContextRef.current;
        if (
          !latest.active ||
          !latest.showModal ||
          latest.method !== 'sms' ||
          !latest.nextItem ||
          !latest.nextPhone
        ) {
          setIsBatchSmsActive(false);
          return;
        }
        lastAutoAdvanceAtRef.current = Date.now();
        const itemToSend = latest.nextItem;
        const phoneToSend = latest.nextPhone;
        latest.markSent(itemToSend);
        void latest.sendViaCentral(phoneToSend, itemToSend);
      }, 550);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleNextSms();
      }
    };

    const handleFocus = () => {
      scheduleNextSms();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      clearPendingBatchTimer();
    };
  }, [isBatchSmsActive, showSmsModal, activeMethod]);

  const handleReshuffle = () => {
    triggerHaptic('tap', hapticEnabled);
    stopBatchSms();
    onReshuffle();
    setShuffleCount((c) => c + 1);
    setSentPlayerNumbers([]);
  };

  return (
    <div
      className="relative z-10 min-h-dvh flex flex-col px-4 pt-safe-page py-5 pb-safe sm:px-6 sm:py-8 transition-colors"
      style={{ background: stageBackground }}
    >
      <header className="w-full max-w-2xl lg:max-w-4xl mx-auto flex items-center justify-between gap-2">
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

      <main className="w-full max-w-2xl lg:max-w-4xl mx-auto flex-1 flex flex-col justify-center gap-3 py-3">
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
              {deck.map((item, idx) => {
                const readableColor = getReadableRoleColor(item.role.color, isDark);
                const meta = playerMeta[idx];
                const hasPhone = Boolean(meta?.hasPhone);
                const isNamed = Boolean(meta?.isNamed);
                const cardMeta = resolveRoleCardMeta(
                  item.role,
                  scenarioId,
                  scenarioName,
                  customBankRoles
                );
                return (
                  <div
                    key={item.playerNumber}
                    className="py-1.5 px-2.5 rounded-xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/6 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-300 tabular-nums leading-snug truncate">
                          {meta?.displayName ?? (item.playerName || `صندلی ${toPersianDigits(item.playerNumber)}`)}
                        </span>
                        {!hasPhone &&
                          (isNamed && onSavePlayerPhone && meta ? (
                            <button
                              type="button"
                              onClick={() => openQuickPhoneModal(meta)}
                              title={`ثبت شماره تماس برای ${meta.cleanName}`}
                              className="inline-flex items-center gap-0.5 rounded-md bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/35 px-1.5 py-0.5 text-[0.625rem] font-bold text-rose-700 dark:text-rose-300 shrink-0 cursor-pointer transition-colors"
                            >
                              <PhoneOff className="w-2.5 h-2.5" />
                              <span>ثبت شماره</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-500/12 border border-rose-500/30 px-1.5 py-0.5 text-[0.625rem] font-bold text-rose-700 dark:text-rose-300 shrink-0">
                              <PhoneOff className="w-2.5 h-2.5" />
                              <span>بدون شماره</span>
                            </span>
                          ))}
                      </div>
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
                    {(cardMeta.counterpartRole ||
                      cardMeta.alternateNames.length > 0 ||
                      cardMeta.specialAbility) && (
                      <div className="text-[0.6875rem] leading-relaxed flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pr-0.5">
                        {cardMeta.counterpartRole && (
                          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300 font-semibold">
                            <ArrowLeftRight className="w-3 h-3 shrink-0" />
                            <span>مقابل: {cardMeta.counterpartRole}</span>
                          </span>
                        )}
                        {cardMeta.specialAbility && (
                          <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300 font-semibold">
                            <Sparkles className="w-3 h-3 shrink-0" />
                            <span>{cardMeta.specialAbility}</span>
                          </span>
                        )}
                        {cardMeta.alternateNames.length > 0 && (
                          <span className="text-slate-500 dark:text-slate-400">
                            نام‌های دیگر: {cardMeta.alternateNames.join('، ')}
                          </span>
                        )}
                      </div>
                    )}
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
                ? 'توزیع نقش با پیام'
                : `توزیع با پیام (${toPersianDigits(missingPhoneCount)} بدون شماره)`}
            </span>
          </button>

          {missingPhonePlayers.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2.5 text-right space-y-1.5"
            >
              <div className="text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                <span>
                  شماره تماس این بازیکنان ثبت نشده (مانع ارسال پیام):
                </span>
              </div>
              {hasAnyNamedMissingPhone && onSavePlayerPhone && (
                <p className="text-[0.6875rem] text-rose-700/85 dark:text-rose-200/80 font-medium">
                  برای ثبت شماره موبایل در بانک اطلاعات، روی نام بازیکن بزنید:
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {missingPhonePlayers.map((p) =>
                  p.isNamed && onSavePlayerPhone ? (
                    <button
                      key={p.playerNumber}
                      type="button"
                      onClick={() => openQuickPhoneModal(p)}
                      title={`ثبت شماره تماس برای ${p.cleanName} در بانک اطلاعات`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/45 bg-white dark:bg-[#121620] hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 px-2.5 py-1 text-[0.6875rem] font-extrabold text-rose-800 dark:text-rose-200 hover:text-emerald-700 dark:hover:text-emerald-300 tabular-nums cursor-pointer transition-colors shadow-2xs"
                    >
                      <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{p.displayName}</span>
                    </button>
                  ) : (
                    <span
                      key={p.playerNumber}
                      className="inline-flex items-center rounded-lg border border-rose-500/25 bg-white/60 dark:bg-[#121620]/60 px-2 py-1 text-[0.6875rem] font-semibold text-rose-700/75 dark:text-rose-200/65 tabular-nums"
                    >
                      {p.displayName} (صندلی خالی)
                    </span>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Message Distribution Modal (SMS / Bale / Telegram / WhatsApp) */}
      {showSmsModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => {
            stopBatchSms();
            setShowSmsModal(false);
          }}
        >
          <div
            className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {activeMethod === 'bale' ? (
                  <MessageCircleMore className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : activeMethod === 'telegram' ? (
                  <Send className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                ) : activeMethod === 'whatsapp' ? (
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  توزیع نقش با پیام
                </h2>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                  {toPersianDigits(sentSet.size)} از {toPersianDigits(deck.length)}
                </span>
                {sentSet.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      stopBatchSms();
                      setSentPlayerNumbers([]);
                    }}
                    title="بازنشانی وضعیت ارسال"
                    aria-label="بازنشانی وضعیت ارسال"
                    className="min-h-[28px] px-2 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] hover:bg-slate-100 dark:hover:bg-white/10 text-[0.6875rem] font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ریست</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  stopBatchSms();
                  setShowSmsModal(false);
                }}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              <div className="space-y-1.5">
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10]">
                  {(
                    [
                      {
                        id: 'sms' as BaristaMessageMethod,
                        label: 'پیامک',
                        icon: <MessageSquare className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'bale' as BaristaMessageMethod,
                        label: 'بله',
                        icon: <MessageCircleMore className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'telegram' as BaristaMessageMethod,
                        label: 'تلگرام',
                        icon: <Send className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'whatsapp' as BaristaMessageMethod,
                        label: 'واتساپ',
                        icon: <MessageCircle className="w-3.5 h-3.5" />,
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = activeMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          if (opt.id !== 'sms') stopBatchSms();
                          setActiveMethod(opt.id);
                        }}
                        className={`min-h-[38px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          selected
                            ? 'bg-amber-500 text-slate-950 font-extrabold shadow-xs'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-white/5'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                {activeMethod === 'bale' && (
                  <p className="text-[0.6875rem] text-teal-700 dark:text-teal-300 font-medium">
                    هنگام ارسال در بله، متن نقش بازیکن خودکار کپی می‌شود تا در چت الصاق کنید.
                  </p>
                )}
              </div>

                {smsStatusBanner && activeMethod === 'sms' && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[0.75rem] font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
                    <span>{smsStatusBanner}</span>
                    <button
                      type="button"
                      onClick={() => setSmsStatusBanner(null)}
                      className="text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      aria-label="بستن اعلان"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

              {activeMethod === 'sms' && nextUnsentIndex !== -1 && (
                <div className="space-y-2">
                  {isBatchSmsActive ? (
                    <div className="rounded-xl border border-amber-500/45 bg-amber-500/12 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-800 dark:text-amber-200 tabular-nums">
                          ارسال همزمان فعال است ({toPersianDigits(unsentCount)} نفر باقی‌مانده)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            stopBatchSms();
                          }}
                          className="min-h-[30px] px-2.5 rounded-lg border border-rose-500/40 bg-rose-500/12 hover:bg-rose-500/20 text-[0.6875rem] font-bold text-rose-700 dark:text-rose-300 cursor-pointer shrink-0"
                        >
                          توقف
                        </button>
                      </div>
                      <p className="text-[0.6875rem] text-amber-900/85 dark:text-amber-100/85 font-medium leading-relaxed">
                        پس از ارسال هر پیامک و بازگشت به برنامه، پیامک بازیکن بعدی به‌صورت خودکار باز می‌شود یا از دکمه زیر بزنید:
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          clearPendingBatchTimer();
                          lastAutoAdvanceAtRef.current = Date.now();
                          const nextItem = deck[nextUnsentIndex];
                          const nextPhone = normalizedPhones[nextUnsentIndex];
                          markMessageSent(nextItem);
                          void dispatchRoleSmsViaCentralModule(nextPhone, nextItem);
                        }}
                        className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          باز کردن پیامک بعدی: {deck[nextUnsentIndex].playerName}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {unsentCount > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleStartBatchSms()}
                          disabled={isSmsSending}
                          className="w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer px-3"
                        >
                          <Users className="w-4 h-4 shrink-0" />
                          <span className="truncate">
                            ارسال همزمان همه ({toPersianDigits(unsentCount)} نفر)
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const nextItem = deck[nextUnsentIndex];
                          const nextPhone = normalizedPhones[nextUnsentIndex];
                          markMessageSent(nextItem);
                          void dispatchRoleSmsViaCentralModule(nextPhone, nextItem);
                        }}
                        className={`w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer px-3 ${
                          unsentCount <= 1 ? 'sm:col-span-2' : ''
                        }`}
                      >
                        <Send className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          ارسال تکی بعدی: {deck[nextUnsentIndex].playerName}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeMethod !== 'sms' && nextUnsentIndex !== -1 && (
                <a
                  href={buildRoleHref(normalizedPhones[nextUnsentIndex], deck[nextUnsentIndex])}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    const targetItem = deck[nextUnsentIndex];
                    const targetHref = buildRoleHref(normalizedPhones[nextUnsentIndex], targetItem);
                    markMessageSent(targetItem);
                    // این بخش برای Capacitor آماده شده
                    if (NativeServices.runtime.isNative()) {
                      e.preventDefault();
                      void NativeServices.browser.openExternal(targetHref);
                    }
                  }}
                  className={`w-full min-h-[48px] rounded-xl text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors ${
                    activeMethod === 'bale'
                      ? 'bg-teal-600 hover:bg-teal-500'
                      : activeMethod === 'telegram'
                      ? 'bg-sky-500 hover:bg-sky-400'
                      : 'bg-emerald-600 hover:bg-emerald-500'
                  }`}
                >
                  {activeMethod === 'bale' ? (
                    <MessageCircleMore className="w-4 h-4" />
                  ) : activeMethod === 'whatsapp' ? (
                    <MessageCircle className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {activeMethod === 'bale'
                      ? `ارسال در بله به: ${deck[nextUnsentIndex].playerName}`
                      : activeMethod === 'telegram'
                      ? `ارسال در تلگرام به: ${deck[nextUnsentIndex].playerName}`
                      : `ارسال در واتساپ به: ${deck[nextUnsentIndex].playerName}`}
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

                      {activeMethod === 'sms' ? (
                        <button
                          type="button"
                          onClick={() => {
                            markMessageSent(item);
                            void dispatchRoleSmsViaCentralModule(phone, item);
                          }}
                          className={`min-h-[38px] px-3 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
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
                        </button>
                      ) : (
                        <a
                          href={buildRoleHref(phone, item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => {
                            markMessageSent(item);
                            // این بخش برای Capacitor آماده شده
                            if (NativeServices.runtime.isNative()) {
                              e.preventDefault();
                              void NativeServices.browser.openExternal(buildRoleHref(phone, item));
                            }
                          }}
                          className={`min-h-[38px] px-3 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                            isSent
                              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : activeMethod === 'bale'
                              ? 'bg-teal-600 hover:bg-teal-500 text-white'
                              : activeMethod === 'telegram'
                              ? 'bg-sky-500 hover:bg-sky-400 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {isSent ? (
                            <>
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                              <span>ارسال مجدد</span>
                            </>
                          ) : (
                            <>
                              {activeMethod === 'bale' ? (
                                <MessageCircleMore className="w-3.5 h-3.5" />
                              ) : activeMethod === 'whatsapp' ? (
                                <MessageCircle className="w-3.5 h-3.5" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {activeMethod === 'bale'
                                  ? 'ارسال در بله'
                                  : activeMethod === 'telegram'
                                  ? 'ارسال در تلگرام'
                                  : 'ارسال در واتساپ'}
                              </span>
                            </>
                          )}
                        </a>
                      )}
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
                  stopBatchSms();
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
                <span>اتمام توزیع و ورود به پنل گرداننده</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Phone Registration Modal for Named Missing-Phone Players */}
      {editingPhoneTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setEditingPhoneTarget(null)}
        >
          <form
            onSubmit={handleSaveQuickPhone}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  ثبت شماره موبایل در بانک اطلاعات
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhoneTarget(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  بازیکن:
                </span>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  {editingPhoneTarget.displayName}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  شماره موبایل
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  autoFocus
                  value={phoneDraft}
                  onChange={(e) => {
                    setPhoneDraft(e.target.value);
                    if (phoneError) setPhoneError(null);
                  }}
                  placeholder="09123456789"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-emerald-500"
                />
                {phoneError && (
                  <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {phoneError}
                  </p>
                )}
              </div>
            </div>

            <div className="px-4 pb-4 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" strokeWidth={2.5} />
                <span>ثبت در بانک اطلاعات</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingPhoneTarget(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-[#161B28] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
