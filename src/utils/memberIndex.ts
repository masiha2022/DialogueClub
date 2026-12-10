import type { CafeMember } from '../types/game';

/** Normalize Iranian-ish phone to last 10 digits for matching. */
export function normalizePhoneKey(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length < 8) return null;
  return digits.slice(-10);
}

export type MemberPhoneIndex = {
  byId: Map<string, CafeMember>;
  byPhone: Map<string, string>; // phoneKey → memberId
};

export function buildMemberPhoneIndex(members: CafeMember[]): MemberPhoneIndex {
  const byId = new Map<string, CafeMember>();
  const byPhone = new Map<string, string>();
  for (const m of members) {
    byId.set(m.id, m);
    const phones = [m.phone, ...(m.phones ?? [])].filter(Boolean) as string[];
    for (const p of phones) {
      const key = normalizePhoneKey(p);
      if (key && !byPhone.has(key)) byPhone.set(key, m.id);
    }
  }
  return { byId, byPhone };
}

export function findMemberByPhone(
  index: MemberPhoneIndex,
  phone: string | undefined
): CafeMember | undefined {
  const key = normalizePhoneKey(phone);
  if (!key) return undefined;
  const id = index.byPhone.get(key);
  return id ? index.byId.get(id) : undefined;
}

/** Suggest merge groups: same normalized phone, different member ids. */
export function findDuplicateMemberGroups(members: CafeMember[]): CafeMember[][] {
  const groups = new Map<string, CafeMember[]>();
  for (const m of members) {
    const phones = [m.phone, ...(m.phones ?? [])].filter(Boolean) as string[];
    const keys = new Set<string>();
    for (const p of phones) {
      const k = normalizePhoneKey(p);
      if (k) keys.add(k);
    }
    for (const k of keys) {
      const arr = groups.get(k) ?? [];
      if (!arr.some((x) => x.id === m.id)) arr.push(m);
      groups.set(k, arr);
    }
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** Members who appear in lobby/account activity in the last N days (by tx timestamps). */
export function frequentMembersByRecentActivity(
  members: CafeMember[],
  days = 7,
  now = Date.now()
): CafeMember[] {
  const windowMs = days * 24 * 60 * 60 * 1000;
  const scored = members
    .map((m) => {
      const txs = m.accountTransactions ?? [];
      let hits = 0;
      for (const tx of txs) {
        if (typeof tx.createdAt === 'number' && now - tx.createdAt <= windowMs) hits += 1;
      }
      return { m, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);
  return scored.map((x) => x.m);
}
