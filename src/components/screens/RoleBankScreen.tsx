import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  FolderPlus,
  Layers,
  Lightbulb,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  RoleBankItem,
  RoleDefinition,
  RoleTeam,
  Scenario,
  ScenarioTierKey,
} from '../../types/game';
import { triggerHaptic } from '../../utils/haptics';
import {
  generateLocalId,
  getReadableRoleColor,
  getRoleTeamLabel,
  hexToRgba,
  toPersianDigits,
} from '../../utils/persian';
import {
  AggregatedRoleEntry,
  aggregateRoleBankEntries,
  sanitizeAlternateNames,
  variantMatchesScenario,
} from '../../utils/roleBank';
import { RoleEditModal } from '../modals/RoleEditModal';
import { RoleIcon } from '../RoleIcon';

interface RoleBankScreenProps {
  scenarios: Scenario[];
  customBankRoles: RoleBankItem[];
  isDark?: boolean;
  hapticEnabled?: boolean;
  onBack: () => void;
  onSaveRole: (
    originalMeta: {
      primaryName: string;
      knownNames: string[];
      originalDescription: string;
    } | null,
    updated: RoleDefinition,
    syncAcrossScenarios: boolean,
    bankItemId?: string
  ) => void;
  onDeleteBankRole: (bankItemId: string) => void;
  onAddRoleToScenario: (
    role: RoleDefinition,
    scenarioId: string,
    tierKey: ScenarioTierKey
  ) => void;
}

const TEAM_FILTERS: Array<{ key: 'all' | RoleTeam; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'citizen', label: 'شهروند' },
  { key: 'mafia', label: 'مافیا' },
  { key: 'independent', label: 'مستقل' },
];

const TIER_OPTIONS: Array<{ key: ScenarioTierKey; label: string }> = [
  { key: 'basic', label: 'پایه' },
  { key: 'advanced', label: 'پیشرفته' },
  { key: 'expert', label: 'فوق پیشرفته' },
];

export const RoleBankScreen: React.FC<RoleBankScreenProps> = ({
  scenarios,
  customBankRoles,
  isDark = true,
  hapticEnabled = true,
  onBack,
  onSaveRole,
  onDeleteBankRole,
  onAddRoleToScenario,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [teamFilter, setTeamFilter] = useState<'all' | RoleTeam>('all');
  const [scenarioFilter, setScenarioFilter] = useState<string>('all');
  const [onlyWithTips, setOnlyWithTips] = useState(false);

  const [editingTarget, setEditingTarget] = useState<{
    originalMeta: {
      primaryName: string;
      knownNames: string[];
      originalDescription: string;
    } | null;
    role: RoleDefinition;
    scenarioCount: number;
    bankItemId?: string;
    isNew: boolean;
    focusSection?: 'tip' | 'scenarios';
  } | null>(null);

  const [addToScenarioEntry, setAddToScenarioEntry] = useState<AggregatedRoleEntry | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(() => scenarios[0]?.id ?? '');
  const [selectedTierKey, setSelectedTierKey] = useState<ScenarioTierKey>('basic');
  const [addRoleCustomName, setAddRoleCustomName] = useState('');
  const [addRoleSpecialAbility, setAddRoleSpecialAbility] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const aggregatedRoles = useMemo<AggregatedRoleEntry[]>(
    () => aggregateRoleBankEntries(scenarios, customBankRoles),
    [scenarios, customBankRoles]
  );

  const filteredRoles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return aggregatedRoles.filter((entry) => {
      if (teamFilter !== 'all' && entry.team !== teamFilter) return false;
      if (onlyWithTips && !entry.role.roleplayTip?.trim()) return false;
      if (scenarioFilter === 'bank-only' && entry.usages.length > 0) return false;
      if (
        scenarioFilter !== 'all' &&
        scenarioFilter !== 'bank-only' &&
        !entry.usages.some((u) => u.scenarioId === scenarioFilter) &&
        !entry.scenarioDisplayItems.some((d) => d.scenarioId === scenarioFilter)
      ) {
        return false;
      }
      if (!q) return true;
      if (
        entry.role.name.toLowerCase().includes(q) ||
        entry.role.description.toLowerCase().includes(q) ||
        (entry.counterpartRole?.toLowerCase().includes(q) ?? false) ||
        (entry.role.roleplayTip?.toLowerCase().includes(q) ?? false) ||
        entry.alternateNames.some((n) => n.toLowerCase().includes(q))
      ) {
        return true;
      }
      return entry.scenarioDisplayItems.some(
        (d) =>
          d.scenarioName.toLowerCase().includes(q) ||
          (d.aliasName?.toLowerCase().includes(q) ?? false) ||
          (d.specialAbility?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [aggregatedRoles, searchQuery, teamFilter, scenarioFilter, onlyWithTips]);

  const tipsCount = useMemo(
    () => aggregatedRoles.filter((e) => Boolean(e.role.roleplayTip?.trim())).length,
    [aggregatedRoles]
  );

  const showBanner = (message: string) => {
    setFeedbackBanner(message);
    window.setTimeout(() => {
      setFeedbackBanner((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const handleOpenNewRole = () => {
    triggerHaptic('confirm', hapticEnabled);
    setEditingTarget({
      originalMeta: null,
      role: {
        id: generateLocalId('bank-role'),
        name: '',
        count: 1,
        description: '',
        roleplayTip: '',
        color: '#3B82F6',
        icon: 'sparkles',
        team: 'citizen',
        inquiryOverride: 'auto',
      },
      scenarioCount: 0,
      isNew: true,
    });
  };

  const handleOpenEditEntry = (
    entry: AggregatedRoleEntry,
    focusSection?: 'tip' | 'scenarios'
  ) => {
    triggerHaptic('tap', hapticEnabled);
    setEditingTarget({
      originalMeta: {
        primaryName: entry.role.name.trim(),
        knownNames: [entry.role.name.trim(), ...entry.alternateNames],
        originalDescription: entry.role.description,
      },
      role: {
        ...entry.role,
        alternateNames: [...entry.alternateNames],
        scenarioVariants: [...entry.scenarioVariants],
      },
      scenarioCount: entry.usages.length,
      bankItemId: entry.bankItemId,
      isNew: false,
      focusSection,
    });
  };

  const syncAddModalFieldsForScenario = (
    entry: AggregatedRoleEntry,
    scenarioId: string
  ) => {
    const sc = scenarios.find((s) => s.id === scenarioId);
    const matchedVar = entry.scenarioVariants.find((v) =>
      variantMatchesScenario(v, scenarioId, sc?.name)
    );
    setAddRoleCustomName(matchedVar?.aliasName?.trim() || entry.role.name);
    setAddRoleSpecialAbility(matchedVar?.specialAbility?.trim() || '');
  };

  const handleOpenAddToScenario = (entry: AggregatedRoleEntry) => {
    triggerHaptic('tap', hapticEnabled);
    const defaultScenarioId = scenarios[0]?.id ?? '';
    setSelectedScenarioId(defaultScenarioId);
    setSelectedTierKey('basic');
    syncAddModalFieldsForScenario(entry, defaultScenarioId);
    setAddToScenarioEntry(entry);
  };

  const handleConfirmAddToScenario = () => {
    if (!addToScenarioEntry || !selectedScenarioId) return;
    const targetScenario = scenarios.find((s) => s.id === selectedScenarioId);
    const tierObj = TIER_OPTIONS.find((t) => t.key === selectedTierKey);
    const chosenName = addRoleCustomName.trim() || addToScenarioEntry.role.name;
    const chosenSpecial = addRoleSpecialAbility.trim() || undefined;
    const allNames = sanitizeAlternateNames(
      [addToScenarioEntry.role.name, ...addToScenarioEntry.alternateNames],
      chosenName
    );
    const roleToAdd: RoleDefinition = {
      ...addToScenarioEntry.role,
      name: chosenName,
      counterpartRole: addToScenarioEntry.counterpartRole,
      alternateNames: allNames.length > 0 ? allNames : undefined,
      specialAbility: chosenSpecial,
    };

    triggerHaptic('confirm', hapticEnabled);
    onAddRoleToScenario(roleToAdd, selectedScenarioId, selectedTierKey);
    setAddToScenarioEntry(null);
    showBanner(
      `نقش «${chosenName}» به سطح ${tierObj?.label ?? ''} سناریو «${targetScenario?.name ?? ''}» اضافه شد.`
    );
  };

  return (
    <div className="relative z-10 min-h-dvh flex flex-col bg-transparent text-slate-900 dark:text-slate-100 pb-safe pb-12 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-30 pt-safe bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-3 sm:px-6">
        <div className="w-full max-w-6xl mx-auto h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                onBack();
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="بازگشت به سناریو"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                بانک نقش
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenNewRole}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4161C] hover:bg-[#AD1217] dark:bg-amber-500 dark:hover:bg-amber-400 active:scale-[0.98] text-white dark:text-slate-950 font-extrabold text-xs sm:text-sm px-3.5 sm:px-4 py-2 min-h-[44px] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-[18px] h-[18px]" strokeWidth={2.5} />
            <span>نقش جدید</span>
          </button>
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 pt-3.5 space-y-3 flex-1">
        {feedbackBanner && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* Filter & Search Bar */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-3 sm:p-4 space-y-2.5 shadow-sm dark:shadow-none">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نقش، نام دیگر، نقش مقابل یا توانایی..."
              className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] pr-10 pl-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={scenarioFilter}
              onChange={(e) => setScenarioFilter(e.target.value)}
              aria-label="فیلتر بر اساس سناریو"
              className="min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500 cursor-pointer"
            >
              <option value="all">همه سناریوها ({toPersianDigits(aggregatedRoles.length)})</option>
              <option value="bank-only">نقش‌های اختصاصی بانک</option>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', hapticEnabled);
                setOnlyWithTips((prev) => !prev);
              }}
              aria-pressed={onlyWithTips}
              className={`min-h-10 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                onlyWithTips
                  ? 'border-amber-500 bg-amber-500/18 text-amber-800 dark:text-amber-200'
                  : 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>دارای نکته ({toPersianDigits(tipsCount)})</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {TEAM_FILTERS.map((opt) => {
              const active = teamFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap', hapticEnabled);
                    setTeamFilter(opt.key);
                  }}
                  className={`min-h-10 px-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-amber-500 text-slate-950 font-extrabold'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Role Cards Grid */}
        {filteredRoles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] p-10 text-center">
            <Sparkles className="w-8 h-8 text-amber-500 mx-auto mb-3 opacity-80" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1.5">
              نقشی با این فیلتر پیدا نشد
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              عبارت جستجو یا فیلتر جبهه/سناریو را تغییر دهید یا یک نقش جدید بسازید.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredRoles.map((entry) => {
              const {
                role,
                team,
                usages,
                bankItemId,
                counterpartRole,
                alternateNames,
                scenarioDisplayItems,
              } = entry;
              const readableColor = getReadableRoleColor(role.color, isDark);
              const teamBadgeClass =
                team === 'mafia'
                  ? 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-200'
                  : team === 'independent'
                    ? 'border-purple-500/35 bg-purple-500/12 text-purple-700 dark:text-purple-200'
                    : 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-200';
              const variantItemsToDisplay = scenarioDisplayItems.filter((d) => d.hasVariation);

              return (
                <article
                  key={entry.key}
                  className="rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-4 shadow-sm dark:shadow-none flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border"
                          style={{
                            backgroundColor: hexToRgba(role.color, 0.16),
                            borderColor: hexToRgba(role.color, 0.42),
                          }}
                        >
                          <RoleIcon
                            name={role.icon}
                            className="w-6 h-6"
                            style={{ color: role.color }}
                          />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2
                              className="text-base font-extrabold leading-snug"
                              style={{ color: readableColor }}
                            >
                              {role.name}
                            </h2>
                            <span
                              className={`rounded-lg border px-2 py-0.5 text-[0.6875rem] font-bold ${teamBadgeClass}`}
                            >
                              {getRoleTeamLabel(team)}
                            </span>
                          </div>

                          {alternateNames.length > 0 && (
                            <div className="flex items-center flex-wrap gap-1">
                              <span className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-sky-700 dark:text-sky-300">
                                <Tag className="w-3 h-3 shrink-0" />
                                <span>نام‌های دیگر:</span>
                              </span>
                              {alternateNames.map((alt) => (
                                <span
                                  key={alt}
                                  className="rounded-md border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[0.6875rem] font-bold text-sky-800 dark:text-sky-200"
                                >
                                  {alt}
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400 tabular-nums">
                            {usages.length > 0
                              ? `در ${toPersianDigits(usages.length)} سناریو: ${usages
                                  .slice(0, 2)
                                  .map((u) => u.scenarioName)
                                  .join('، ')}${usages.length > 2 ? ` +${toPersianDigits(usages.length - 2)}` : ''}`
                              : 'نقش سفارشی بانک'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {counterpartRole && (
                      <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.06] dark:bg-rose-500/[0.08] px-3 py-1.5 flex items-center gap-2 text-xs">
                        <ArrowLeftRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span className="text-slate-800 dark:text-slate-200 leading-snug">
                          <strong className="font-extrabold text-rose-700 dark:text-rose-300">
                            نقش مقابل:{' '}
                          </strong>
                          {counterpartRole}
                        </span>
                      </div>
                    )}

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {role.description || 'بدون توضیح ثبت‌شده.'}
                    </p>

                    {variantItemsToDisplay.length > 0 && (
                      <div className="rounded-xl border border-purple-500/25 bg-purple-500/[0.05] dark:bg-purple-500/[0.08] p-2.5 space-y-2">
                        <div className="flex items-center gap-1.5 text-[0.6875rem] font-extrabold text-purple-800 dark:text-purple-200">
                          <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                          <span>تفاوت‌ها در سناریوهای مختلف</span>
                        </div>
                        <div className="space-y-1.5">
                          {variantItemsToDisplay.map((item, idx) => (
                            <div
                              key={`${item.scenarioId ?? item.scenarioName}-${idx}`}
                              className="rounded-lg border border-purple-500/20 bg-white/85 dark:bg-[#0D111A]/90 px-2.5 py-2 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                <span className="text-[0.6875rem] font-extrabold text-slate-900 dark:text-slate-100">
                                  {item.scenarioName}
                                </span>
                                {item.aliasName && (
                                  <span className="rounded-md border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 text-[0.625rem] font-extrabold text-sky-800 dark:text-sky-200">
                                    با نام: {item.aliasName}
                                  </span>
                                )}
                              </div>

                              {item.specialAbility && (
                                <div className="text-[0.6875rem] text-purple-900 dark:text-purple-100 leading-relaxed flex items-start gap-1">
                                  <Sparkles className="w-3 h-3 text-purple-600 dark:text-purple-300 shrink-0 mt-0.5" />
                                  <span>{item.specialAbility}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {role.roleplayTip?.trim() && (
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2 flex items-start gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-slate-800 dark:text-amber-100/95 leading-relaxed">
                          <span className="font-extrabold text-amber-700 dark:text-amber-300">
                            نکته بازی:{' '}
                          </span>
                          {role.roleplayTip}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-white/6">
                    <button
                      type="button"
                      onClick={() => handleOpenEditEntry(entry, 'tip')}
                      className="flex-1 min-w-0 min-h-9 px-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/18 text-amber-800 dark:text-amber-200 text-[0.6875rem] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">افزودن نکته</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditEntry(entry, 'scenarios')}
                      className="flex-1 min-w-0 min-h-9 px-1.5 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#171D2B] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 text-[0.6875rem] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                      <span className="truncate">ویرایش سناریو</span>
                    </button>

                    {scenarios.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenAddToScenario(entry)}
                        className="flex-1 min-w-0 min-h-9 px-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-[0.6875rem] sm:text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">افزودن به سناریو</span>
                      </button>
                    )}

                    {usages.length === 0 && bankItemId && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('warning', hapticEnabled);
                          onDeleteBankRole(bankItemId);
                          showBanner(`نقش «${role.name}» از بانک شخصی حذف شد.`);
                        }}
                        aria-label={`حذف نقش ${role.name}`}
                        className="min-h-9 min-w-9 rounded-xl border border-rose-500/25 bg-rose-500/8 hover:bg-rose-500/18 text-rose-600 dark:text-rose-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {editingTarget && (
        <RoleEditModal
          role={editingTarget.role}
          isNew={editingTarget.isNew}
          allowCountEdit={false}
          allowScenarioVariants={true}
          scenarios={scenarios}
          showSyncAcrossScenarios={!editingTarget.isNew && editingTarget.scenarioCount > 0}
          syncScenarioCount={editingTarget.scenarioCount}
          initialFocusSection={editingTarget.focusSection}
          onSave={(updated, syncAcrossScenarios = true) => {
            onSaveRole(
              editingTarget.originalMeta,
              updated,
              syncAcrossScenarios,
              editingTarget.bankItemId
            );
            setEditingTarget(null);
            showBanner(
              editingTarget.isNew
                ? `نقش «${updated.name}» به بانک نقش اضافه شد.`
                : syncAcrossScenarios && editingTarget.scenarioCount > 0
                  ? `نقش «${updated.name}» در بانک و ${toPersianDigits(editingTarget.scenarioCount)} سناریو به‌روزرسانی شد.`
                  : `تغییرات نقش «${updated.name}» در بانک ذخیره شد.`
            );
          }}
          onClose={() => setEditingTarget(null)}
        />
      )}

      {addToScenarioEntry && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm sm:p-4">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#121620] p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                  style={{
                    backgroundColor: hexToRgba(addToScenarioEntry.role.color, 0.16),
                    borderColor: hexToRgba(addToScenarioEntry.role.color, 0.42),
                  }}
                >
                  <RoleIcon
                    name={addToScenarioEntry.role.icon}
                    className="w-5 h-5"
                    style={{ color: addToScenarioEntry.role.color }}
                  />
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                  افزودن «{addToScenarioEntry.role.name}» به سناریو
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddToScenarioEntry(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="بستن"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label
                htmlFor="bank-target-scenario"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                انتخاب سناریو
              </label>
              <select
                id="bank-target-scenario"
                value={selectedScenarioId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedScenarioId(nextId);
                  syncAddModalFieldsForScenario(addToScenarioEntry, nextId);
                }}
                className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                انتخاب سطح سناریو
              </span>
              <div className="grid grid-cols-3 gap-2">
                {TIER_OPTIONS.map((t) => {
                  const active = selectedTierKey === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSelectedTierKey(t.key)}
                      className={`min-h-[44px] rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-500 bg-amber-500 text-slate-950'
                          : 'border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-[#090B10] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="bank-target-role-name"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                نام نقش در این سناریو
              </label>
              {addToScenarioEntry.alternateNames.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {[addToScenarioEntry.role.name, ...addToScenarioEntry.alternateNames].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setAddRoleCustomName(n)}
                      className={`px-2 py-1 rounded-lg border text-[0.6875rem] font-bold cursor-pointer transition-colors ${
                        addRoleCustomName.trim() === n
                          ? 'border-sky-500 bg-sky-500/18 text-sky-800 dark:text-sky-200'
                          : 'border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
              <input
                id="bank-target-role-name"
                type="text"
                value={addRoleCustomName}
                onChange={(e) => setAddRoleCustomName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-white/12 bg-slate-50 dark:bg-[#090B10] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="bank-target-special-ability"
                className="block text-xs font-bold text-purple-700 dark:text-purple-300 mb-1.5"
              >
                توانایی اضافه و ویژه در این سناریو (اختیاری)
              </label>
              <textarea
                id="bank-target-special-ability"
                rows={2}
                value={addRoleSpecialAbility}
                onChange={(e) => setAddRoleSpecialAbility(e.target.value)}
                placeholder="در صورت نیاز توانایی اضافه این سناریو را بنویسید..."
                className="w-full rounded-xl border border-purple-500/30 bg-purple-500/5 dark:bg-purple-500/8 p-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-purple-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleConfirmAddToScenario}
                className="flex-1 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                افزودن به سناریو
              </button>
              <button
                type="button"
                onClick={() => setAddToScenarioEntry(null)}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-white/12 bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 text-sm font-semibold cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
