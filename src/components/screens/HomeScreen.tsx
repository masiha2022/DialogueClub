import React, { useMemo, useState } from 'react';
import {
  Check,
  Coffee,
  GraduationCap,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  X,
} from 'lucide-react';
import { ActiveGameSession, CafeOrderColumn, HomeLobbyPlayer } from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import { toPersianDigits } from '../../utils/persian';
import { BrandLogo } from '../BrandLogo';
import { OfflineBanner } from '../OfflineBanner';

interface HomeScreenProps {
  activeSession: ActiveGameSession | null;
  lobbyPlayers: HomeLobbyPlayer[];
  orderColumns: CafeOrderColumn[];
  hapticEnabled?: boolean;
  onStartSelectScenario: () => void;
  onOpenScenarios: () => void;
  onOpenTools: () => void;
  onOpenCafeMembers: () => void;
  onResumeActiveTools: () => void;
  onDiscardActiveSession: () => void;
  onOpenGuide: () => void;
  onOpenCustomization: () => void;
  onOpenCafeAbout: () => void;
  onAddQuickLobbyPlayer: (name: string) => void;
  onRemoveLobbyPlayer: (playerId: string) => void;
  onToggleLobbyPlayerCheck: (playerId: string, colIndex: 0 | 1 | 2 | 3) => void;
  onResetAllChecks: () => void;
  onUpdateOrderColumns: (next: CafeOrderColumn[]) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  activeSession,
  lobbyPlayers,
  orderColumns,
  hapticEnabled = false,
  onStartSelectScenario,
  onOpenScenarios,
  onOpenTools,
  onOpenCafeMembers,
  onResumeActiveTools,
  onDiscardActiveSession,
  onOpenGuide,
  onOpenCustomization,
  onOpenCafeAbout,
  onAddQuickLobbyPlayer,
  onRemoveLobbyPlayer,
  onToggleLobbyPlayerCheck,
  onResetAllChecks,
  onUpdateOrderColumns,
}) => {
  const [quickPlayerName, setQuickPlayerName] = useState('');
  const [editingColumns, setEditingColumns] = useState(false);
  const [draftColumns, setDraftColumns] = useState<CafeOrderColumn[]>(orderColumns);

  const handleOpenScenarios = () => {
    triggerHaptic('confirm', hapticEnabled);
    onOpenScenarios();
    if (onOpenScenarios !== onStartSelectScenario) {
      // Keep prop parity
    }
  };

  const openColumnEditor = () => {
    triggerHaptic('tap', hapticEnabled);
    setDraftColumns(orderColumns.map((c) => ({ ...c })));
    setEditingColumns((prev) => !prev);
  };

  const saveColumnEdits = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('confirm', hapticEnabled);
    const sanitized = draftColumns.map((col, idx) => ({
      ...col,
      label: col.label.trim() || `گزینه ${toPersianDigits(idx + 1)}`,
      price: Math.max(0, Number.isFinite(col.price) ? col.price : 0),
    }));
    onUpdateOrderColumns(sanitized);
    setEditingColumns(false);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickPlayerName.trim();
    if (!clean) return;
    triggerHaptic('confirm', hapticEnabled);
    onAddQuickLobbyPlayer(clean);
    setQuickPlayerName('');
  };

  const columnCounts = useMemo(() => {
    return [0, 1, 2, 3].map((colIdx) =>
      lobbyPlayers.reduce((sum, p) => sum + (p.checks[colIdx] ? 1 : 0), 0)
    );
  }, [lobbyPlayers]);

  const hasAnyCheck = useMemo(
    () => lobbyPlayers.some((p) => p.checks.some(Boolean)),
    [lobbyPlayers]
  );

  const hasPrices = useMemo(
    () => orderColumns.some((c) => c.price > 0),
    [orderColumns]
  );

  const totalCafeAmount = useMemo(() => {
    return lobbyPlayers.reduce(
      (total, p) =>
        total +
        p.checks.reduce(
          (rowSum, checked, idx) => rowSum + (checked ? orderColumns[idx]?.price ?? 0 : 0),
          0
        ),
      0
    );
  }, [lobbyPlayers, orderColumns]);

  return (
    <div className="relative z-10 min-h-dvh w-full overflow-x-hidden flex flex-col bg-transparent text-slate-900 dark:text-slate-100 pb-safe transition-colors">
      <OfflineBanner />

      {/* Top Bar: Brand on right, Guide + Settings (far-left corner) on left */}
      <header className="sticky top-0 z-30 pt-safe bg-white/75 dark:bg-[#090B10]/75 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-6xl mx-auto h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-h-[44px] shrink-0">
            <BrandLogo size="sm" className="p-0" />
            <span
              className="text-[19px] font-extrabold tracking-wide text-[#C4161C] dark:text-red-500 whitespace-nowrap"
              dir="ltr"
            >
              Dialogue
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onOpenGuide();
              }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[44px] min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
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
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 min-h-[44px] min-w-[44px] text-slate-800 dark:text-slate-100 transition-colors shrink-0 cursor-pointer"
              aria-label="تنظیمات"
              title="تنظیمات"
            >
              <SlidersHorizontal className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-3.5 sm:px-6 py-4 flex-1 flex flex-col gap-4">
        {/* Active Session Resume Banner */}
        {activeSession && (
          <section className="rounded-2xl border border-amber-500/45 bg-amber-500/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-amber-900 dark:text-amber-200 leading-snug">
                بازی فعال: {activeSession.scenarioName} ({activeSession.tierLabel})
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-100/85 mt-0.5 tabular-nums">
                {activeSession.distributionCompleted === false
                  ? `${toPersianDigits(activeSession.playerCount)} بازیکن · توزیع نقش ناتمام (${toPersianDigits(
                      activeSession.revealedCount ?? 0
                    )} از ${toPersianDigits(activeSession.playerCount)})`
                  : `${toPersianDigits(activeSession.playerCount)} بازیکن · نقش‌ها توزیع شده و جدول گرداننده ذخیره است`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('confirm', hapticEnabled);
                  onResumeActiveTools();
                }}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
              >
                ادامه مدیریت بازی
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  onDiscardActiveSession();
                }}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-[#161B28] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                بستن دور
              </button>
            </div>
          </section>
        )}

        {/* Current Scenario Players & 4-Checkbox Cafe Order Table */}
        <section className="rounded-2xl border border-slate-200/90 dark:border-white/12 bg-white/92 dark:bg-[#121620]/92 backdrop-blur-md p-3.5 sm:p-5 shadow-sm dark:shadow-none space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                {activeSession
                  ? `بازیکنان ${activeSession.scenarioName}`
                  : 'بازیکنان سناریوی جاری و سفارش کافه'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {toPersianDigits(lobbyPlayers.length)} بازیکن آماده
                {hasPrices && totalCafeAmount > 0
                  ? ` · جمع سفارش: ${toPersianDigits(totalCafeAmount.toLocaleString())} تومان`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openColumnEditor}
                className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  editingColumns
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                    : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0B0E15] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200'
                }`}
                title="ویرایش عنوان و مبلغ ۴ ستون سفارش"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>ویرایش ستون‌ها</span>
              </button>

              {hasAnyCheck && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    onResetAllChecks();
                  }}
                  className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#0B0E15] hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  title="پاک کردن تیک‌های سفارش"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">صفر کردن تیک‌ها</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  onOpenCafeMembers();
                }}
                className="min-h-[38px] px-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>اعضای کافه</span>
              </button>
            </div>
          </div>

          {/* Inline Editable 4 Column Titles & Unit Prices */}
          {editingColumns && (
            <form
              onSubmit={saveColumnEdits}
              className="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                تنظیم عنوان و قیمت هر گزینه (تومان)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {draftColumns.map((col, idx) => (
                  <div key={col.id} className="space-y-1.5">
                    <input
                      type="text"
                      value={col.label}
                      maxLength={14}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftColumns((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, label: val } : c))
                        );
                      }}
                      placeholder={`عنوان ${toPersianDigits(idx + 1)}`}
                      className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      dir="ltr"
                      value={col.price === 0 ? '' : col.price}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setDraftColumns((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, price: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) } : c
                          )
                        );
                      }}
                      placeholder="قیمت (تومان)"
                      className="w-full min-h-[36px] rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-[#090B10] px-2.5 text-[11px] text-left tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingColumns(false)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-white/12 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="min-h-[36px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  ذخیره عناوین
                </button>
              </div>
            </form>
          )}

          {/* Quick Add Player Row */}
          <form onSubmit={handleQuickAddSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={quickPlayerName}
              onChange={(e) => setQuickPlayerName(e.target.value)}
              placeholder="افزودن سریع بازیکن به لیست جاری..."
              className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={!quickPlayerName.trim()}
              className="min-h-[42px] px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن</span>
            </button>
          </form>

          {/* Player List & 4 Order Checkboxes */}
          {lobbyPlayers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/12 py-6 px-3 text-center space-y-2">
              <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">
                هنوز بازیکنی در لیست سناریوی جاری نیست
              </p>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                می‌توانید از بخش «کافه» اعضای ثابت را انتخاب کنید یا در کادر بالا نام بازیکن را وارد نمایید.
              </p>
            </div>
          ) : (
            <div>
              {/* Column Headers */}
              <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,40px)] sm:grid-cols-[minmax(0,1fr)_repeat(4,68px)] items-center gap-1 sm:gap-2 pb-2 border-b border-slate-200 dark:border-white/10">
                <span className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 pr-1">
                  نام بازیکن
                </span>
                {orderColumns.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={openColumnEditor}
                    title={`ویرایش «${col.label}»`}
                    className="text-[11px] sm:text-xs font-extrabold text-slate-800 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 text-center truncate px-0.5 cursor-pointer"
                  >
                    {col.label}
                  </button>
                ))}
              </div>

              {/* Player Rows */}
              <div className="divide-y divide-slate-200/80 dark:divide-white/6 max-h-[300px] overflow-y-auto">
                {lobbyPlayers.map((player, idx) => {
                  const playerBill = player.checks.reduce(
                    (sum, checked, cIdx) => sum + (checked ? orderColumns[cIdx]?.price ?? 0 : 0),
                    0
                  );

                  return (
                    <div
                      key={player.id}
                      className="grid grid-cols-[minmax(0,1fr)_repeat(4,40px)] sm:grid-cols-[minmax(0,1fr)_repeat(4,68px)] items-center gap-1 sm:gap-2 py-2"
                    >
                      <div className="min-w-0 flex items-center gap-1.5 pr-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap', hapticEnabled);
                            onRemoveLobbyPlayer(player.id);
                          }}
                          className="w-6 h-6 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 flex items-center justify-center shrink-0 cursor-pointer"
                          aria-label={`حذف ${player.name}`}
                          title="حذف از لیست"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                            {toPersianDigits(idx + 1)}. {player.name}
                          </div>
                          {hasPrices && playerBill > 0 && (
                            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                              {toPersianDigits(playerBill.toLocaleString())} ت
                            </div>
                          )}
                        </div>
                      </div>

                      {([0, 1, 2, 3] as const).map((colIdx) => {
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
                              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                                checked
                                  ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-xs'
                                  : 'border-slate-300 dark:border-white/14 bg-slate-50 dark:bg-[#090B10] hover:border-amber-500/50 text-transparent'
                              }`}
                            >
                              {checked && <Check className="w-4 h-4" strokeWidth={3} />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Totals Summary Row */}
              <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,40px)] sm:grid-cols-[minmax(0,1fr)_repeat(4,68px)] items-center gap-1 sm:gap-2 pt-2.5 mt-1 border-t border-slate-200 dark:border-white/10">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300 pr-1">
                  مجموع سفارش
                  {hasPrices && totalCafeAmount > 0 && (
                    <span className="block text-[11px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {toPersianDigits(totalCafeAmount.toLocaleString())} تومان
                    </span>
                  )}
                </div>
                {columnCounts.map((count, idx) => (
                  <div
                    key={orderColumns[idx]?.id ?? idx}
                    className="text-center text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-300 tabular-nums"
                  >
                    {toPersianDigits(count)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Left-to-Right Action Row: Start, Timer, Cafe, Dialogue */}
        <div className="mt-auto pt-4 pb-6 sm:pb-10 flex flex-col items-center">
          <div
            dir="ltr"
            className="w-full max-w-[380px] sm:max-w-[480px] grid grid-cols-4 place-items-center gap-2.5 sm:gap-6"
          >
            <button
              type="button"
              onClick={handleOpenScenarios}
              aria-label="شروع"
              title="شروع"
              className="group flex flex-col items-center gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-amber-500 hover:bg-amber-400 group-active:scale-[0.95] text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/30 ring-4 ring-amber-500/25 transition-all">
                <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current transition-transform group-hover:scale-105" />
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
              className="group flex flex-col items-center gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-blue-600 hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400 group-active:scale-[0.95] text-white flex items-center justify-center shadow-xl shadow-blue-500/25 ring-4 ring-blue-500/20 transition-all">
                <Timer className="w-7 h-7 sm:w-8 sm:h-8 transition-transform group-hover:scale-105" />
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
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
              className="group flex flex-col items-center gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 group-active:scale-[0.95] text-white flex items-center justify-center shadow-xl shadow-emerald-500/25 ring-4 ring-emerald-500/20 transition-all">
                <Coffee className="w-7 h-7 sm:w-8 sm:h-8 transition-transform group-hover:scale-105" />
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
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
              className="group flex flex-col items-center gap-2 cursor-pointer select-none focus-visible:outline-none"
            >
              <span className="w-[68px] h-[68px] sm:w-20 sm:h-20 rounded-full bg-white border-2 border-[#C4161C]/65 group-active:scale-[0.95] flex items-center justify-center shadow-xl shadow-[#C4161C]/25 ring-4 ring-[#C4161C]/20 overflow-hidden transition-all p-1.5 sm:p-2">
                <BrandLogo
                  size="md"
                  className="w-full h-full rounded-full border-0 shadow-none p-0 bg-transparent transition-transform group-hover:scale-105"
                />
              </span>
              <span className="text-xs sm:text-sm font-bold text-[#C4161C] dark:text-red-400 whitespace-nowrap drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)] dark:drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
                دیالوگ
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
