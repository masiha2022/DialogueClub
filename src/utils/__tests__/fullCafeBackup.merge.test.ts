import { describe, expect, it } from 'vitest';
import {
  mergeFullCafeBackupWithReport,
  type FullCafeBackupData,
} from '../fullCafeBackup';

const base = (): FullCafeBackupData =>
  ({
    scenarios: [{ id: 's1', name: 'مافیا کلاسیک' } as any],
    customBankRoles: [],
    cafeMembers: [
      { id: 'm1', name: 'علی', phones: ['09120000001'], accountBalance: 1000 } as any,
    ],
    cafeOrderColumns: [],
    cafeMenu: [{ id: 'menu1', name: 'چای', price: 20000 } as any],
    homeLobbyPlayers: [],
    preferences: {} as any,
  }) as FullCafeBackupData;

describe('mergeFullCafeBackupWithReport', () => {
  it('adds new members and reports', () => {
    const current = base();
    const incoming = base();
    incoming.cafeMembers = [
      { id: 'm2', name: 'سارا', phones: ['09120000002'] } as any,
    ];
    const { data, report } = mergeFullCafeBackupWithReport(current, incoming);
    expect(report.membersAdded).toBe(1);
    expect(data.cafeMembers.length).toBe(2);
  });

  it('detects balance conflict', () => {
    const current = base();
    const incoming = base();
    incoming.cafeMembers = [
      { id: 'm1', name: 'علی', phones: ['09120000001'], accountBalance: 5000 } as any,
    ];
    const { report } = mergeFullCafeBackupWithReport(current, incoming);
    expect(report.membersConflict).toBe(1);
    expect(report.membersUpdated).toBe(1);
  });

  it('adds new scenarios', () => {
    const current = base();
    const incoming = base();
    incoming.scenarios = [{ id: 's2', name: 'مذاکره' } as any];
    const { report, data } = mergeFullCafeBackupWithReport(current, incoming);
    expect(report.scenariosAdded).toBe(1);
    expect(data.scenarios.some((s) => s.id === 's2')).toBe(true);
  });
});
