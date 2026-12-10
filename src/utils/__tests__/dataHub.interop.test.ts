import { describe, expect, it } from 'vitest';
import { detectDataPackage, buildSmartBackupJson, parseFullCafeBackupLenient } from '../dataHub';
import { tryParseQrToken, buildMembersQrToken } from '../backupQr';

const sampleFull = {
  scenarios: [{ id: 's1', name: 'تست', roles: [], description: '' }],
  customBankRoles: [],
  cafeMembers: [
    { id: 'm1', name: 'علی', phone: '09121234567' },
    { id: 'm2', name: 'سارا', phone: '09129876543' },
  ],
  cafeOrderColumns: [],
  cafeMenu: [],
  homeLobbyPlayers: [],
  preferences: {},
};

describe('dataHub interop', () => {
  it('detects full-cafe-backup JSON', () => {
    const json = buildSmartBackupJson(sampleFull as never);
    const d = detectDataPackage(json);
    expect(d.kind).toBe('full-cafe-backup');
    expect(d.full).toBeTruthy();
    expect(d.memberCount).toBe(2);
    expect(json).toContain('shareable');
  });

  it('detects RN2 scenario share prefix', () => {
    const d = detectDataPackage('RN2:e30=');
    expect(d.kind).toBe('scenario-share');
  });

  it('lenient parse accepts members-only shaped package', () => {
    const raw = JSON.stringify({
      app: 'GodClub',
      type: 'full-cafe-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: {
        scenarios: [],
        cafeMembers: [{ id: 'x', name: 'نمونه', phone: '09000000000' }],
        customBankRoles: [],
        cafeOrderColumns: [],
        homeLobbyPlayers: [],
        preferences: {},
      },
    });
    const parsed = parseFullCafeBackupLenient(raw);
    expect(parsed.data.cafeMembers.length).toBe(1);
  });

  it('unknown for empty', () => {
    expect(detectDataPackage('').kind).toBe('unknown');
  });
});

describe('backup QR tokens', () => {
  it('round-trips compact members token', () => {
    const built = buildMembersQrToken([
      { name: 'علی', phone: '09121111111' },
      { name: 'مینا', phones: ['09122222222'] },
    ]);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const parsed = tryParseQrToken(built.token);
    expect(parsed?.kind).toBe('members');
    const body = JSON.parse(parsed!.json);
    expect(body.m).toHaveLength(2);
    expect(body.m[0].n).toBe('علی');
  });
});
