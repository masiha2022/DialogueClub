import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import { CafeMember, MemberGender } from '../types/game';
import {
  buildBirthDateString,
  formatBirthDateDisplay,
  gregorianToJalali,
  JALALI_MONTH_NAMES,
  normalizeBirthDate,
  parseBirthDate,
} from './jalali';
import { saveTextFile } from './mobileFiles';
import {
  generateLocalId,
  getMemberPhones,
  memberHasPhone,
  membersShareAnyPhone,
  normalizePhoneForMatch,
  parsePhoneListInput,
  syncMemberPhoneFields,
  toEnglishDigits,
  toPersianDigits,
} from './persian';
import {
  sanitizeMemberAccountBalance,
  sanitizeMemberAccountTransactions,
} from './storage';

interface CafeMembersBackupPayload {
  app?: string;
  type?: string;
  version?: number;
  exportedAt?: string;
  members: CafeMember[];
}

export function serializeCafeMembersBackup(members: CafeMember[]): string {
  const payload: CafeMembersBackupPayload = {
    app: 'GodClub',
    type: 'cafe-members',
    version: 1,
    exportedAt: new Date().toISOString(),
    members,
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializeCafeMembersCsv(members: CafeMember[]): string {
  const header = ['Name', 'Mob', 'Gender', 'Day', 'Month', 'Year', 'Des', 'ID'];
  const lines = [header.join(',')];

  for (const m of members) {
    const phones = getMemberPhones(m).join(', ');
    const gender = m.gender === 'male' ? 'آقا' : m.gender === 'female' ? 'خانم' : '';
    const parsedBirth = parseBirthDate(m.birthDate);
    const day = parsedBirth ? String(parsedBirth.day) : '';
    const month = parsedBirth ? String(parsedBirth.month) : '';
    const year = parsedBirth?.year ? String(parsedBirth.year) : '';
    const notes = m.notes ?? '';
    const row = [m.name, phones, gender, day, month, year, notes, m.id].map(escapeCsvCell);
    lines.push(row.join(','));
  }

  return lines.join('\r\n');
}

export function serializeCafeMembersReadableText(
  members: CafeMember[],
  title = 'لیست اعضای GodClub'
): string {
  const header = `${title} (${toPersianDigits(members.length)} نفر)`;
  if (members.length === 0) return header;

  const lines = members.map((member, idx) => {
    const phones = getMemberPhones(member);
    const phonePart =
      phones.length > 0 ? phones.map((p) => toPersianDigits(p)).join('، ') : 'بدون شماره';
    const metaParts: string[] = [];
    if (member.gender === 'male') metaParts.push('آقا');
    else if (member.gender === 'female') metaParts.push('خانم');
    const birthDisplay = member.birthDate ? formatBirthDateDisplay(member.birthDate) : '';
    if (birthDisplay) metaParts.push(`تولد ${birthDisplay}`);
    const metaSuffix = metaParts.length > 0 ? ` (${metaParts.join(' · ')})` : '';
    return `${toPersianDigits(idx + 1)}. ${member.name} — ${phonePart}${metaSuffix}`;
  });

  return [header, ...lines].join('\n');
}

export async function downloadCafeMembersBackup(
  members: CafeMember[],
  filenamePrefix = 'godclub-cafe-members'
) {
  const json = serializeCafeMembersBackup(members);
  const datePart = new Date().toISOString().slice(0, 10);
  return saveTextFile({
    filename: `${filenamePrefix}-${datePart}.json`,
    content: json,
    mimeType: 'application/json;charset=utf-8',
    shareTitle: 'پشتیبان اعضای GodClub',
  });
}

export async function downloadCafeMembersCsv(
  members: CafeMember[],
  filenamePrefix = 'godclub-cafe-members'
) {
  const csv = serializeCafeMembersCsv(members);
  const datePart = new Date().toISOString().slice(0, 10);
  return saveTextFile({
    filename: `${filenamePrefix}-${datePart}.csv`,
    content: csv,
    mimeType: 'text/csv;charset=utf-8',
    shareTitle: 'لیست اکسل اعضای GodClub',
    includeUtf8Bom: true,
  });
}

function detectCsvDelimiter(headerLine: string): string {
  let commas = 0;
  let semis = 0;
  let tabs = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semis++;
      else if (ch === '\t') tabs++;
    }
  }
  if (tabs > commas && tabs >= semis) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function parseCsvRows(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const firstLineEnd = cleaned.search(/\r?\n/);
  const headerLine = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  const delimiter = detectCsvDelimiter(headerLine);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export interface MemberCsvColumnMap {
  nameIdx: number;
  phoneIdx: number;
  genderIdx: number;
  dayIdx: number;
  monthIdx: number;
  yearIdx: number;
  birthDateIdx: number;
  notesIdx: number;
  idIdx: number;
  submissionIdIdx: number;
  submittedAtIdx: number;
}

export function normalizeCsvHeaderKey(header: string): string {
  return toEnglishDigits(header)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

export function parseCsvGender(raw: string): MemberGender | undefined {
  const val = raw.trim().toLowerCase();
  if (!val) return undefined;
  if (
    val === 'آقا' ||
    val === 'مرد' ||
    val === 'پسر' ||
    val === 'male' ||
    val === 'm' ||
    val === 'man'
  ) {
    return 'male';
  }
  if (
    val === 'خانم' ||
    val === 'زن' ||
    val === 'دختر' ||
    val === 'female' ||
    val === 'f' ||
    val === 'woman'
  ) {
    return 'female';
  }
  return undefined;
}

export function parseCsvMonth(raw: string): number | undefined {
  const clean = toEnglishDigits(raw).trim();
  if (!clean) return undefined;
  const num = Number(clean);
  if (Number.isInteger(num) && num >= 1 && num <= 12) return num;
  const monthIdx = JALALI_MONTH_NAMES.findIndex((m) => m === clean);
  return monthIdx !== -1 ? monthIdx + 1 : undefined;
}

export function parseCsvPhoneCell(raw: string): string[] {
  const items = parsePhoneListInput(raw);
  return items.map((item) => {
    const norm = normalizePhoneForMatch(item);
    if (/^09\d{9}$/.test(norm)) return norm;
    return item;
  });
}

export function findMemberCsvColumnIndices(headerRow: string[]): MemberCsvColumnMap {
  const headers = headerRow.map(normalizeCsvHeaderKey);
  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  return {
    nameIdx: findCol(['name', 'fullname', 'player', 'نام', 'نامونامخانوادگی', 'نامبازیکن']),
    phoneIdx: findCol([
      'mob',
      'mobile',
      'phone',
      'phones',
      'tel',
      'cell',
      'شماره',
      'شمارهتماس',
      'موبایل',
      'تلفن',
      'شمارهموبایل',
    ]),
    genderIdx: findCol(['gender', 'sex', 'جنسیت']),
    dayIdx: findCol(['day', 'روز', 'روزتولد']),
    monthIdx: findCol(['month', 'ماه', 'ماهتولد']),
    yearIdx: findCol(['year', 'سال', 'سالتولد']),
    birthDateIdx: findCol(['birthdate', 'dob', 'تولد', 'تاریختولد']),
    notesIdx: findCol(['des', 'desc', 'description', 'notes', 'note', 'توضیحات', 'توضیح', 'یادداشت']),
    idIdx: findCol(['id']),
    submissionIdIdx: findCol(['submissionid']),
    submittedAtIdx: findCol(['submittedat', 'createdat']),
  };
}

export function parseCsvRowToCafeMember(
  cols: string[],
  colMap: MemberCsvColumnMap,
  avatarIndex = 0
): CafeMember | null {
  if (colMap.nameIdx === -1) return null;
  const name = (cols[colMap.nameIdx] ?? '').trim();
  if (!name) return null;

  const rawPhone = colMap.phoneIdx !== -1 ? cols[colMap.phoneIdx] ?? '' : '';
  const syncedPhones = syncMemberPhoneFields(parseCsvPhoneCell(rawPhone));
  const gender = colMap.genderIdx !== -1 ? parseCsvGender(cols[colMap.genderIdx] ?? '') : undefined;

  let birthDate =
    colMap.birthDateIdx !== -1 ? normalizeBirthDate(cols[colMap.birthDateIdx] ?? '') : undefined;
  if (!birthDate && colMap.dayIdx !== -1 && colMap.monthIdx !== -1) {
    const dayNum = Number(toEnglishDigits(cols[colMap.dayIdx] ?? '').trim());
    const monthNum = parseCsvMonth(cols[colMap.monthIdx] ?? '');
    const rawYearStr =
      colMap.yearIdx !== -1 ? toEnglishDigits(cols[colMap.yearIdx] ?? '').trim() : '';
    let yearNum: number | undefined;
    if (rawYearStr) {
      const parsedY = Number(rawYearStr);
      if (Number.isInteger(parsedY)) {
        if (parsedY >= 1280 && parsedY <= 1420) {
          yearNum = parsedY;
        } else if (parsedY >= 1 && parsedY <= 99) {
          yearNum = parsedY <= 15 ? 1400 + parsedY : 1300 + parsedY;
        } else if (
          parsedY >= 1920 &&
          parsedY <= 2030 &&
          monthNum &&
          Number.isInteger(dayNum)
        ) {
          const j = gregorianToJalali(parsedY, monthNum, dayNum);
          birthDate = buildBirthDateString(j.month, j.day, j.year);
        }
      }
    }
    if (!birthDate && monthNum && Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31) {
      birthDate = buildBirthDateString(monthNum, dayNum, yearNum);
    }
  }

  const notesRaw = colMap.notesIdx !== -1 ? (cols[colMap.notesIdx] ?? '').trim() : '';
  const notes = notesRaw || undefined;

  const explicitId = colMap.idIdx !== -1 ? (cols[colMap.idIdx] ?? '').trim() : '';
  const submissionId =
    colMap.submissionIdIdx !== -1 ? (cols[colMap.submissionIdIdx] ?? '').trim() : '';
  const id = explicitId || (submissionId ? `tally-${submissionId}` : generateLocalId('member'));

  let createdAt = Date.now();
  if (colMap.submittedAtIdx !== -1 && cols[colMap.submittedAtIdx]) {
    const rawDate = cols[colMap.submittedAtIdx].trim();
    const parsedTs = Date.parse(
      /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(rawDate)
        ? rawDate.replace(' ', 'T')
        : rawDate
    );
    if (Number.isFinite(parsedTs)) {
      createdAt = parsedTs;
    }
  }

  return {
    id,
    name,
    phone: syncedPhones.phone,
    ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
    gender,
    birthDate,
    avatarUrl: buildPortraitAvatarDataUrl(avatarIndex),
    notes,
    createdAt,
  };
}

function parseCsvMembersImport(trimmed: string): CafeMember[] {
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    throw new Error('فایل CSV باید حداقل یک ردیف سرستون و یک ردیف عضو داشته باشد.');
  }

  const colMap = findMemberCsvColumnIndices(rows[0]);
  if (colMap.nameIdx === -1) {
    throw new Error('ستون نام (Name / نام) در فایل CSV یافت نشد.');
  }

  const normalized: CafeMember[] = [];
  for (let r = 1; r < rows.length; r++) {
    const member = parseCsvRowToCafeMember(rows[r], colMap, normalized.length);
    if (member) {
      normalized.push(member);
    }
  }

  if (normalized.length === 0) {
    throw new Error('هیچ عضو معتبری در فایل CSV یافت نشد.');
  }

  return normalized;
}

export function parseCafeMembersImport(rawText: string): CafeMember[] {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('لطفاً فایل یا متن پشتیبان اعضا را وارد کنید.');
  }

  const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');
  if (!looksLikeJson) {
    return parseCsvMembersImport(trimmed);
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
    const accountBalance = sanitizeMemberAccountBalance(obj.accountBalance);
    const accountTransactions = sanitizeMemberAccountTransactions(obj.accountTransactions);

    normalized.push({
      id,
      name,
      phone: syncedPhones.phone,
      ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
      gender,
      birthDate,
      avatarUrl,
      notes,
      ...(accountBalance !== undefined ? { accountBalance } : {}),
      ...(accountTransactions ? { accountTransactions } : {}),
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
      const noteLines: string[] = [];
      const seenNoteLines = new Set<string>();
      for (const rawBlock of [cur.notes, item.notes]) {
        if (!rawBlock?.trim()) continue;
        for (const line of rawBlock.split('\n')) {
          const cleanLine = line.trim();
          if (!cleanLine) continue;
          const lineKey = cleanLine.toLowerCase();
          if (!seenNoteLines.has(lineKey)) {
            seenNoteLines.add(lineKey);
            noteLines.push(cleanLine);
          }
        }
      }
      const nextNotes = noteLines.length > 0 ? noteLines.join('\n') : undefined;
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

      const mergedTx = sanitizeMemberAccountTransactions([
        ...(cur.accountTransactions ?? []),
        ...(item.accountTransactions ?? []),
      ]);
      const nextBalance = sanitizeMemberAccountBalance(
        cur.accountBalance !== undefined
          ? cur.accountBalance
          : item.accountBalance
      );

      const updated: CafeMember = {
        ...cur,
        name: item.name.trim() || cur.name,
        phone: mergedPhones.phone,
        phones: mergedPhones.phones,
        gender: nextGender,
        birthDate: nextBirthDate,
        notes: nextNotes,
        avatarUrl: nextAvatar,
        ...(nextBalance !== undefined ? { accountBalance: nextBalance } : { accountBalance: undefined }),
        ...(mergedTx ? { accountTransactions: mergedTx } : { accountTransactions: undefined }),
      };
      const changed =
        updated.name !== cur.name ||
        updated.phone !== cur.phone ||
        JSON.stringify(updated.phones ?? []) !== JSON.stringify(cur.phones ?? []) ||
        updated.gender !== cur.gender ||
        updated.birthDate !== cur.birthDate ||
        updated.notes !== cur.notes ||
        updated.avatarUrl !== cur.avatarUrl ||
        updated.accountBalance !== cur.accountBalance ||
        (updated.accountTransactions?.length ?? 0) !== (cur.accountTransactions?.length ?? 0);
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

  const combinedBalance = ordered.reduce(
    (sum, m) => sum + (typeof m.accountBalance === 'number' && Number.isFinite(m.accountBalance) ? m.accountBalance : 0),
    0
  );
  const mergedBalance = sanitizeMemberAccountBalance(combinedBalance);
  const mergedTransactions = sanitizeMemberAccountTransactions(
    ordered.flatMap((m) => m.accountTransactions ?? [])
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
    ...(mergedBalance !== undefined ? { accountBalance: mergedBalance } : { accountBalance: undefined }),
    ...(mergedTransactions ? { accountTransactions: mergedTransactions } : { accountTransactions: undefined }),
    createdAt,
  };
}
