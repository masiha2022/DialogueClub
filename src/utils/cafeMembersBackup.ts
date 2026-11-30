import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import { CafeMember } from '../types/game';
import { normalizeBirthDate } from './jalali';
import {
  generateLocalId,
  getMemberPhones,
  memberHasPhone,
  membersShareAnyPhone,
  normalizePhoneForMatch,
  syncMemberPhoneFields,
} from './persian';

interface CafeMembersBackupPayload {
  app?: string;
  type?: string;
  version?: number;
  exportedAt?: string;
  members: CafeMember[];
}

export function serializeCafeMembersBackup(members: CafeMember[]): string {
  const payload: CafeMembersBackupPayload = {
    app: 'Dialogue',
    type: 'cafe-members',
    version: 1,
    exportedAt: new Date().toISOString(),
    members,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadCafeMembersBackup(members: CafeMember[]): void {
  const json = serializeCafeMembersBackup(members);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dialogue-cafe-members-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCafeMembersImport(rawText: string): CafeMember[] {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('لطفاً فایل یا متن پشتیبان اعضا را وارد کنید.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('فرمت فایل یا متن انتخاب‌شده معتبر نیست (JSON نامعتبر).');
  }

  const rawList: unknown = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { members?: unknown }).members)
    ? (parsed as { members: unknown[] }).members
    : null;

  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new Error('هیچ عضوی در فایل پشتیبان یافت نشد.');
  }

  const normalized: CafeMember[] = [];
  rawList.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name) return;

    const rawPhonesArray = Array.isArray(obj.phones)
      ? obj.phones.filter((p): p is string => typeof p === 'string')
      : typeof obj.phones === 'string'
      ? [obj.phones]
      : undefined;
    const syncedPhones = syncMemberPhoneFields(
      getMemberPhones({
        phone: typeof obj.phone === 'string' ? obj.phone : '',
        phones: rawPhonesArray,
      })
    );
    const notes = typeof obj.notes === 'string' && obj.notes.trim() ? obj.notes.trim() : undefined;
    const gender =
      obj.gender === 'male' || obj.gender === 'female' ? obj.gender : undefined;
    const birthDate = normalizeBirthDate(obj.birthDate);
    const avatarUrl =
      typeof obj.avatarUrl === 'string' && obj.avatarUrl.trim()
        ? obj.avatarUrl.trim()
        : buildPortraitAvatarDataUrl(idx);
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : generateLocalId('member');
    const createdAt =
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now();

    normalized.push({
      id,
      name,
      phone: syncedPhones.phone,
      ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
      gender,
      birthDate,
      avatarUrl,
      notes,
      createdAt,
    });
  });

  if (normalized.length === 0) {
    throw new Error('هیچ عضو معتبری با نام مشخص در فایل یافت نشد.');
  }

  return normalized;
}

export function mergeCafeMembers(
  existing: CafeMember[],
  incoming: CafeMember[]
): { merged: CafeMember[]; addedCount: number; updatedCount: number } {
  const next = existing.map((m) => ({ ...m }));
  const usedIds = new Set(next.map((m) => m.id));
  let addedCount = 0;
  let updatedCount = 0;

  for (const item of incoming) {
    const incomingHasPhone = memberHasPhone(item);
    const incomingName = item.name.trim().toLowerCase();

    let matchIdx = next.findIndex((cur) => cur.id === item.id);

    if (matchIdx === -1 && incomingHasPhone) {
      matchIdx = next.findIndex((cur) => membersShareAnyPhone(cur, item));
    }

    if (matchIdx === -1) {
      // Only fall back to name match if it is unambiguous and phones do not conflict
      const nameMatches = next
        .map((cur, idx) => ({ cur, idx }))
        .filter(({ cur }) => cur.name.trim().toLowerCase() === incomingName);
      if (nameMatches.length === 1) {
        const candidate = nameMatches[0];
        if (!incomingHasPhone || !memberHasPhone(candidate.cur)) {
          matchIdx = candidate.idx;
        }
      }
    }

    if (matchIdx !== -1) {
      const cur = next[matchIdx];
      const nextNotes =
        item.notes && cur.notes && item.notes !== cur.notes
          ? `${cur.notes}\n${item.notes}`
          : item.notes || cur.notes;
      const nextAvatar =
        item.avatarUrl && !item.avatarUrl.startsWith('data:image/svg+xml')
          ? item.avatarUrl
          : cur.avatarUrl || item.avatarUrl;
      const nextGender = item.gender ?? cur.gender;
      const nextBirthDate = item.birthDate ?? cur.birthDate;
      const mergedPhones = syncMemberPhoneFields([
        ...getMemberPhones(cur),
        ...getMemberPhones(item),
      ]);

      const updated: CafeMember = {
        ...cur,
        name: item.name.trim() || cur.name,
        phone: mergedPhones.phone,
        phones: mergedPhones.phones,
        gender: nextGender,
        birthDate: nextBirthDate,
        notes: nextNotes,
        avatarUrl: nextAvatar,
      };
      const changed =
        updated.name !== cur.name ||
        updated.phone !== cur.phone ||
        JSON.stringify(updated.phones ?? []) !== JSON.stringify(cur.phones ?? []) ||
        updated.gender !== cur.gender ||
        updated.birthDate !== cur.birthDate ||
        updated.notes !== cur.notes ||
        updated.avatarUrl !== cur.avatarUrl;
      if (changed) {
        next[matchIdx] = updated;
        updatedCount += 1;
      }
    } else {
      let safeId = item.id;
      if (!safeId || usedIds.has(safeId)) {
        safeId = generateLocalId('member');
      }
      usedIds.add(safeId);
      const syncedPhones = syncMemberPhoneFields(getMemberPhones(item));
      next.push({
        ...item,
        id: safeId,
        phone: syncedPhones.phone,
        ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
      });
      addedCount += 1;
    }
  }

  return { merged: next, addedCount, updatedCount };
}

export interface MemberMergeGroup {
  key: string;
  members: CafeMember[];
  hasSameName: boolean;
  hasSamePhone: boolean;
}

export interface MemberMergePlan {
  keepId: string;
  removeIds: string[];
  mergedMember: CafeMember;
}

export function findSimilarMemberGroups(members: CafeMember[]): MemberMergeGroup[] {
  const n = members.length;
  if (n < 2) return [];

  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => {
    let curr = x;
    while (parent[curr] !== curr) {
      parent[curr] = parent[parent[curr]];
      curr = parent[curr];
    }
    return curr;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const firstByPhone = new Map<string, number>();
  const firstByName = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const m = members[i];
    const normName = m.name.trim().toLowerCase();
    if (normName) {
      const existing = firstByName.get(normName);
      if (existing !== undefined) {
        union(existing, i);
      } else {
        firstByName.set(normName, i);
      }
    }
    for (const phoneRaw of getMemberPhones(m)) {
      const normPhone = normalizePhoneForMatch(phoneRaw);
      if (!normPhone) continue;
      const existing = firstByPhone.get(normPhone);
      if (existing !== undefined) {
        union(existing, i);
      } else {
        firstByPhone.set(normPhone, i);
      }
    }
  }

  const components = new Map<number, CafeMember[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const bucket = components.get(root);
    if (bucket) {
      bucket.push(members[i]);
    } else {
      components.set(root, [members[i]]);
    }
  }

  const scoreCompleteness = (m: CafeMember): number => {
    let score = getMemberPhones(m).length * 2;
    if (m.birthDate) score += 2;
    if (m.gender) score += 1;
    if (m.notes?.trim()) score += 1;
    if (m.avatarUrl && !m.avatarUrl.startsWith('data:image/svg+xml')) score += 2;
    return score;
  };

  const groups: MemberMergeGroup[] = [];
  for (const list of components.values()) {
    if (list.length < 2) continue;

    let hasSameName = false;
    let hasSamePhone = false;
    const seenNames = new Set<string>();
    const seenPhones = new Set<string>();

    for (const item of list) {
      const normName = item.name.trim().toLowerCase();
      if (normName) {
        if (seenNames.has(normName)) hasSameName = true;
        seenNames.add(normName);
      }
      for (const phoneRaw of getMemberPhones(item)) {
        const normPhone = normalizePhoneForMatch(phoneRaw);
        if (!normPhone) continue;
        if (seenPhones.has(normPhone)) hasSamePhone = true;
        seenPhones.add(normPhone);
      }
    }

    const sorted = [...list].sort((a, b) => scoreCompleteness(b) - scoreCompleteness(a));
    groups.push({
      key: sorted.map((m) => m.id).sort().join('|'),
      members: sorted,
      hasSameName,
      hasSamePhone,
    });
  }

  return groups;
}

export function buildMergedMemberFromGroup(
  members: CafeMember[],
  primaryId: string
): CafeMember {
  const primary = members.find((m) => m.id === primaryId) ?? members[0];
  const ordered = [primary, ...members.filter((m) => m.id !== primary.id)];
  const mergedPhones = syncMemberPhoneFields(ordered.flatMap((m) => getMemberPhones(m)));

  const uniqueNotes: string[] = [];
  const seenNoteKeys = new Set<string>();
  for (const m of ordered) {
    if (!m.notes?.trim()) continue;
    for (const line of m.notes.split('\n')) {
      const clean = line.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seenNoteKeys.has(key)) {
        seenNoteKeys.add(key);
        uniqueNotes.push(clean);
      }
    }
  }

  const customAvatar = ordered.find(
    (m) => m.avatarUrl && !m.avatarUrl.startsWith('data:image/svg+xml')
  )?.avatarUrl;

  const createdAt = Math.min(
    ...ordered.map((m) => (Number.isFinite(m.createdAt) ? m.createdAt : Date.now()))
  );

  return {
    ...primary,
    name: primary.name.trim() || ordered.find((m) => m.name.trim())?.name.trim() || primary.name,
    phone: mergedPhones.phone,
    phones: mergedPhones.phones,
    gender: primary.gender ?? ordered.find((m) => m.gender)?.gender,
    birthDate: primary.birthDate ?? ordered.find((m) => m.birthDate)?.birthDate,
    avatarUrl: customAvatar || primary.avatarUrl || ordered.find((m) => m.avatarUrl)?.avatarUrl,
    notes: uniqueNotes.length > 0 ? uniqueNotes.join('\n') : undefined,
    createdAt,
  };
}
