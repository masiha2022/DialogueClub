import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Copy,
  GraduationCap,
  GripVertical,
  MessageCircle,
  MessageCircleMore,
  MessageSquare,
  Minus,
  PhoneOff,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Timer,
  UserPlus,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { buildPortraitAvatarDataUrl } from '../../data/defaultCafeMembers';
import { CAFE_MENU_CATEGORIES } from '../../data/defaultCafeMenu';
import {
  ActiveGameSession,
  BaristaMessageMethod,
  CafeMember,
  CafeMenuCategory,
  CafeMenuItem,
  CafeOrderColumn,
  CashierChargeEntry,
  HomeLobbyPlayer,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { copyTextToClipboard } from '../../utils/mobileClipboard';
import { NativeServices } from '../../services/nativeServices';
import {
  formatBirthDateDisplay,
  getCurrentIranDateTimeLabel,
  getTodayJalaliInIran,
} from '../../utils/jalali';
import {
  buildBaristaOrderHref,
  buildBaristaOrderMessage,
  findQuickOrderMenuItem,
  formatTomanPrice,
  getMemberPhones,
  memberMatchesPhoneQuery,
  normalizePhoneForMatch,
  ReportedOrdersMap,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/persian';
import { BrandLogo } from '../BrandLogo';
import { computeSessionCafeCharge, CAFE_BANK_WINDOW_MS } from '../../utils/cafeBankLogic';
import { buildMemberPhoneIndex, findMemberByPhone, frequentMembersByRecentActivity } from '../../utils/memberIndex';
import { FrequentPlayersBar } from '../lobby/FrequentPlayersBar';
import { CafeColumnIcon } from '../CafeColumnIcon';
import { OfflineBanner } from '../OfflineBanner';

interface HomeScreenProps {
  activeSession: ActiveGameSession | null;
  lobbyPlayers: HomeLobbyPlayer[];
  cafeMembers: CafeMember[];
  orderColumns: CafeOrderColumn[];
  cafeMenu: CafeMenuItem[];
  baristaPhone?: string;
  baristaMessageMethod?: BaristaMessageMethod;
  gameEntryUnitFee?: number;
  gameEntryFee10?: number;
  gameEntryFee12?: number;
  gameEntryFee15?: number;
  cafeBankEnabled?: boolean;
  cafeBankDisabledForWomen?: boolean;
  cafeBankAmount?: number;
  cashierSettleImmediately?: boolean;
  reportedOrdersSnapshot?: ReportedOrdersMap | null;
  hapticEnabled?: boolean;
  onUpdateBaristaConfig?: (next: {
    baristaPhone?: string;
    baristaMessageMethod?: BaristaMessageMethod;
  }) => void;
  onUpdateCashierConfig?: (next: {
    gameEntryUnitFee?: number;
  gameEntryFee10?: number;
  gameEntryFee12?: number;
  gameEntryFee15?: number;
    cafeBankEnabled?: boolean;
    cafeBankDisabledForWomen?: boolean;
    cafeBankAmount?: number;
  }) => void;
  onApplyCashierCharges?: (charges: CashierChargeEntry[], clearTableOrders: boolean) => void;
  onCommitBaristaOrderReport?: () => void;
  onUpdatePlayerMenuOrders: (
    playerId: string,
    nextOrders: Record<string, number> | undefined
  ) => void;
  onOpenScenarios: () => void;
  onOpenTools: () => void;
  onOpenCafeMembers: () => void;
  onResumeActiveTools: () => void;
  onDiscardActiveSession: () => void;
  onOpenGuide: () => void;
  onOpenCustomization: () => void;
  onAddExtraSeat: () => void;
  onAssignSeatMember: (seatId: string, member: CafeMember) => void;
  onAssignSeatCustom: (
    seatId: string,
    name: string,
    phone?: string,
    registerAsMember?: boolean
  ) => void;
  onClearOrRemoveSeat: (seatId: string) => void;
  onToggleLobbyPlayerCheck: (playerId: string, colIndex: 0 | 1 | 2 | 3) => void;
  onResetAllChecks: () => void;
  onReorderLobbyPlayers: (nextPlayers: HomeLobbyPlayer[]) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  activeSession,
  lobbyPlayers,
  cafeMembers,
  orderColumns,
  cafeMenu,
  baristaPhone = '',
  baristaMessageMethod = 'sms',
  gameEntryUnitFee = 5000,
  gameEntryFee10,
  gameEntryFee12,
  gameEntryFee15,
  cafeBankEnabled = true,
  cafeBankDisabledForWomen = false,
  cafeBankAmount = 50000,
  cashierSettleImmediately = false,
  reportedOrdersSnapshot = null,
  hapticEnabled = false,
  onUpdateBaristaConfig,
  onUpdateCashierConfig,
  onApplyCashierCharges,
  onCommitBaristaOrderReport,
  onUpdatePlayerMenuOrders,
  onOpenScenarios,
  onOpenTools,
  onOpenCafeMembers,
  onResumeActiveTools,
  onDiscardActiveSession,
  onOpenGuide,
  onOpenCustomization,
  onAddExtraSeat,
  onAssignSeatMember,
  onAssignSeatCustom,
  onClearOrRemoveSeat,
  onToggleLobbyPlayerCheck,
  onResetAllChecks,
  onReorderLobbyPlayers,
}) => {
  const [editingSeatIndex, setEditingSeatIndex] = useState<number | null>(null);
  const [customNameInput, setCustomNameInput] = useState('');
  const [customPhoneInput, setCustomPhoneInput] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [isReorderMode, setIsReorderMode] = useState(false);
  const [selectedMoveId, setSelectedMoveId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [todayDate, setTodayDate] = useState(() => getTodayJalaliInIran());
  const [showBaristaModal, setShowBaristaModal] = useState(false);
  const [baristaPhoneDraft, setBaristaPhoneDraft] = useState(baristaPhone);
  const [baristaCopied, setBaristaCopied] = useState(false);
  const [baristaReportTimestamp, setBaristaReportTimestamp] = useState(() =>
    getCurrentIranDateTimeLabel()
  );
  const [menuPickerPlayerId, setMenuPickerPlayerId] = useState<string | null>(null);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'all' | CafeMenuCategory>('all');
  const [showMenuCafeBankConfig, setShowMenuCafeBankConfig] = useState(false);
  const [cashierBanner, setCashierBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const showCashierBanner = (msg: string) => {
    setCashierBanner(msg);
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = window.setTimeout(() => {
      setCashierBanner(null);
      bannerTimerRef.current = null;
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setBaristaPhoneDraft(baristaPhone);
  }, [baristaPhone]);

  useEffect(() => {
    const refreshDate = () => setTodayDate(getTodayJalaliInIran());
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshDate();
      }
    };
    const id = window.setInterval(refreshDate, 60_000);
    window.addEventListener('focus', refreshDate);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', refreshDate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleOpenScenarios = () => {
    triggerHaptic('confirm', hapticEnabled);
    onOpenScenarios();
  };

  const editingSeat =
    editingSeatIndex !== null ? lobbyPlayers[editingSeatIndex] ?? null : null;

  const openSeatPicker = (idx: number) => {
    const seat = lobbyPlayers[idx];
    if (!seat) return;
    triggerHaptic('tap', hapticEnabled);
    setEditingSeatIndex(idx);
    setCustomNameInput(seat.isSeatPlaceholder ? '' : seat.name);
    setCustomPhoneInput(seat.isSeatPlaceholder ? '' : seat.phone ?? '');
    setMemberSearch('');
  };

  const closeSeatPicker = () => {
    setEditingSeatIndex(null);
    setCustomNameInput('');
    setCustomPhoneInput('');
    setMemberSearch('');
  };

  const memberPhoneIndex = useMemo(() => buildMemberPhoneIndex(cafeMembers), [cafeMembers]);
  const cafeMemberById = useMemo(
    () => new Map(cafeMembers.map((m) => [m.id, m])),
    [cafeMembers]
  );

  const duplicateMemberNameKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of cafeMembers) {
      const key = m.name.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dupes = new Set<string>();
    for (const [key, count] of counts) {
      if (count > 1) dupes.add(key);
    }
    return dupes;
  }, [cafeMembers]);

  const duplicateSeatedNameKeys = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of lobbyPlayers) {
      if (p.isSeatPlaceholder) continue;
      const key = p.name.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dupes = new Set<string>();
    for (const [key, count] of counts) {
      if (count > 1) dupes.add(key);
    }
    return dupes;
  }, [lobbyPlayers]);

  const seatedMemberIds = useMemo(
    () =>
      new Set(
        lobbyPlayers
          .filter((p) => !p.isSeatPlaceholder && p.memberId)
          .map((p) => p.memberId as string)
      ),
    [lobbyPlayers]
  );

  const availableCafeMembers = useMemo(
    () => cafeMembers.filter((m) => !seatedMemberIds.has(m.id)),
    [cafeMembers, seatedMemberIds]
  );

  const filteredCafeMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return availableCafeMembers;
    return availableCafeMembers.filter(
      (m) => m.name.toLowerCase().includes(q) || memberMatchesPhoneQuery(m, q)
    );
  }, [availableCafeMembers, memberSearch]);

  const menuItemById = useMemo(
    () => new Map(cafeMenu.map((item) => [item.id, item])),
    [cafeMenu]
  );

  const getPlayerMenuSummary = (player: HomeLobbyPlayer) => {
    let count = 0;
    let totalCost = 0;
    if (player.menuOrders) {
      for (const [itemId, rawQty] of Object.entries(player.menuOrders)) {
        const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
        const item = qty > 0 ? menuItemById.get(itemId) : undefined;
        if (!item) continue;
        count += qty;
        totalCost += item.price * qty;
      }
    }
    return { count, totalCost };
  };

  const quickMenuItems = useMemo(
    () =>
      [0, 1].map((colIdx) =>
        findQuickOrderMenuItem(
          cafeMenu,
          colIdx === 0 ? 0 : 1,
          orderColumns[colIdx]?.label
        )
      ),
    [cafeMenu, orderColumns]
  );

  const getPlayerTotalCafeCost = (player: HomeLobbyPlayer): number => {
    let total = getPlayerMenuSummary(player).totalCost;
    ([0, 1] as const).forEach((colIdx) => {
      const quickItem = quickMenuItems[colIdx];
      const menuQty = quickItem
        ? Math.max(0, Math.floor(player.menuOrders?.[quickItem.id] ?? 0))
        : 0;
      if (player.checks[colIdx] && menuQty === 0 && quickItem) {
        total += quickItem.price;
      }
    });
    return total;
  };

  const quickMenuIdSet = useMemo(
    () =>
      new Set(
        quickMenuItems
          .filter((item): item is CafeMenuItem => Boolean(item))
          .map((item) => item.id)
      ),
    [quickMenuItems]
  );

  const frequentLobbySuggestions = useMemo(
    () => frequentMembersByRecentActivity(cafeMembers, 7).slice(0, 12),
    [cafeMembers]
  );

  const activeSeatedPlayers = useMemo(
    () => lobbyPlayers.filter((p) => !p.isSeatPlaceholder && Boolean(p.name.trim())),
    [lobbyPlayers]
  );

  const parseNumericToman = (raw: string): number => {
    const digits = toEnglishDigits(raw).replace(/\D/g, '');
    if (!digits) return 0;
    const num = Number.parseInt(digits, 10);
    return Number.isFinite(num) ? Math.max(0, num) : 0;
  };

  const getPlayerExtraMenuCount = (player: HomeLobbyPlayer): number => {
    if (!player.menuOrders) return 0;
    let count = 0;
    for (const [itemId, rawQty] of Object.entries(player.menuOrders)) {
      if (quickMenuIdSet.has(itemId)) continue;
      const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
      if (qty > 0 && menuItemById.has(itemId)) {
        count += qty;
      }
    }
    return count;
  };

  const columnCounts = useMemo(() => {
    return [0, 1].map((colIdx) => {
      const quickItem = quickMenuItems[colIdx];
      return lobbyPlayers.reduce((sum, p) => {
        const menuQty = quickItem
          ? Math.max(0, Math.floor(p.menuOrders?.[quickItem.id] ?? 0))
          : 0;
        if (menuQty > 0) return sum + menuQty;
        return sum + (p.checks[colIdx] ? 1 : 0);
      }, 0);
    });
  }, [lobbyPlayers, quickMenuItems]);

  const totalMenuCount = useMemo(() => {
    return lobbyPlayers.reduce((sum, p) => {
      if (!p.menuOrders) return sum;
      for (const [itemId, rawQty] of Object.entries(p.menuOrders)) {
        if (quickMenuIdSet.has(itemId)) continue;
        const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
        if (qty > 0 && menuItemById.has(itemId)) {
          sum += qty;
        }
      }
      return sum;
    }, 0);
  }, [lobbyPlayers, menuItemById, quickMenuIdSet]);

  const hasAnyCheck = useMemo(
    () =>
      lobbyPlayers.some(
        (p) => Boolean(p.checks[0] || p.checks[1]) || getPlayerMenuSummary(p).count > 0
      ),
    [lobbyPlayers, menuItemById]
  );


  const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

  /** Resolve the club member for a seat (by memberId, then by phone digits). */
  const resolveMemberForPlayer = (player: {
    memberId?: string;
    phone?: string;
  }): CafeMember | undefined => {
    if (player.memberId) {
      const byId = cafeMemberById.get(player.memberId);
      if (byId) return byId;
    }
    return findMemberByPhone(memberPhoneIndex, player.phone);
  };

  /**
   * آمار کافه/بانک بازیکن در بازه ۱۲ ساعته (برای مجموعه بازی‌ها).
   * - ordersSum: مجموع سفارشات واقعی ثبت‌شده
   * - bankSum: مجموع مبالغ بانک ثبت‌شده
   * قاعده نهایی کافه در بازه: max(ordersSum, bankAmount) در صورت فعال بودن بانک
   *   ⇒ اگر ordersSum >= bankAmount بانک اضافه نمی‌شود.
   */
  const memberCafeWindowStats = (
    member: CafeMember | undefined,
    now = Date.now()
  ): { ordersSum: number; bankSum: number } => {
    let ordersSum = 0;
    let bankSum = 0;
    if (!member?.accountTransactions?.length) return { ordersSum, bankSum };
    for (const tx of member.accountTransactions) {
      if (typeof tx.createdAt !== 'number' || now - tx.createdAt >= TWELVE_HOURS_MS) continue;
      if (typeof tx.cafeOrdersTotal === 'number' && tx.cafeOrdersTotal > 0) {
        ordersSum += tx.cafeOrdersTotal;
      }
      if (typeof tx.cafeBankFee === 'number' && tx.cafeBankFee > 0) {
        bankSum += tx.cafeBankFee;
      }
    }
    return { ordersSum, bankSum };
  };

  const memberHasCafeBankInLast12h = (member: CafeMember | undefined, now = Date.now()): boolean => {
    const { ordersSum, bankSum } = memberCafeWindowStats(member, now);
    const bank = Math.max(0, Math.round(cafeBankAmount));
    // پوشش یعنی یا بانک ثبت شده، یا مجموع سفارشات به حد بانک رسیده/زده بالاتر
    return bankSum > 0 || (bank > 0 && ordersSum >= bank);
  };

  const handleInstantCashier = () => {
    if (activeSeatedPlayers.length === 0) {
      if (hasAnyCheck) {
        triggerHaptic('confirm', hapticEnabled);
        onApplyCashierCharges?.([], true);
        showCashierBanner('بازیکنی برای ثبت انتخاب نشده بود؛ تیک‌ها صفر و سفارش آزاد شد.');
      } else {
        triggerHaptic('tap', hapticEnabled);
        showCashierBanner('ابتدا بازیکنان را در جدول انتخاب کنید.');
      }
      return;
    }

    triggerHaptic('confirm', hapticEnabled);
    const selectedCount = activeSeatedPlayers.length;
    const fee10 = Math.max(0, Math.round(gameEntryFee10 ?? gameEntryUnitFee));
    const fee12 = Math.max(0, Math.round(gameEntryFee12 ?? Math.round(gameEntryUnitFee * 1.2)));
    const fee15 = Math.max(0, Math.round(gameEntryFee15 ?? Math.round(gameEntryUnitFee * 1.5)));
    const entryFeePerPlayer =
      selectedCount >= 15 ? fee15 : selectedCount >= 12 ? fee12 : fee10;
    const safeBankAmount = Math.max(0, Math.round(cafeBankAmount));
    const now = Date.now();

    const charges: CashierChargeEntry[] = activeSeatedPlayers.map((player) => {
      const linkedMember = resolveMemberForPlayer(player);
      const isFemale = linkedMember?.gender === 'female';
      const cafeOrdersTotal = getPlayerTotalCafeCost(player);
      const exemptByGender = cafeBankDisabledForWomen && isFemale;

      const chargeCafe = computeSessionCafeCharge({
        sessionOrders: cafeOrdersTotal,
        bankAmount: safeBankAmount,
        bankEnabled: cafeBankEnabled,
        genderExempt: exemptByGender,
        priorTxs: linkedMember?.accountTransactions,
        now,
      });

      // شرح سفارش کافه برای نمایش در حساب بازیکن
      const orderParts: string[] = [];
      if (player.menuOrders) {
        for (const [itemId, rawQty] of Object.entries(player.menuOrders)) {
          const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
          if (qty <= 0) continue;
          const item = menuItemById.get(itemId);
          if (!item) continue;
          orderParts.push(`${item.name} ×${toPersianDigits(qty)}`);
        }
      }
      for (let col = 0; col < 2; col++) {
        const qItem = quickMenuItems[col];
        if (!qItem) continue;
        const qty = Math.max(0, Math.floor(player.menuOrders?.[qItem.id] ?? 0));
        // already in menuOrders loop if same id
      }
      const cafeOrderDetail = orderParts.length ? orderParts.join('، ') : undefined;

      return {
        seatId: player.id,
        memberId: linkedMember?.id ?? player.memberId,
        playerName: player.name,
        phone: player.phone,
        entryFee: entryFeePerPlayer,
        cafeOrdersTotal: chargeCafe.cafeOrdersTotal,
        cafeBankFee: chargeCafe.cafeBankFee,
        cafeOrderDetail,
        playerCount: selectedCount,
        settleImmediately: false,
      };
    });

    const grandTotal = charges.reduce((sum, c) => {
      // سفارش واقعی + مابه‌التفاوت بانک (اگر باشد)
      return sum + c.entryFee + c.cafeOrdersTotal + c.cafeBankFee;
    }, 0);
    const bankChargedCount = charges.filter((c) => c.cafeBankFee > 0).length;
    const bankSkippedCount = charges.filter((c) => {
      if (!cafeBankEnabled || c.cafeBankFee > 0) return false;
      const linked = c.memberId ? cafeMemberById.get(c.memberId) : undefined;
      const isFemale = linked?.gender === 'female';
      if (cafeBankDisabledForWomen && isFemale) return false;
      // رد شدن به‌خاطر اعتبار ۱۲ ساعته بانک
      return memberHasCafeBankInLast12h(linked, now);
    }).length;
    onApplyCashierCharges?.(charges, true);
    const modeNote = 'در حساب بازیکنان ثبت شد';
    const bankNote =
      bankSkippedCount > 0
        ? `؛ بانک کافه برای ${toPersianDigits(bankSkippedCount)} نفر به‌دلیل محاسبه قبلی در ۱۲ ساعت اخیر اعمال نشد`
        : bankChargedCount > 0
        ? `؛ بانک کافه برای ${toPersianDigits(bankChargedCount)} نفر محاسبه شد`
        : '';
    const ordersSum = charges.reduce((s, c) => s + c.cafeOrdersTotal, 0);
    const bankSum = charges.reduce((s, c) => s + c.cafeBankFee, 0);
    const entrySum = charges.reduce((s, c) => s + c.entryFee, 0);
    const parts = [
      `ورودی ${formatTomanPrice(entrySum)}`,
      ordersSum > 0 ? `سفارش کافه ${formatTomanPrice(ordersSum)}` : null,
      bankSum > 0 ? `بانک کافه ${formatTomanPrice(bankSum)}` : null,
    ].filter(Boolean);
    showCashierBanner(
      `ثبت ${toPersianDigits(selectedCount)} بازیکن · ${parts.join(' + ')} = ${formatTomanPrice(grandTotal)} · ${modeNote}${bankNote} · تسویه از پروفایل عضو.`
    );
  };

  const hasReportedOrders =
    reportedOrdersSnapshot !== null && reportedOrdersSnapshot !== undefined;

  const baristaOrderMessage = useMemo(
    () =>
      buildBaristaOrderMessage(
        lobbyPlayers,
        orderColumns,
        cafeMenu,
        baristaReportTimestamp,
        reportedOrdersSnapshot
      ),
    [lobbyPlayers, orderColumns, cafeMenu, baristaReportTimestamp, reportedOrdersSnapshot]
  );

  const menuPickerPlayerIndex = useMemo(
    () =>
      menuPickerPlayerId
        ? lobbyPlayers.findIndex((p) => p.id === menuPickerPlayerId)
        : -1,
    [lobbyPlayers, menuPickerPlayerId]
  );
  const menuPickerPlayer =
    menuPickerPlayerIndex >= 0 ? lobbyPlayers[menuPickerPlayerIndex] : null;

  const filteredMenuItems = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return cafeMenu.filter((item) => {
      if (menuCategoryFilter !== 'all' && item.category !== menuCategoryFilter) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cafeMenu, menuCategoryFilter, menuSearch]);

  const adjustPlayerMenuItemQty = (player: HomeLobbyPlayer, itemId: string, delta: number) => {
    const currentOrders = player.menuOrders ?? {};
    const currentQty = Math.max(0, Math.floor(currentOrders[itemId] ?? 0));
    const nextQty = Math.max(0, Math.min(99, currentQty + delta));
    const nextOrders: Record<string, number> = { ...currentOrders };
    if (nextQty <= 0) {
      delete nextOrders[itemId];
    } else {
      nextOrders[itemId] = nextQty;
    }
    onUpdatePlayerMenuOrders(
      player.id,
      Object.keys(nextOrders).length > 0 ? nextOrders : undefined
    );
  };

  const baristaOrderHref = useMemo(
    () =>
      buildBaristaOrderHref(
        baristaPhoneDraft,
        baristaMessageMethod,
        baristaOrderMessage
      ),
    [baristaPhoneDraft, baristaMessageMethod, baristaOrderMessage]
  );

  const moveSeat = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= lobbyPlayers.length ||
      toIndex >= lobbyPlayers.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const next = [...lobbyPlayers];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    triggerHaptic('tap', hapticEnabled);
    onReorderLobbyPlayers(next);
  };

  const handleToggleReorderMode = () => {
    triggerHaptic('tap', hapticEnabled);
    setIsReorderMode((prev) => !prev);
    setSelectedMoveId(null);
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleSeatReorderTap = (playerId: string, index: number) => {
    if (!selectedMoveId) {
      triggerHaptic('tap', hapticEnabled);
      setSelectedMoveId(playerId);
      return;
    }
    if (selectedMoveId === playerId) {
      triggerHaptic('tap', hapticEnabled);
      setSelectedMoveId(null);
      return;
    }
    const fromIndex = lobbyPlayers.findIndex((p) => p.id === selectedMoveId);
    if (fromIndex !== -1) {
      moveSeat(fromIndex, index);
    }
    setSelectedMoveId(null);
  };

  const handleDropSeat = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIndex = lobbyPlayers.findIndex((p) => p.id === draggedId);
    const toIndex = lobbyPlayers.findIndex((p) => p.id === targetId);
    if (fromIndex !== -1 && toIndex !== -1) {
      moveSeat(fromIndex, toIndex);
    }
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <div className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 pb-safe transition-colors gc-screen-enter">
      <OfflineBanner />

      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/75 dark:bg-[#0A0908]/75 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-6xl mx-auto h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2 min-h-[40px] px-1 -mr-1 shrink-0 select-none">
            <BrandLogo size="sm" className="p-0" />
            <span
              className="text-base sm:text-[1.1875rem] font-extrabold tracking-wide text-[#C4161C] dark:text-red-500 whitespace-nowrap"
              dir="ltr"
            >
              GodClub
            </span>
          </div>

          <div
            className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1"
            title={todayDate.formattedFull}
          >
            <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 hidden sm:block" />
            <span className="text-[0.6875rem] sm:text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums truncate">
              {todayDate.formattedFull}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenGuide();
              }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
              aria-label="راهنما"
              title="راهنما"
            >
              <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenCustomization();
              }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#1A1714] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
              aria-label="تنظیمات"
              title="تنظیمات"
            >
              <SlidersHorizontal className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-2 sm:py-4 flex-1 flex flex-col gap-2 sm:gap-3.5">
        {/* Active Session Resume Banner */}
        {activeSession && (
          <section className="rounded-xl sm:rounded-2xl border border-amber-500/45 bg-amber-500/12 px-3 py-2 sm:p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-200 truncate">
                {activeSession.scenarioName} · {activeSession.tierLabel}
              </div>
              <p className="text-[0.6875rem] text-amber-800 dark:text-amber-100/85 tabular-nums">
                {activeSession.distributionCompleted === false
                  ? `${toPersianDigits(activeSession.revealedCount ?? 0)} از ${toPersianDigits(activeSession.playerCount)}`
                  : `${toPersianDigits(activeSession.playerCount)} بازیکن`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  onResumeActiveTools();
                }}
                className="min-h-[36px] sm:min-h-[40px] px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
              >
                ادامه بازی
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  onDiscardActiveSession();
                }}
                className="min-h-[36px] sm:min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-[#1A1714] text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                بستن
              </button>
            </div>
          </section>
        )}

        {/* Left-to-Right Action Row: Timer (left), Primary Start (center), Club (right) */}
        <div className="pt-0.5 pb-1 sm:pt-1 sm:pb-2 flex flex-col items-center">
          <div
            dir="ltr"
            className="w-full max-w-[18.5rem] sm:max-w-[23rem] grid grid-cols-3 place-items-center gap-2 sm:gap-5"
          >
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenTools();
              }}
              aria-label="تایمر"
              title="تایمر"
              className="group w-16 h-16 sm:w-[4.75rem] sm:h-[4.75rem] rounded-full bg-blue-600 hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400 active:scale-[0.95] text-white flex flex-col items-center justify-center gap-1 shadow-md shadow-blue-500/25 ring-2 sm:ring-3 ring-blue-500/20 transition-all cursor-pointer select-none focus-visible:outline-none"
            >
              <Timer className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-105 shrink-0" />
              <span className="text-[0.6875rem] sm:text-xs font-extrabold leading-none whitespace-nowrap">
                تایمر
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenScenarios}
              aria-label="شروع"
              title="شروع"
              className="group w-[4.75rem] h-[4.75rem] sm:w-[5.5rem] sm:h-[5.5rem] rounded-full bg-amber-500 hover:bg-amber-400 active:scale-[0.95] text-slate-950 flex flex-col items-center justify-center gap-1 shadow-lg shadow-amber-500/30 ring-3 sm:ring-4 ring-amber-500/25 transition-all cursor-pointer select-none focus-visible:outline-none"
            >
              <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current transition-transform group-hover:scale-105 shrink-0" />
              <span className="text-xs sm:text-sm font-black leading-none whitespace-nowrap">
                شروع
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenCafeMembers();
              }}
              aria-label="کلاب"
              title="اعضای کلاب"
              className="group w-16 h-16 sm:w-[4.75rem] sm:h-[4.75rem] rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 active:scale-[0.95] text-white flex flex-col items-center justify-center gap-1 shadow-md shadow-emerald-500/25 ring-2 sm:ring-3 ring-emerald-500/20 transition-all cursor-pointer select-none focus-visible:outline-none"
            >
              <Coffee className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-105 shrink-0" />
              <span className="text-[0.6875rem] sm:text-xs font-extrabold leading-none whitespace-nowrap">
                کلاب
              </span>
            </button>
          </div>
        </div>

        {/* Minimal 12-Row Players & 4-Checkbox Cafe List (fits mobile viewport without scrolling) */}
        <section className="rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/92 dark:bg-[#141210]/92 backdrop-blur-md p-2.5 sm:p-4 shadow-sm dark:shadow-none space-y-1.5 sm:space-y-2">
          {cashierBanner && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
              <span>{cashierBanner}</span>
              <button
                type="button"
                onClick={() => setCashierBanner(null)}
                className="text-emerald-700 dark:text-emerald-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="بستن پیام"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Column Headers with Custom Icons + Attached Totals */}
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,1.875rem)] sm:grid-cols-[minmax(0,1fr)_repeat(4,2.25rem)] items-center gap-0.5 sm:gap-1 pb-1.5 border-b border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-1 pr-0.5 min-w-0">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    onAddExtraSeat();
                  }}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#100E0C] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="افزودن ردیف"
                  title="افزودن ردیف"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleReorderMode}
                  aria-pressed={isReorderMode}
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                    isReorderMode
                      ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-2xs'
                      : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#100E0C] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                  aria-label={isReorderMode ? 'اتمام چیدمان لیست' : 'چیدمان لیست'}
                  title={isReorderMode ? 'اتمام چیدمان' : 'چیدمان لیست'}
                >
                  {isReorderMode ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  ) : (
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {!isReorderMode && hasAnyCheck && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      onResetAllChecks();
                    }}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#100E0C] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="صفر کردن تیک‌ها"
                    title="صفر کردن تیک‌ها"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {!isReorderMode && (
                <div className="flex-1 flex justify-center min-w-0">
                  <button
                    type="button"
                    onClick={handleInstantCashier}
                    aria-label="ثبت هزینه در حساب بازیکنان"
                    title="ثبت ورودی، سفارش و بانک کافه در حساب بازیکنان — تسویه فقط از پروفایل عضو"
                    className="h-6 sm:h-7 px-2.5 sm:px-3.5 rounded-md sm:rounded-lg border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 text-[0.6875rem] sm:text-xs font-extrabold inline-flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap active:scale-95"
                  >
                    ثبت
                  </button>
                </div>
              )}
            </div>
            {orderColumns.slice(0, 2).map((col, idx) => {
              const count = columnCounts[idx] ?? 0;
              return (
                <div
                  key={col.id}
                  title={`${col.label}: ${toPersianDigits(count)}`}
                  aria-label={`${col.label}: ${toPersianDigits(count)}`}
                  className="flex items-center justify-center gap-0.5 text-slate-700 dark:text-slate-200 min-w-0"
                >
                  <CafeColumnIcon
                    icon={col.icon}
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-400 shrink-0"
                  />
                  <span
                    className={`text-[0.625rem] sm:text-xs font-extrabold tabular-nums leading-none ${
                      count > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {toPersianDigits(count)}
                  </span>
                </div>
              );
            })}

            <div className="col-span-2 flex justify-center min-w-0">
              {!isReorderMode ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    setBaristaCopied(false);
                    setBaristaPhoneDraft(baristaPhone);
                    setBaristaReportTimestamp(getCurrentIranDateTimeLabel());
                    setShowBaristaModal(true);
                  }}
                  aria-label="ارسال سفارش به باریستا"
                  title={
                    hasReportedOrders && !baristaOrderMessage
                      ? 'سفارش‌های قبلی ارسال شده — در انتظار سفارش جدید'
                      : hasReportedOrders
                      ? 'گزارش فقط سفارش‌های جدید به باریستا'
                      : totalMenuCount > 0
                      ? `ارسال سفارش به باریستا (${toPersianDigits(totalMenuCount)} مورد منو)`
                      : 'ارسال سفارش به باریستا'
                  }
                  className={`w-full h-6 sm:h-7 px-1.5 rounded-md sm:rounded-lg border text-[0.6875rem] sm:text-xs font-extrabold inline-flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap active:scale-95 ${
                    baristaOrderMessage
                      ? 'border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#100E0C] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span>سفارش</span>
                </button>
              ) : (
                <div
                  title={`منوی کامل کافه: ${toPersianDigits(totalMenuCount)} مورد`}
                  aria-label={`منوی کامل کافه: ${toPersianDigits(totalMenuCount)}`}
                  className="flex items-center justify-center gap-1 text-slate-700 dark:text-slate-200 min-w-0"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span
                    className={`text-[0.625rem] sm:text-xs font-extrabold tabular-nums leading-none ${
                      totalMenuCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {totalMenuCount > 0 ? toPersianDigits(totalMenuCount) : 'منو'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Seat rows (remove enabled when more than 10 seats) */}
          {frequentLobbySuggestions.length > 0 && (
            <div className="mb-2 px-0.5">
              <div className="text-[0.625rem] font-bold text-slate-500 dark:text-slate-400 mb-1">
                پرتکرار (۷ روز)
              </div>
              <FrequentPlayersBar
                members={frequentLobbySuggestions}
                onPick={(member) => {
                  const emptyIdx = lobbyPlayers.findIndex((p) => p.isSeatPlaceholder);
                  const targetIdx = emptyIdx >= 0 ? emptyIdx : 0;
                  triggerHaptic('tap', hapticEnabled);
                  onAssignSeatMember(lobbyPlayers[targetIdx].id, member);
                }}
              />
            </div>
          )}

          <div className="divide-y divide-slate-200/70 dark:divide-white/6">
            {lobbyPlayers.map((player, idx) => {
              const showClearBtn =
                !isReorderMode && (!player.isSeatPlaceholder || lobbyPlayers.length > 10);
              const isSelectedForMove = isReorderMode && selectedMoveId === player.id;
              const isDragTarget =
                isReorderMode && dragOverId === player.id && draggedId !== player.id;

              return (
                <div
                  key={player.id}
                  draggable={isReorderMode}
                  onDragStart={() => {
                    if (!isReorderMode) return;
                    setDraggedId(player.id);
                    setSelectedMoveId(null);
                  }}
                  onDragOver={(e) => {
                    if (!isReorderMode) return;
                    e.preventDefault();
                    if (dragOverId !== player.id) setDragOverId(player.id);
                  }}
                  onDrop={() => {
                    if (!isReorderMode) return;
                    handleDropSeat(player.id);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`grid grid-cols-[minmax(0,1fr)_repeat(4,1.875rem)] sm:grid-cols-[minmax(0,1fr)_repeat(4,2.25rem)] items-center gap-0.5 sm:gap-1 py-[0.15rem] sm:py-1 transition-colors ${
                    isSelectedForMove
                      ? 'bg-amber-500/14 rounded-md'
                      : isDragTarget
                      ? 'bg-emerald-500/14 rounded-md'
                      : draggedId === player.id
                      ? 'opacity-50'
                      : ''
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1">
                    {isReorderMode ? (
                      <button
                        type="button"
                        onClick={() => handleSeatReorderTap(player.id, idx)}
                        className={`min-w-0 flex-1 text-right flex items-center gap-1.5 py-0.5 px-1 rounded-md transition-colors cursor-pointer ${
                          isSelectedForMove
                            ? 'text-[0.6875rem] sm:text-xs font-extrabold text-amber-700 dark:text-amber-300'
                            : player.isSeatPlaceholder
                            ? 'text-[0.6875rem] sm:text-xs font-medium text-slate-400 dark:text-slate-500 hover:bg-amber-500/10'
                            : 'text-[0.6875rem] sm:text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-amber-500/10'
                        }`}
                        aria-label={`انتخاب ${player.name} برای جابه‌جایی`}
                      >
                        <GripVertical className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="min-w-[1.25rem] text-center font-extrabold tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                          {toPersianDigits(idx + 1)}
                        </span>
                        <span className="truncate">
                          {player.isSeatPlaceholder ? 'انتخاب بازیکن' : player.name}
                        </span>
                      </button>
                    ) : (
                      <>
                        {showClearBtn && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('tap', hapticEnabled);
                              onClearOrRemoveSeat(player.id);
                            }}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-red-500/25 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            aria-label={`حذف ${player.name}`}
                            title="حذف / خالی کردن صندلی"
                          >
                            <X className="w-4 h-4" strokeWidth={2.4} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openSeatPicker(idx)}
                          className="min-w-0 flex-1 text-right flex items-center gap-1.5 py-0.5 px-1 rounded-lg hover:bg-amber-500/10 transition-colors cursor-pointer"
                        >
                          <span
                            className={`min-w-[1.375rem] h-6 px-1 rounded-md text-[0.6875rem] sm:text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                              player.isSeatPlaceholder
                                ? 'bg-slate-100 dark:bg-white/6 text-slate-500 dark:text-slate-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {toPersianDigits(idx + 1)}
                          </span>
                          <span
                            className={`truncate text-[0.6875rem] sm:text-xs ${
                              player.isSeatPlaceholder
                                ? 'font-medium text-slate-400 dark:text-slate-500'
                                : 'font-bold text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {player.isSeatPlaceholder ? 'انتخاب بازیکن' : player.name}
                          </span>
                          {!player.isSeatPlaceholder && (() => {
                            const linked = player.memberId
                              ? cafeMemberById.get(player.memberId)
                              : undefined;
                            const rawPhone =
                              (linked ? getMemberPhones(linked)[0] : undefined) ??
                              player.phone ??
                              '';
                            const norm = normalizePhoneForMatch(rawPhone);
                            const isDuplicate = duplicateSeatedNameKeys.has(
                              player.name.trim().toLowerCase()
                            );
                            const dupHint = isDuplicate
                              ? norm
                                ? toPersianDigits(norm.slice(-4))
                                : linked?.birthDate
                                ? formatBirthDateDisplay(linked.birthDate)
                                : ''
                              : '';
                            return (
                              <>
                                {!norm && (
                                  <span
                                    title={`شماره تماس برای ${player.name} ثبت نشده است`}
                                    aria-label={`شماره تماس برای ${player.name} ثبت نشده است`}
                                    className="inline-flex items-center justify-center text-rose-500/85 dark:text-rose-400/85 shrink-0"
                                  >
                                    <PhoneOff className="w-3 h-3" />
                                  </span>
                                )}
                                {dupHint && (
                                  <span className="text-[0.625rem] font-bold text-amber-700/85 dark:text-amber-300/85 tabular-nums shrink-0">
                                    ({dupHint})
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </button>
                      </>
                    )}
                  </div>

                  {isReorderMode ? (
                    <div className="col-span-4 flex items-center justify-end gap-1.5 pl-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSeat(idx, idx - 1)}
                        className="w-7 h-6 sm:w-8 sm:h-7 rounded-md sm:rounded-lg border border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/60 disabled:opacity-30 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`انتقال ${player.name} به بالا`}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === lobbyPlayers.length - 1}
                        onClick={() => moveSeat(idx, idx + 1)}
                        className="w-7 h-6 sm:w-8 sm:h-7 rounded-md sm:rounded-lg border border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/60 disabled:opacity-30 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`انتقال ${player.name} به پایین`}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      {([0, 1] as const).map((colIdx) => {
                        const quickItem = quickMenuItems[colIdx];
                        const quickQty = quickItem
                          ? Math.max(0, Math.floor(player.menuOrders?.[quickItem.id] ?? 0))
                          : 0;
                        const checked = Boolean(player.checks[colIdx]) || quickQty > 0;
                        return (
                          <div key={colIdx} className="flex justify-center">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              aria-label={`${orderColumns[colIdx]?.label ?? 'گزینه'} برای ${player.name}`}
                              onClick={() => {
                                triggerHaptic('tap', hapticEnabled);
                                onToggleLobbyPlayerCheck(player.id, colIdx);
                              }}
                              className={`w-7 h-6 sm:w-8 sm:h-7 rounded-md sm:rounded-lg border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                checked
                                  ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-2xs'
                                  : 'border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/50 text-transparent'
                              }`}
                            >
                              {checked &&
                                (quickQty > 1 ? (
                                  <span className="text-[0.6875rem] font-black tabular-nums leading-none">
                                    {toPersianDigits(quickQty)}
                                  </span>
                                ) : (
                                  <Check className="w-3.5 h-3.5" strokeWidth={3} />
                                ))}
                            </button>
                          </div>
                        );
                      })}

                      {(() => {
                        const menuCount = getPlayerExtraMenuCount(player);
                        return (
                          <div className="col-span-2 flex justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('tap', hapticEnabled);
                                setMenuSearch('');
                                setMenuCategoryFilter('all');
                                setMenuPickerPlayerId(player.id);
                              }}
                              aria-label={`منوی کافه برای ${player.name}`}
                              title="انتخاب از منوی کامل کافه"
                              className={`w-full h-6 sm:h-7 px-1.5 rounded-md sm:rounded-lg border text-[0.6875rem] sm:text-xs font-extrabold inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                                menuCount > 0
                                  ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-2xs'
                                  : 'border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#0A0908] hover:border-amber-500/50 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <span className="tabular-nums">
                                {menuCount > 0 ? toPersianDigits(menuCount) : 'منو'}
                              </span>
                            </button>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              );
            })}
          </div>

        </section>
      </main>

      {/* Seat Picker Modal: Select Cafe Member, Enter Name, or Register New Member */}
      {editingSeat && editingSeatIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={closeSeatPicker}
        >
          <div
            className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                سیت {toPersianDigits(editingSeatIndex + 1)}
              </span>
              <div className="flex items-center gap-1.5">
                {!editingSeat.isSeatPlaceholder && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      onClearOrRemoveSeat(editingSeat.id);
                      closeSeatPicker();
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg border border-red-500/35 bg-red-500/10 text-[0.6875rem] font-bold text-red-600 dark:text-red-300 cursor-pointer"
                  >
                    خالی کردن
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeSeatPicker}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {/* Register New Member (Icon-only submit) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = customNameInput.trim();
                  if (!clean) return;
                  triggerHaptic('confirm', hapticEnabled);
                  onAssignSeatCustom(editingSeat.id, clean, customPhoneInput.trim(), true);
                  closeSeatPicker();
                }}
                className="flex items-stretch gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] p-2.5"
              >
                <div className="flex-1 min-w-0 space-y-2">
                  <input
                    type="text"
                    value={customNameInput}
                    onChange={(e) => setCustomNameInput(e.target.value)}
                    placeholder="نام بازیکن..."
                    autoFocus
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={customPhoneInput}
                    onChange={(e) => setCustomPhoneInput(e.target.value)}
                    placeholder="شماره موبایل (اختیاری — چند شماره با ،)"
                    className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!customNameInput.trim()}
                  className="w-12 rounded-xl border border-emerald-500/45 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed shrink-0 transition-colors"
                  aria-label="ثبت عضو جدید"
                  title="ثبت عضو جدید"
                >
                  <UserPlus className="w-5 h-5" />
                </button>
              </form>

              {/* Available Cafe Members (excluding already seated players by memberId) */}
              <div className="space-y-2">
                {availableCafeMembers.length >= 5 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="جستجو نام یا شماره..."
                      className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] pr-8 pl-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                <div className="divide-y divide-slate-200 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0A0908]/70 overflow-hidden">
                  {filteredCafeMembers.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      {availableCafeMembers.length === 0
                        ? 'همه اعضای کافه در لیست آماده بازی هستند'
                        : 'عضوی یافت نشد'}
                    </p>
                  ) : (
                    filteredCafeMembers.map((member, idx) => {
                      const memberPhones = getMemberPhones(member);
                      const isDuplicateName = duplicateMemberNameKeys.has(
                        member.name.trim().toLowerCase()
                      );
                      const subDetails: string[] = [];
                      if (memberPhones[0]) {
                        subDetails.push(
                          memberPhones.length > 1
                            ? `${toPersianDigits(memberPhones[0])} (+${toPersianDigits(memberPhones.length - 1)})`
                            : toPersianDigits(memberPhones[0])
                        );
                      }
                      if (isDuplicateName && member.birthDate) {
                        subDetails.push(formatBirthDateDisplay(member.birthDate));
                      }
                      if (isDuplicateName && !subDetails.length && member.notes) {
                        subDetails.push(member.notes.split('\n')[0].slice(0, 28));
                      }

                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('confirm', hapticEnabled);
                            onAssignSeatMember(editingSeat.id, member);
                            closeSeatPicker();
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2.5 text-right hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={member.avatarUrl || buildPortraitAvatarDataUrl(idx)}
                              alt={member.name}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-white/15 shrink-0"
                            />
                            <div className="min-w-0 text-right">
                              <span className="block text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                {member.name}
                              </span>
                              {(isDuplicateName || memberPhones.length > 1) &&
                                subDetails.length > 0 && (
                                  <span className="block text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                                    {subDetails.join(' · ')}
                                  </span>
                                )}
                            </div>
                          </div>
                          {member.gender && (
                            <span
                              className={`text-[0.6875rem] font-bold shrink-0 ${
                                member.gender === 'male'
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {member.gender === 'male' ? 'آقا' : 'خانم'}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Barista Order Modal */}
      {showBaristaModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setShowBaristaModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Coffee className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  ارسال سفارش به باریستا
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowBaristaModal(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  شماره باریستا
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={baristaPhoneDraft}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setBaristaPhoneDraft(nextVal);
                    onUpdateBaristaConfig?.({ baristaPhone: nextVal.trim() });
                  }}
                  placeholder="09123456789"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#0A0908] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  نحوه ارسال
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908]">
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
                    const selected = baristaMessageMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap', hapticEnabled);
                          onUpdateBaristaConfig?.({ baristaMessageMethod: opt.id });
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
                {baristaMessageMethod === 'bale' && (
                  <p className="text-[0.6875rem] text-teal-700 dark:text-teal-300 font-medium">
                    هنگام ارسال در بله، متن سفارش خودکار کپی می‌شود تا در چت الصاق کنید.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    متن سفارش
                  </span>
                  {baristaOrderMessage && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        void copyTextToClipboard(baristaOrderMessage).then((res) => {
                          if (res.ok) {
                            setBaristaCopied(true);
                            window.setTimeout(() => setBaristaCopied(false), 1800);
                          }
                        });
                      }}
                      className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {baristaCopied ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>کپی شد</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>کپی متن</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                {hasReportedOrders && (
                  <p className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300">
                    سفارش قبلی ثبت شده است؛ فقط سفارش‌های جدید گزارش می‌شوند.
                  </p>
                )}
                {baristaOrderMessage ? (
                  <pre className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] p-3 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans max-h-44 overflow-y-auto">
                    {baristaOrderMessage}
                  </pre>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-5 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
                    {hasReportedOrders
                      ? 'سفارش جدیدی نسبت به گزارش قبلی ثبت نشده است.'
                      : 'هنوز بازیکنی در جدول ثبت نشده است.'}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 pt-3 border-t border-slate-200 dark:border-white/10 flex items-center gap-2 shrink-0">
              {baristaOrderHref ? (
                baristaMessageMethod === 'sms' ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('confirm', hapticEnabled);
                      onUpdateBaristaConfig?.({
                        baristaPhone: baristaPhoneDraft.trim(),
                        baristaMessageMethod,
                      });
                      if (baristaOrderMessage) {
                        void copyTextToClipboard(baristaOrderMessage);
                      }
                      // این بخش برای Capacitor آماده شده
                      void NativeServices.sms.dispatch({
                        phones: baristaPhoneDraft,
                        message: baristaOrderMessage,
                        preferredMode: 'direct-android',
                      }).then((res) => {
                        if (res.ok && res.mode !== 'intent-fallback') {
                          showCashierBanner('سفارش باریستا مستقیماً پیامک شد.');
                        } else if (!res.ok && res.errorMessage) {
                          showCashierBanner(res.errorMessage);
                        }
                      });
                      onCommitBaristaOrderReport?.();
                      setShowBaristaModal(false);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>ارسال پیامک</span>
                  </button>
                ) : (
                  <a
                    href={baristaOrderHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      triggerHaptic('confirm', hapticEnabled);
                      onUpdateBaristaConfig?.({
                        baristaPhone: baristaPhoneDraft.trim(),
                        baristaMessageMethod,
                      });
                      if (baristaOrderMessage) {
                        void copyTextToClipboard(baristaOrderMessage);
                      }
                      // این بخش برای Capacitor آماده شده
                      if (NativeServices.runtime.isNative()) {
                        e.preventDefault();
                        void NativeServices.browser.openExternal(baristaOrderHref);
                      }
                      onCommitBaristaOrderReport?.();
                      setShowBaristaModal(false);
                    }}
                    className={`flex-1 min-h-[44px] rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                      baristaMessageMethod === 'bale'
                        ? 'bg-teal-600 hover:bg-teal-500 text-white'
                        : baristaMessageMethod === 'telegram'
                        ? 'bg-sky-500 hover:bg-sky-400 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {baristaMessageMethod === 'bale' ? (
                      <MessageCircleMore className="w-4 h-4" />
                    ) : baristaMessageMethod === 'telegram' ? (
                      <Send className="w-4 h-4" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                    <span>
                      {baristaMessageMethod === 'bale'
                        ? 'ارسال در بله'
                        : baristaMessageMethod === 'telegram'
                        ? 'ارسال در تلگرام'
                        : 'ارسال در واتساپ'}
                    </span>
                  </a>
                )
              ) : baristaOrderMessage ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('confirm', hapticEnabled);
                    void copyTextToClipboard(baristaOrderMessage);
                    onCommitBaristaOrderReport?.();
                    setShowBaristaModal(false);
                    showCashierBanner('سفارش کپی و ثبت شد؛ سفارش‌های بعدی مجزا گزارش می‌شوند.');
                  }}
                  className="flex-1 min-h-[44px] rounded-xl font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>کپی و ثبت سفارش</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex-1 min-h-[44px] rounded-xl bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400 font-bold text-xs cursor-not-allowed"
                >
                  {hasReportedOrders
                    ? 'سفارش جدیدی ثبت نشده است'
                    : 'ابتدا بازیکنان را در جدول ثبت کنید'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Full Cafe Menu Picker Modal */}
      {menuPickerPlayer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setMenuPickerPlayerId(null)}
        >
          <div
            className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141210] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <UtensilsCrossed className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                  منوی کافه ·{' '}
                  {menuPickerPlayer.isSeatPlaceholder
                    ? `سیت ${toPersianDigits(menuPickerPlayerIndex + 1)}`
                    : menuPickerPlayer.name}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {getPlayerMenuSummary(menuPickerPlayer).count > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap', hapticEnabled);
                      onUpdatePlayerMenuOrders(menuPickerPlayer.id, undefined);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg border border-red-500/35 bg-red-500/10 text-[0.6875rem] font-bold text-red-600 dark:text-red-300 cursor-pointer"
                  >
                    پاک کردن
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMenuPickerPlayerId(null)}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search, Cafe Bank Option & Category Tabs */}
            <div className="px-4 pt-3 pb-2 space-y-2 border-b border-slate-200/80 dark:border-white/8 shrink-0">
              {/* Cafe Bank Control Bar */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <span>بانک کافه</span>
                      <span className="text-[0.6875rem] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        {cafeBankEnabled
                          ? `· ${formatTomanPrice(cafeBankAmount)}`
                          : '· غیرفعال'}
                      </span>
                    </div>
                    {cafeBankEnabled && cafeBankDisabledForWomen && (
                      <div className="text-[0.625rem] font-semibold text-rose-700 dark:text-rose-300">
                        غیرفعال برای بانوان روشن است
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        onUpdateCashierConfig?.({ cafeBankEnabled: !cafeBankEnabled });
                      }}
                      className={`min-h-[30px] px-2.5 rounded-lg text-[0.6875rem] font-extrabold cursor-pointer transition-colors whitespace-nowrap ${
                        cafeBankEnabled
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141210] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cafeBankEnabled ? 'فعال' : 'غیرفعال'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        setShowMenuCafeBankConfig((prev) => !prev);
                      }}
                      className="min-h-[30px] px-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141210] text-[0.6875rem] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>تنظیم</span>
                      {showMenuCafeBankConfig ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>

                {showMenuCafeBankConfig && (
                  <div className="pt-2 border-t border-amber-500/20 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="flex items-center gap-1.5">
                      <span className="text-[0.6875rem] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        مبلغ (تومان):
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        value={String(cafeBankAmount)}
                        onChange={(e) =>
                          onUpdateCashierConfig?.({
                            cafeBankAmount: parseNumericToman(e.target.value),
                          })
                        }
                        className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#141210] px-2.5 text-xs font-extrabold text-slate-900 dark:text-slate-100 text-left tabular-nums focus:outline-none focus:border-amber-500"
                      />
                    </label>

                    <button
                      type="button"
                      aria-pressed={cafeBankDisabledForWomen}
                      onClick={() => {
                        triggerHaptic('tap', hapticEnabled);
                        onUpdateCashierConfig?.({
                          cafeBankDisabledForWomen: !cafeBankDisabledForWomen,
                        });
                      }}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[0.6875rem] font-extrabold inline-flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        cafeBankDisabledForWomen
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                          : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>غیرفعال برای بانوان</span>
                      <span>{cafeBankDisabledForWomen ? 'بله' : 'خیر'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="جستجو در منو..."
                  className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0908] pr-9 pl-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setMenuCategoryFilter('all')}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[0.6875rem] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    menuCategoryFilter === 'all'
                      ? 'bg-amber-500 text-slate-950 font-extrabold'
                      : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  همه
                </button>
                {CAFE_MENU_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setMenuCategoryFilter(cat.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[0.6875rem] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                      menuCategoryFilter === cat.id
                        ? 'bg-amber-500 text-slate-950 font-extrabold'
                        : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Menu Items List */}
            <div className="p-4 space-y-3 overflow-y-auto flex-1">
              {filteredMenuItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  آیتمی در این بخش وجود ندارد.
                </p>
              ) : (
                (menuCategoryFilter === 'all'
                  ? CAFE_MENU_CATEGORIES.map((cat) => ({
                      cat,
                      items: filteredMenuItems.filter((i) => i.category === cat.id),
                    })).filter((group) => group.items.length > 0)
                  : [
                      {
                        cat:
                          CAFE_MENU_CATEGORIES.find((c) => c.id === menuCategoryFilter) ??
                          CAFE_MENU_CATEGORIES[0],
                        items: filteredMenuItems,
                      },
                    ]
                ).map((group) => (
                  <div key={group.cat.id} className="space-y-1.5">
                    <div className="text-[0.6875rem] font-extrabold text-amber-700 dark:text-amber-400 px-1">
                      {group.cat.label}
                    </div>
                    <div className="divide-y divide-slate-200/80 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0A0908]/70 overflow-hidden">
                      {group.items.map((item) => {
                        const qty = Math.max(
                          0,
                          Math.floor(menuPickerPlayer.menuOrders?.[item.id] ?? 0)
                        );
                        return (
                          <div
                            key={item.id}
                            className={`px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                              qty > 0 ? 'bg-amber-500/8' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                {item.name}
                              </div>
                              <div className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatTomanPrice(item.price)}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={qty <= 0}
                                onClick={() => {
                                  triggerHaptic('tap', hapticEnabled);
                                  adjustPlayerMenuItemQty(menuPickerPlayer, item.id, -1);
                                }}
                                aria-label={`کم کردن ${item.name}`}
                                className="w-8 h-8 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#141210] hover:border-amber-500/50 disabled:opacity-35 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span
                                className={`min-w-[1.5rem] text-center text-xs sm:text-sm font-extrabold tabular-nums ${
                                  qty > 0
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {toPersianDigits(qty)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('tap', hapticEnabled);
                                  adjustPlayerMenuItemQty(menuPickerPlayer, item.id, 1);
                                }}
                                aria-label={`افزودن ${item.name}`}
                                className="w-8 h-8 rounded-lg border border-amber-500/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Subtotal & Cafe Bank Status */}
            {(() => {
              const { count } = getPlayerMenuSummary(menuPickerPlayer);
              const totalCost = getPlayerTotalCafeCost(menuPickerPlayer);
              const linked = resolveMemberForPlayer(menuPickerPlayer);
              const isFemaleExempt =
                cafeBankDisabledForWomen && linked?.gender === 'female';
              const safeBankAmount = Math.max(0, Math.round(cafeBankAmount));
              const bankAlreadyInWindow = memberHasCafeBankInLast12h(linked);
              const bankShortfall =
                cafeBankEnabled &&
                !isFemaleExempt &&
                !bankAlreadyInWindow &&
                safeBankAmount > 0
                  ? Math.max(0, safeBankAmount - totalCost)
                  : 0;

              return (
                <div className="px-4 py-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0 bg-slate-50/70 dark:bg-[#0A0908]/70">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[0.6875rem] text-slate-600 dark:text-slate-300 tabular-nums font-bold">
                      {totalCost > 0
                        ? `${toPersianDigits(count)} مورد · ${formatTomanPrice(totalCost)}`
                        : count > 0
                        ? `${toPersianDigits(count)} مورد انتخاب شده`
                        : 'آیتمی انتخاب نشده'}
                    </div>
                    {cafeBankEnabled && safeBankAmount > 0 && (
                      <div className="text-[0.625rem] font-bold tabular-nums">
                        {isFemaleExempt ? (
                          <span className="text-rose-600 dark:text-rose-300">
                            بانک کافه برای بانوان غیرفعال است
                          </span>
                        ) : bankAlreadyInWindow ? (
                          <span className="text-slate-500 dark:text-slate-400">
                            حداقل بانک کافه در این ۱۲ ساعت پوشش داده شده — فقط سفارش و ورودی
                          </span>
                        ) : bankShortfall === 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            سفارش به حد بانک رسیده ✓
                          </span>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-300">
                            مجموع کافه در ۱۲ ساعت با بانک مقایسه می‌شود؛ هر کدام بیشتر باشد ملاک است
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('confirm', hapticEnabled);
                      setMenuPickerPlayerId(null);
                    }}
                    className="min-h-[40px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer shrink-0"
                  >
                    تایید
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
