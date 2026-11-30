import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  GraduationCap,
  GripVertical,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Timer,
  UserPlus,
  X,
} from 'lucide-react';
import { buildPortraitAvatarDataUrl } from '../../data/defaultCafeMembers';
import {
  ActiveGameSession,
  CafeMember,
  CafeOrderColumn,
  HomeLobbyPlayer,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { formatBirthDateDisplay, getTodayJalaliInIran } from '../../utils/jalali';
import {
  getMemberPhones,
  memberMatchesPhoneQuery,
  normalizePhoneForMatch,
  toPersianDigits,
} from '../../utils/persian';
import { BrandLogo } from '../BrandLogo';
import { CafeColumnIcon } from '../CafeColumnIcon';
import { OfflineBanner } from '../OfflineBanner';

interface HomeScreenProps {
  activeSession: ActiveGameSession | null;
  lobbyPlayers: HomeLobbyPlayer[];
  cafeMembers: CafeMember[];
  orderColumns: CafeOrderColumn[];
  hapticEnabled?: boolean;
  onOpenScenarios: () => void;
  onOpenTools: () => void;
  onOpenCafeMembers: () => void;
  onResumeActiveTools: () => void;
  onDiscardActiveSession: () => void;
  onOpenGuide: () => void;
  onOpenCustomization: () => void;
  onOpenCafeAbout: () => void;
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
  hapticEnabled = false,
  onOpenScenarios,
  onOpenTools,
  onOpenCafeMembers,
  onResumeActiveTools,
  onDiscardActiveSession,
  onOpenGuide,
  onOpenCustomization,
  onOpenCafeAbout,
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

  const columnCounts = useMemo(() => {
    return [0, 1, 2, 3].map((colIdx) =>
      lobbyPlayers.reduce((sum, p) => sum + (p.checks[colIdx] ? 1 : 0), 0)
    );
  }, [lobbyPlayers]);

  const hasAnyCheck = useMemo(
    () => lobbyPlayers.some((p) => p.checks.some(Boolean)),
    [lobbyPlayers]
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
    <div className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 pb-safe transition-colors">
      <OfflineBanner />

      {/* Compact Top Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/75 dark:bg-[#090B10]/75 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-6xl mx-auto h-12 sm:h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2 min-h-[40px] shrink-0">
            <BrandLogo size="sm" className="p-0" />
            <span
              className="text-base sm:text-[1.1875rem] font-extrabold tracking-wide text-[#C4161C] dark:text-red-500 whitespace-nowrap"
              dir="ltr"
            >
              Dialogue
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
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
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
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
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
                className="min-h-[36px] sm:min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-white/20 bg-white dark:bg-[#161B28] text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                بستن
              </button>
            </div>
          </section>
        )}

        {/* Left-to-Right Action Row: Primary Start emphasized + minimal secondary buttons */}
        <div className="pt-0.5 pb-1 sm:pt-1 sm:pb-2 flex flex-col items-center">
          <div
            dir="ltr"
            className="w-full max-w-[22.5rem] sm:max-w-[28.75rem] grid grid-cols-4 place-items-center gap-2 sm:gap-6"
          >
            <button
              type="button"
              onClick={handleOpenScenarios}
              aria-label="شروع"
              title="شروع"
              className="group flex flex-col items-center gap-1 sm:gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-[3.625rem] h-[3.625rem] sm:w-[4.75rem] sm:h-[4.75rem] rounded-full bg-amber-500 hover:bg-amber-400 group-active:scale-[0.95] text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30 ring-3 sm:ring-4 ring-amber-500/25 transition-all">
                <Play className="w-6 h-6 sm:w-8 sm:h-8 fill-current transition-transform group-hover:scale-105" />
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                شروع
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenTools();
              }}
              aria-label="تایمر"
              title="تایمر"
              className="group flex flex-col items-center gap-1 sm:gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-12 h-12 sm:w-[4.25rem] sm:h-[4.25rem] rounded-full bg-blue-600 hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400 group-active:scale-[0.95] text-white flex items-center justify-center shadow-md shadow-blue-500/25 ring-2 sm:ring-3 ring-blue-500/20 transition-all">
                <Timer className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-105" />
              </span>
              <span className="text-[0.6875rem] sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                تایمر
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenCafeMembers();
              }}
              aria-label="کافه"
              title="اعضای کافه"
              className="group flex flex-col items-center gap-1 sm:gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-12 h-12 sm:w-[4.25rem] sm:h-[4.25rem] rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 group-active:scale-[0.95] text-white flex items-center justify-center shadow-md shadow-emerald-500/25 ring-2 sm:ring-3 ring-emerald-500/20 transition-all">
                <Coffee className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-105" />
              </span>
              <span className="text-[0.6875rem] sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                کافه
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenCafeAbout();
              }}
              aria-label="دیالوگ"
              title="معرفی کافه دیالوگ"
              className="group flex flex-col items-center gap-1 sm:gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-12 h-12 sm:w-[4.25rem] sm:h-[4.25rem] rounded-full bg-white border-2 border-[#C4161C]/65 group-active:scale-[0.95] flex items-center justify-center shadow-md shadow-[#C4161C]/25 ring-2 sm:ring-3 ring-[#C4161C]/20 overflow-hidden transition-all p-1 sm:p-1.5">
                <BrandLogo
                  size="md"
                  className="w-full h-full rounded-full border-0 shadow-none p-0 bg-transparent transition-transform group-hover:scale-105"
                />
              </span>
              <span className="text-[0.6875rem] sm:text-sm font-bold text-[#C4161C] dark:text-red-400 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                دیالوگ
              </span>
            </button>
          </div>
        </div>

        {/* Minimal 12-Row Players & 4-Checkbox Cafe List (fits mobile viewport without scrolling) */}
        <section className="rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/92 dark:bg-[#121620]/92 backdrop-blur-md p-2.5 sm:p-4 shadow-sm dark:shadow-none space-y-1.5 sm:space-y-2">
          {/* Column Headers with Custom Icons + Attached Totals */}
          <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,2.5rem)] sm:grid-cols-[minmax(0,1fr)_repeat(4,3.75rem)] items-center gap-1 sm:gap-2 pb-1.5 border-b border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-1 pr-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  onAddExtraSeat();
                }}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0B0E15] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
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
                    : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0B0E15] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300'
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
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0B0E15] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="صفر کردن تیک‌ها"
                  title="صفر کردن تیک‌ها"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {orderColumns.map((col, idx) => {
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
          </div>

          {/* 12+ Seat Rows (compact vertical rhythm, zero inner scroll trap) */}
          <div className="divide-y divide-slate-200/70 dark:divide-white/6">
            {lobbyPlayers.map((player, idx) => {
              const showClearBtn =
                !isReorderMode && (!player.isSeatPlaceholder || lobbyPlayers.length > 12);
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
                  className={`grid grid-cols-[minmax(0,1fr)_repeat(4,2.5rem)] sm:grid-cols-[minmax(0,1fr)_repeat(4,3.75rem)] items-center gap-1 sm:gap-2 py-[0.15rem] sm:py-1 transition-colors ${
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
                          {!player.isSeatPlaceholder &&
                            duplicateSeatedNameKeys.has(player.name.trim().toLowerCase()) && (() => {
                              const linked = player.memberId
                                ? cafeMemberById.get(player.memberId)
                                : undefined;
                              const rawPhone =
                                (linked ? getMemberPhones(linked)[0] : undefined) ??
                                player.phone ??
                                '';
                              const norm = normalizePhoneForMatch(rawPhone);
                              const hint = norm
                                ? toPersianDigits(norm.slice(-4))
                                : linked?.birthDate
                                ? formatBirthDateDisplay(linked.birthDate)
                                : '';
                              return hint ? (
                                <span className="text-[0.625rem] font-bold text-amber-700/85 dark:text-amber-300/85 tabular-nums shrink-0">
                                  ({hint})
                                </span>
                              ) : null;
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
                        className="w-7 h-6 sm:w-8 sm:h-7 rounded-md sm:rounded-lg border border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/60 disabled:opacity-30 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`انتقال ${player.name} به بالا`}
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === lobbyPlayers.length - 1}
                        onClick={() => moveSeat(idx, idx + 1)}
                        className="w-7 h-6 sm:w-8 sm:h-7 rounded-md sm:rounded-lg border border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/60 disabled:opacity-30 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`انتقال ${player.name} به پایین`}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    ([0, 1, 2, 3] as const).map((colIdx) => {
                      const checked = player.checks[colIdx];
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
                                : 'border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/50 text-transparent'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                          </button>
                        </div>
                      );
                    })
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
            className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden"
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
                className="flex items-stretch gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] p-2.5"
              >
                <div className="flex-1 min-w-0 space-y-2">
                  <input
                    type="text"
                    value={customNameInput}
                    onChange={(e) => setCustomNameInput(e.target.value)}
                    placeholder="نام بازیکن..."
                    autoFocus
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    value={customPhoneInput}
                    onChange={(e) => setCustomPhoneInput(e.target.value)}
                    placeholder="شماره موبایل (اختیاری — چند شماره با ،)"
                    className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-left tabular-nums focus:outline-none focus:border-amber-500"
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
                      className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#090B10] pr-8 pl-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                )}

                <div className="divide-y divide-slate-200 dark:divide-white/8 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#090B10]/70 overflow-hidden">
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
    </div>
  );
};
