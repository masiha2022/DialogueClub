import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import { CafeMember } from '../types/game';
import { normalizeBirthDate } from './jalali';
import { generateLocalId, normalizePhoneForMatch } from './persian';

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

    const phone = typeof obj.phone === 'string' ? obj.phone.trim() : '';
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
      phone,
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
    const incomingPhone = normalizePhoneForMatch(item.phone);
    const incomingName = item.name.trim().toLowerCase();

    const matchIdx = next.findIndex((cur) => {
      if (cur.id === item.id) return true;
      const curPhone = normalizePhoneForMatch(cur.phone);
      if (incomingPhone && curPhone && incomingPhone === curPhone) return true;
      if (cur.name.trim().toLowerCase() === incomingName && (!incomingPhone || !curPhone)) {
        return true;
      }
      return false;
    });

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

      const updated: CafeMember = {
        ...cur,
        name: item.name.trim() || cur.name,
        phone: item.phone.trim() || cur.phone,
        gender: nextGender,
        birthDate: nextBirthDate,
        notes: nextNotes,
        avatarUrl: nextAvatar,
      };
      const changed =
        updated.name !== cur.name ||
        updated.phone !== cur.phone ||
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
      next.push({
        ...item,
        id: safeId,
      });
      addedCount += 1;
    }
  }

  return { merged: next, addedCount, updatedCount };
}
