/**
 * هندلرهای آماده برای اتصال در App.tsx (موج ۱–۴)
 */
import type { AppPreferences, CafeMember, Scenario, RoleDefinition } from '../types/game';
import {
  onScenarioCreated,
  onScenarioDeleted,
  onScenarioDuplicated,
} from './scenarioCardAssets';

export function settleMemberAccount(
  members: CafeMember[],
  memberId: string
): CafeMember[] {
  return members.map((m) =>
    m.id === memberId
      ? { ...m, accountBalance: 0, accountTransactions: [] }
      : m
  );
}

export function saveScenarioNormalized(
  prev: Scenario[],
  saved: Scenario
): Scenario[] {
  const exists = prev.some((s) => s.id === saved.id);
  const toStore = exists ? saved : onScenarioCreated(saved);
  if (exists) return prev.map((s) => (s.id === saved.id ? toStore : s));
  return [toStore, ...prev];
}

export function duplicateScenarioWithCards(
  source: Scenario,
  newId: string,
  nameSuffix = ' (کپی)'
): Scenario {
  const base = onScenarioDuplicated(source, newId);
  return {
    ...base,
    name: `${source.name}${nameSuffix}`,
    isBuiltIn: false,
    updatedAt: Date.now(),
  };
}

export function deleteScenarioData(scenario: Scenario): void {
  onScenarioDeleted(scenario);
}

export function patchPreferencesWaveDefaults(
  p: AppPreferences
): AppPreferences {
  return {
    ...p,
    scenarioCardImagesEnabled: p.scenarioCardImagesEnabled ?? false,
    managerPinEnabled: p.managerPinEnabled ?? false,
    managerPinHash: p.managerPinHash ?? '',
  };
}
