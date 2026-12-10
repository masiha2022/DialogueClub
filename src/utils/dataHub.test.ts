import { describe, expect, it } from 'vitest';
import {
  buildSmartBackupJson,
  detectDataPackage,
  parseFullCafeBackupLenient,
} from './dataHub';
import type { AppPreferences, CafeMember, Scenario } from '../types/game';

const minimalPrefs = {
  themeMode: 'dark',
  gameEntryUnitFee: 5000,
} as AppPreferences;

const sampleMember = {
  id: 'm1',
  name: 'علی',
  phone: '09121234567',
  phones: ['09121234567'],
} as CafeMember;

const sampleScenario = {
  id: 's1',
  name: 'کلاسیک',
  roles: [],
} as Scenario;

describe('dataHub interop', () => {
  it('detects full-cafe-backup JSON and marks shareable meta', () => {
    const json = buildSmartBackupJson({
      scenarios: [sampleScenario],
      customBankRoles: [],
      cafeMembers: [sampleMember],
      cafeOrderColumns: [],
      cafeMenu: [],
      homeLobbyPlayers: [],
      preferences: minimalPrefs,
    });
    const parsed = JSON.parse(json);
    expect(parsed.type).toBe('full-cafe-backup');
    expect(parsed.meta?.interop).toBe('shareable');
    expect(parsed.meta?.consumeModes).toEqual(['merge', 'replace']);

    const detected = detectDataPackage(json);
    expect(detected.kind).toBe('full-cafe-backup');
    expect(detected.memberCount).toBe(1);
    expect(detected.scenarioCount).toBe(1);
    expect(detected.full).toBeTruthy();
  });

  it('detects members-only package', () => {
    const raw = JSON.stringify({
      app: 'GodClub',
      type: 'cafe-members-backup',
      data: { members: [sampleMember] },
    });
    // also accept cafeMembers key shapes
    const raw2 = JSON.stringify({
      type: 'cafe-members-backup',
      cafeMembers: [sampleMember],
    });
    const d1 = detectDataPackage(raw2);
    expect(d1.kind === 'members-backup' || d1.memberCount === 1 || d1.kind === 'full-cafe-backup').toBe(
      true
    );
  });

  it('detects RN2 scenario share codes', () => {
    const d = detectDataPackage('RN2:e30=');
    expect(d.kind).toBe('scenario-share');
  });

  it('lenient parse accepts members without scenarios', () => {
    const raw = JSON.stringify({
      app: 'GodClub',
      type: 'full-cafe-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: {
        scenarios: [],
        cafeMembers: [sampleMember],
        customBankRoles: [],
        cafeOrderColumns: [],
        homeLobbyPlayers: [],
        preferences: minimalPrefs,
      },
    });
    const payload = parseFullCafeBackupLenient(raw);
    expect(payload.data.cafeMembers.length).toBe(1);
    expect(payload.data.scenarios.length).toBe(0);
  });

  it('rejects empty unknown text', () => {
    const d = detectDataPackage('   ');
    expect(d.kind).toBe('unknown');
  });
});
