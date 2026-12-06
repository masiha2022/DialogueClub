import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Minus,
  Pencil,
  Plus,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import {
  AppPreferences,
  RevealMode,
  RoleBankItem,
  RoleDefinition,
  Scenario,
  ScenarioTierKey,
} from '../../types/game';
import { resolveRoleCardMeta } from '../../utils/roleBank';
import { triggerHaptic } from '../../utils/haptics';
import {
  generateLocalId,
  getReadableRoleColor,
  getTotalRoleCount,
  hexToRgba,
  inferRoleTeam,
  toPersianDigits,
} from '../../utils/persian';
import {
  getScenarioStageBackground,
  resolveScenarioVisualTheme,
} from '../../utils/scenarioTheme';
import { RoleEditModal } from '../modals/RoleEditModal';
import { RoleIcon } from '../RoleIcon';

interface GameSetupScreenProps {
  scenario: Scenario;
  customBankRoles?: RoleBankItem[];
  preferences: AppPreferences;
  readySeatNames?: Array<string | null>;
  onOpenCustomization: () => void;
  onBack: () => void;
  onOpenRules: (scenario: Scenario, tierKey: ScenarioTierKey) => void;
  onStartDistribution: (
    scenario: Scenario,
    tierKey: ScenarioTierKey,
    tierLabel: string,
    playerCount: number,
    rolesToDeal: RoleDefinition[],
    playerNames: string[],
    revealMode: RevealMode
  ) => void;
}

const TIER_KEYS: ScenarioTierKey[] = ['basic', 'advanced', 'expert'];

export const GameSetupScreen: React.FC<GameSetupScreenProps> = ({
  scenario,
  customBankRoles = [],
  preferences,
  readySeatNames,
  onOpenCustomization,
  onBack,
  onOpenRules,
  onStartDistribution,
}) => {
  const readyPlayersCount = useMemo(
    () => (readySeatNames ?? []).filter((name) => Boolean(name && name.trim())).length,
    [readySeatNames]
  );

  const [initialTierKey] = useState<ScenarioTierKey>(() => {
    if (readyPlayersCount >= 2) {
      const matched = TIER_KEYS.find((k) => {
        const tier = scenario.tiers[k];
        const tierRolesCount = getTotalRoleCount(tier.roles);
        return (
          tier.recommendedPlayers === readyPlayersCount ||
          tierRolesCount === readyPlayersCount
        );
      });
      if (matched) return matched;
    }
    return 'basic';
  });

  const [selectedTierKey, setSelectedTierKey] = useState<ScenarioTierKey>(initialTierKey);
  const [workingRoles, setWorkingRoles] = useState<RoleDefinition[]>(() =>
    scenario.tiers[initialTierKey].roles.map((r) => ({ ...r }))
  );
  const [playerCount, setPlayerCount] = useState<number>(() => {
    const tier = scenario.tiers[initialTierKey];
    return Math.max(2, getTotalRoleCount(tier.roles) || tier.recommendedPlayers);
  });
  const [customizingRole, setCustomizingRole] = useState<RoleDefinition | null>(null);

  const applyTier = (tierKey: ScenarioTierKey) => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    const tier = scenario.tiers[tierKey];
    const clonedRoles = tier.roles.map((r) => ({ ...r }));
    const nextCount = Math.max(2, getTotalRoleCount(clonedRoles) || tier.recommendedPlayers);
    setSelectedTierKey(tierKey);
    setWorkingRoles(clonedRoles);
    setPlayerCount(nextCount);
  };

  const handleSyncWithReadyPlayers = () => {
    if (readyPlayersCount < 2) return;
    const clampedCount = Math.max(2, Math.min(40, readyPlayersCount));
    const exactTier = TIER_KEYS.find((k) => {
      const tier = scenario.tiers[k];
      return (
        tier.recommendedPlayers === clampedCount ||
        getTotalRoleCount(tier.roles) === clampedCount
      );
    });
    if (exactTier) {
      applyTier(exactTier);
      return;
    }
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setPlayerCount(clampedCount);
  };

  const activeTier = scenario.tiers[selectedTierKey];
  const totalAssignedRoles = getTotalRoleCount(workingRoles);
  const diff = playerCount - totalAssignedRoles;
  const isValidSetup = playerCount >= 2 && diff === 0 && totalAssignedRoles > 0;

  const suggestedTierKey = TIER_KEYS.find(
    (k) => k !== selectedTierKey && scenario.tiers[k].recommendedPlayers === playerCount
  );

  const updateRoleCount = (roleId: string, delta: number) => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    setWorkingRoles((prev) =>
      prev.map((role) =>
        role.id === roleId ? { ...role, count: Math.max(0, role.count + delta) } : role
      )
    );
  };

  const handleSaveCustomRole = (updated: RoleDefinition) => {
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setWorkingRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setCustomizingRole(null);
  };

  const handleAutoBalance = () => {
    if (workingRoles.length === 0) return;
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);

    const nextRoles = workingRoles.map((r) => ({ ...r }));
    const hasMafiaTeam = nextRoles.some((r) => inferRoleTeam(r) === 'mafia');
    // Mafia team = simple mafia + role-based mafia + thief (fallback to all negative roles for Werewolf-like scenarios)
    const isMafiaOrEnemy = (r: RoleDefinition) =>
      hasMafiaTeam ? inferRoleTeam(r) === 'mafia' : inferRoleTeam(r) !== 'citizen';

    const enemyIndices = nextRoles
      .map((r, idx) => (isMafiaOrEnemy(r) ? idx : -1))
      .filter((idx) => idx >= 0);
    const citizenIndices = nextRoles
      .map((r, idx) => (inferRoleTeam(r) === 'citizen' ? idx : -1))
      .filter((idx) => idx >= 0);

    const currentEnemy = enemyIndices.reduce((sum, idx) => sum + nextRoles[idx].count, 0);
    // Floor of playerCount / 3 (standard 1/3 Mafia ratio: 10->3, 12->4, 15->5)
    const targetEnemy =
      enemyIndices.length === 0 && !hasMafiaTeam
        ? 0
        : citizenIndices.length === 0 && nextRoles.every((r) => inferRoleTeam(r) !== 'citizen')
        ? playerCount
        : Math.floor(playerCount / 3);

    const enemyDelta = targetEnemy - currentEnemy;
    if (enemyDelta > 0) {
      const simpleMafiaIdx = enemyIndices.find(
        (idx) =>
          nextRoles[idx].name.includes('مافیای ساده') ||
          nextRoles[idx].name.includes('مافیا ساده') ||
          nextRoles[idx].name.trim() === 'مافیا' ||
          nextRoles[idx].name.trim() === 'گرگینه'
      );

      if (simpleMafiaIdx !== undefined) {
        nextRoles[simpleMafiaIdx].count += enemyDelta;
      } else {
        const lastEnemyIdx = enemyIndices[enemyIndices.length - 1] ?? -1;
        const simpleMafiaRole: RoleDefinition = {
          id: generateLocalId('role'),
          name: 'مافیای ساده',
          count: enemyDelta,
          description: 'عضو تیم مافیا؛ در شب همراه سایر اعضای مافیا بیدار می‌شود و هدف شلیک را انتخاب می‌کند.',
          color: '#F43F5E',
          icon: 'skull',
          team: 'mafia',
        };
        if (lastEnemyIdx >= 0) {
          nextRoles.splice(lastEnemyIdx + 1, 0, simpleMafiaRole);
        } else {
          nextRoles.unshift(simpleMafiaRole);
        }
      }
    } else if (enemyDelta < 0) {
      let toRemove = -enemyDelta;
      const orderForRemoval = [...enemyIndices].sort((a, b) => {
        const rank = (idx: number) => {
          const r = nextRoles[idx];
          if (
            r.name.includes('مافیای ساده') ||
            r.name.includes('مافیا ساده') ||
            r.name.trim() === 'مافیا' ||
            r.name.trim() === 'گرگینه'
          ) {
            return 0;
          }
          if (r.count > 1) return 1;
          if (
            r.name.includes('پدرخوانده') ||
            r.name.includes('رئیس') ||
            r.name.includes('آل کاپون')
          ) {
            return 4;
          }
          return 2;
        };
        return rank(a) - rank(b);
      });

      for (const idx of orderForRemoval) {
        if (toRemove <= 0) break;
        const reducible = Math.min(nextRoles[idx].count, toRemove);
        nextRoles[idx].count -= reducible;
        toRemove -= reducible;
      }
    }

    const updatedCitizenIndices = nextRoles
      .map((r, idx) => (inferRoleTeam(r) === 'citizen' ? idx : -1))
      .filter((idx) => idx >= 0);

    const totalAfterEnemy = getTotalRoleCount(nextRoles);
    const citDelta = playerCount - totalAfterEnemy;
    if (citDelta > 0) {
      const baseCitIdx = updatedCitizenIndices.find(
        (idx) =>
          nextRoles[idx].name.includes('شهروند ساده') ||
          nextRoles[idx].name.includes('شهروند') ||
          nextRoles[idx].name.includes('روستایی')
      );
      if (baseCitIdx !== undefined) {
        nextRoles[baseCitIdx].count += citDelta;
      } else {
        nextRoles.push({
          id: generateLocalId('role'),
          name: 'شهروند ساده',
          count: citDelta,
          description: 'بدون قابلیت شبانه؛ با تحلیل رفتار و رأی‌گیری در روز مافیا را شناسایی می‌کند.',
          color: '#94A3B8',
          icon: 'user',
          team: 'citizen',
        });
      }
    } else if (citDelta < 0) {
      let toRemove = -citDelta;
      const orderCitRemoval = [...updatedCitizenIndices].sort((a, b) => {
        const rank = (idx: number) => {
          const r = nextRoles[idx];
          if (
            r.name.includes('شهروند ساده') ||
            r.name.includes('شهروند') ||
            r.name.includes('روستایی')
          ) {
            return 0;
          }
          if (r.count > 1) return 1;
          return 2;
        };
        return rank(a) - rank(b);
      });
      for (const idx of orderCitRemoval) {
        if (toRemove <= 0) break;
        const reducible = Math.min(nextRoles[idx].count, toRemove);
        nextRoles[idx].count -= reducible;
        toRemove -= reducible;
      }
    }

    setWorkingRoles(nextRoles);
  };

  const handlePlayerCountStep = (delta: number) => {
    triggerHaptic('tap', preferences.hapticFeedbackEnabled);
    const nextCount = Math.max(2, Math.min(40, playerCount + delta));
    setPlayerCount(nextCount);
  };

  const handleSubmit = () => {
    if (!isValidSetup) return;
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    const activeRoles = workingRoles.filter((r) => r.count > 0);
    const finalNames = Array.from({ length: playerCount }, (_, idx) => {
      const seatLabel = `صندلی ${toPersianDigits(idx + 1)}`;
      const assignedName = readySeatNames?.[idx]?.trim();
      return assignedName ? `${seatLabel} · ${assignedName}` : seatLabel;
    });
    onStartDistribution(
      scenario,
      selectedTierKey,
      activeTier.label,
      playerCount,
      activeRoles,
      finalNames,
      preferences.revealMode
    );
  };

  const resolvedTheme = resolveScenarioVisualTheme(
    preferences.cardVisualTheme,
    scenario.name
  );
  const isDark = preferences.themeMode !== 'light';
  const stageBackground = getScenarioStageBackground(resolvedTheme, isDark);

  return (
    <div
      className="relative z-10 min-h-dvh flex flex-col pb-8 sm:pb-10 transition-colors"
      style={{ background: stageBackground }}
    >
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 pt-safe min-h-[calc(3.75rem+env(safe-area-inset-top))] py-1.5 bg-white/85 dark:bg-[#090B10]/85 backdrop-blur-md border-b border-slate-200 dark:border-white/12 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-[#161B28] text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="بازگشت"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
            {scenario.name}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCustomization}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/18 bg-slate-100 dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-white/10 px-3 py-2 min-h-[44px] min-w-[44px] justify-center text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            aria-label="شخصی‌سازی صدا، آلارم و نمایش"
            title="شخصی‌سازی صدا، آلارم و نمایش"
          >
            <SlidersHorizontal className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400" />
            <span className="hidden sm:inline">شخصی‌سازی</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenRules(scenario, selectedTierKey)}
            className="inline-flex items-center justify-center rounded-xl border border-blue-500/35 dark:border-blue-400/35 bg-blue-500/12 dark:bg-blue-500/15 hover:bg-blue-500/20 dark:hover:bg-blue-500/25 min-h-[44px] min-w-[44px] text-blue-800 dark:text-blue-100 transition-colors cursor-pointer"
            aria-label="قوانین"
            title="قوانین"
          >
            <BookOpen className="w-[18px] h-[18px] text-blue-600 dark:text-blue-300" />
          </button>
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-4 items-start content-start">
        {/* Column 1: Player Count + Tier Picker */}
        <div className="lg:col-span-6 space-y-2.5">
          <section
            aria-label="تعداد بازیکنان و انتخاب سطح سناریو"
            className="rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#121620] p-3 sm:p-4 space-y-2.5 shadow-xs dark:shadow-none"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 bg-slate-100 dark:bg-[#0B0E15] rounded-2xl p-1.5 border border-slate-200 dark:border-white/6">
                <button
                  type="button"
                  onClick={() => handlePlayerCountStep(-1)}
                  disabled={playerCount <= 2}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-[#1E2536] border border-slate-200 dark:border-transparent disabled:opacity-40 text-slate-900 dark:text-slate-100 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  aria-label="کاهش تعداد بازیکن"
                >
                  <Minus className="w-5 h-5" />
                </button>

                <div className="text-center">
                  <div className="text-[0.6875rem] font-semibold text-slate-500 dark:text-slate-400">
                    تعداد بازیکنان
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums leading-tight">
                    {toPersianDigits(playerCount)} نفر
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePlayerCountStep(1)}
                  disabled={playerCount >= 40}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white dark:bg-[#161B28] hover:bg-slate-200 dark:hover:bg-[#1E2536] border border-slate-200 dark:border-transparent disabled:opacity-40 text-slate-900 dark:text-slate-100 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  aria-label="افزایش تعداد بازیکن"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              {suggestedTierKey && (
                <button
                  type="button"
                  onClick={() => applyTier(suggestedTierKey)}
                  className="w-full min-h-10 rounded-xl border border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    اعمال سطح «{scenario.tiers[suggestedTierKey].label}» ({toPersianDigits(playerCount)} نفر)
                  </span>
                </button>
              )}

              {readyPlayersCount >= 2 && playerCount !== readyPlayersCount && (
                <button
                  type="button"
                  onClick={handleSyncWithReadyPlayers}
                  className="w-full min-h-9 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    هماهنگ با {toPersianDigits(readyPlayersCount)} بازیکن آماده
                  </span>
                </button>
              )}
            </div>

            <div className="pt-2.5 border-t border-slate-200 dark:border-white/8 space-y-2">
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#090B10] border border-slate-200 dark:border-white/8">
                {TIER_KEYS.map((key) => {
                  const tier = scenario.tiers[key];
                  const isActive = selectedTierKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => applyTier(key)}
                      className={`min-h-11 rounded-lg px-2 py-1.5 flex flex-col items-center justify-center transition-all cursor-pointer tabular-nums ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-extrabold shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/5 font-semibold'
                      }`}
                    >
                      <span className="text-xs sm:text-sm">{tier.label}</span>
                      <span
                        className={`text-[0.6875rem] ${
                          isActive ? 'text-slate-900 font-bold' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {toPersianDigits(tier.recommendedPlayers)} نفر
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeTier.summaryNote && (
                <p className="text-xs text-amber-700 dark:text-amber-300/90 tabular-nums px-1 font-medium">
                  {activeTier.summaryNote}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Column 2: Role Distribution Summary */}
        <section
          aria-label="فهرست نقش‌ها"
          className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#121620] p-3 sm:p-4 space-y-2.5 shadow-xs dark:shadow-none"
        >
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isValidSetup}
            className="w-full min-h-13 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 active:scale-[0.98] text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <Shuffle className="w-5 h-5" />
            <span>توزیع نقش‌ها و شروع بازی</span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              ترکیب نقش‌ها
            </span>
            <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
              {toPersianDigits(totalAssignedRoles)} از {toPersianDigits(playerCount)}
            </span>
          </div>

          {diff !== 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-2 flex items-center justify-between gap-2">
              <p className="text-xs text-amber-900 dark:text-amber-200 tabular-nums font-semibold truncate">
                {diff > 0
                  ? `${toPersianDigits(diff)} نفر بدون نقش`
                  : `${toPersianDigits(Math.abs(diff))} نقش اضافه`}
              </p>
              <button
                type="button"
                onClick={handleAutoBalance}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-3 py-1.5 min-h-9 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تنظیم خودکار</span>
              </button>
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-white/6">
            {workingRoles.map((role) => {
              const readableColor = getReadableRoleColor(role.color, isDark);
              const cardMeta = resolveRoleCardMeta(
                role,
                scenario.id,
                scenario.name,
                customBankRoles
              );
              return (
                <div
                  key={role.id}
                  className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setCustomizingRole(role)}
                      className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform mt-0.5"
                      style={{
                        backgroundColor: hexToRgba(role.color, isDark ? 0.14 : 0.16),
                        border: `1px solid ${hexToRgba(readableColor, 0.35)}`,
                      }}
                      title="سفارشی‌سازی نقش"
                    >
                      <RoleIcon name={role.icon} className="w-4 h-4" style={{ color: readableColor }} />
                    </button>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug flex items-center gap-1.5 flex-wrap">
                        <span>{role.name}</span>
                        <button
                          type="button"
                          onClick={() => setCustomizingRole(role)}
                          className="text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-300 cursor-pointer shrink-0 p-0.5"
                          title="ویرایش سریع نقش"
                          aria-label={`ویرایش سریع ${role.name}`}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </div>
                      {(cardMeta.alternateNames.length > 0 ||
                        cardMeta.counterpartRole ||
                        cardMeta.specialAbility) && (
                        <div className="space-y-0.5 text-[0.6875rem] leading-snug">
                          {cardMeta.alternateNames.length > 0 && (
                            <div className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <Tag className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                نام‌های دیگر: {cardMeta.alternateNames.join('، ')}
                              </span>
                            </div>
                          )}
                          {cardMeta.counterpartRole && (
                            <div className="flex items-start gap-1 text-rose-700 dark:text-rose-300 font-semibold">
                              <ArrowLeftRight className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>نقش مقابل: {cardMeta.counterpartRole}</span>
                            </div>
                          )}
                          {cardMeta.specialAbility && (
                            <div className="flex items-start gap-1 text-purple-700 dark:text-purple-300 font-semibold">
                              <Sparkles className="w-3 h-3 shrink-0 mt-0.5" />
                              <span>{cardMeta.specialAbility}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateRoleCount(role.id, -1)}
                      disabled={role.count <= 0}
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0B0E15] hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-35 flex items-center justify-center text-slate-800 dark:text-slate-200 cursor-pointer"
                      aria-label={`کاهش تعداد ${role.name}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {toPersianDigits(role.count)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateRoleCount(role.id, 1)}
                      className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#0B0E15] hover:bg-slate-200 dark:hover:bg-white/10 flex items-center justify-center text-slate-800 dark:text-slate-200 cursor-pointer"
                      aria-label={`افزایش تعداد ${role.name}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>


      {customizingRole && (
        <RoleEditModal
          role={customizingRole}
          isNew={false}
          allowCountEdit={false}
          onSave={handleSaveCustomRole}
          onClose={() => setCustomizingRole(null)}
        />
      )}
    </div>
  );
};
