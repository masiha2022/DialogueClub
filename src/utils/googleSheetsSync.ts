/**
 * Google Sheets/Drive helpers — OPTIONAL backup & colleague share only.
 * Not required for daily play. Local device storage remains source of truth.
 * @see offlineFirst.ts
 */
import { CafeMember } from '../types/game';
import {
  findMemberCsvColumnIndices,
  MemberCsvColumnMap,
  mergeCafeMembers,
  parseCsvRowToCafeMember,
} from './cafeMembersBackup';
import { normalizeBirthDate, parseBirthDate } from './jalali';
import {
  getMemberPhones,
  memberHasPhone,
  membersShareAnyPhone,
  normalizePhoneForMatch,
} from './persian';

export class GoogleSheetsAuthExpiredError extends Error {
  constructor(message = 'نشست گوگل منقضی شده است؛ دوباره وارد شوید.') {
    super(message);
    this.name = 'GoogleSheetsAuthExpiredError';
  }
}

export interface ParsedGoogleSheetRef {
  spreadsheetId: string;
  gid?: number;
}

export interface GoogleSheetRowUpdate {
  rowNumber: number;
  memberName: string;
  values: (string | number)[];
}

export interface GoogleSheetRowAppend {
  memberName: string;
  values: (string | number)[];
}

export interface GoogleSheetSyncPlan {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  isEmptySheet: boolean;
  headers: string[];
  mergedMembers: CafeMember[];
  remoteMemberCount: number;
  addedToLocalCount: number;
  updatedInLocalCount: number;
  rowsToUpdate: GoogleSheetRowUpdate[];
  rowsToAppend: GoogleSheetRowAppend[];
}

interface SheetMetadataResponse {
  properties?: {
    title?: string;
  };
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
    };
  }>;
}

interface SheetValuesResponse {
  values?: unknown[][];
}

const DEFAULT_SHEET_HEADERS = ['Name', 'Mob', 'Gender', 'Day', 'Month', 'Year', 'Des', 'ID'];

export function isGoogleSheetsUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.hostname.toLowerCase() === 'docs.google.com' &&
      /^\/spreadsheets\//i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function parseGoogleSheetUrl(rawUrl: string): ParsedGoogleSheetRef {
  const trimmed = rawUrl.trim();
  if (!isGoogleSheetsUrl(trimmed)) {
    throw new Error('لینک معتبر Google Sheets نیست.');
  }
  if (/\/spreadsheets\/d\/e\//i.test(trimmed)) {
    throw new Error(
      'لینک Publish قابل ویرایش نیست؛ آدرس اصلی فایل گوگل‌شیت (/spreadsheets/d/.../edit) را وارد کنید.'
    );
  }
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match?.[1]) {
    throw new Error('شناسه فایل گوگل‌شیت در لینک یافت نشد.');
  }

  let gid: number | undefined;
  try {
    const parsed = new URL(trimmed);
    const queryGid = parsed.searchParams.get('gid');
    const hashGidMatch = parsed.hash.match(/gid=(\d+)/);
    const gidStr = queryGid ?? hashGidMatch?.[1];
    if (gidStr !== undefined && /^\d+$/.test(gidStr)) {
      gid = Number(gidStr);
    }
  } catch {
    // ignore URL parse error for optional gid
  }

  return { spreadsheetId: match[1], gid };
}

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

function columnIndexToA1(index: number): string {
  let col = index + 1;
  let result = '';
  while (col > 0) {
    const rem = (col - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    col = Math.floor((col - 1) / 26);
  }
  return result || 'A';
}

function getNormalizedPhoneKeySet(member: Pick<CafeMember, 'phone' | 'phones'>): string {
  return getMemberPhones(member)
    .map((p) => normalizePhoneForMatch(p) || p.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join('|');
}

function formatGenderForSheet(gender: CafeMember['gender'], preferEnglish: boolean): string {
  if (!gender) return '';
  if (preferEnglish) return gender;
  return gender === 'male' ? 'آقا' : 'خانم';
}

function buildSheetRowValues(
  member: CafeMember,
  headersLen: number,
  colMap: MemberCsvColumnMap,
  preferEnglishGender: boolean,
  baseRawCells?: string[],
  existingRemote?: CafeMember
): (string | number)[] {
  const row: (string | number)[] = Array.from({ length: headersLen }, (_, idx) =>
    baseRawCells?.[idx] !== undefined ? baseRawCells[idx] : ''
  );

  row[colMap.nameIdx] = member.name.trim();

  if (colMap.phoneIdx !== -1) {
    const mergedPhoneKey = getNormalizedPhoneKeySet(member);
    const remotePhoneKey = existingRemote ? getNormalizedPhoneKeySet(existingRemote) : '';
    if (!existingRemote || mergedPhoneKey !== remotePhoneKey) {
      row[colMap.phoneIdx] = getMemberPhones(member).join(', ');
    }
  }

  if (colMap.genderIdx !== -1) {
    if (!existingRemote || member.gender !== existingRemote.gender) {
      row[colMap.genderIdx] = formatGenderForSheet(member.gender, preferEnglishGender);
    }
  }

  const mergedBirthNorm = normalizeBirthDate(member.birthDate) ?? '';
  const remoteBirthNorm = existingRemote ? normalizeBirthDate(existingRemote.birthDate) ?? '' : '';
  const birthChanged = !existingRemote || mergedBirthNorm !== remoteBirthNorm;

  if (birthChanged) {
    const parsedBirth = parseBirthDate(mergedBirthNorm);
    if (colMap.birthDateIdx !== -1) {
      row[colMap.birthDateIdx] = mergedBirthNorm;
    }
    if (colMap.dayIdx !== -1) {
      row[colMap.dayIdx] = parsedBirth ? parsedBirth.day : '';
    }
    if (colMap.monthIdx !== -1) {
      row[colMap.monthIdx] = parsedBirth ? parsedBirth.month : '';
    }
    if (colMap.yearIdx !== -1) {
      row[colMap.yearIdx] = parsedBirth?.year ? parsedBirth.year : '';
    }
  }

  if (colMap.notesIdx !== -1) {
    const nextNotes = member.notes?.trim() ?? '';
    const prevNotes = existingRemote?.notes?.trim() ?? '';
    if (!existingRemote || nextNotes !== prevNotes) {
      row[colMap.notesIdx] = nextNotes;
    }
  }

  if (colMap.idIdx !== -1) {
    const currentIdCell = String(row[colMap.idIdx] ?? '').trim();
    if (!currentIdCell) {
      row[colMap.idIdx] = member.id;
    }
  }

  return row;
}

async function googleSheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new GoogleSheetsAuthExpiredError();
  }

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as {
      error?: { message?: string; status?: string };
    };
    const apiMsg = errPayload?.error?.message ?? '';
    if (response.status === 403) {
      throw new Error(
        'دسترسی ویرایش این گوگل‌شیت برای حساب گوگل شما فعال نیست. مجوز ویرایش فایل را بررسی کنید.'
      );
    }
    if (response.status === 404) {
      throw new Error('فایل گوگل‌شیت یافت نشد یا حذف شده است.');
    }
    throw new Error(apiMsg || `خطا در ارتباط با Google Sheets (${response.status})`);
  }

  return (await response.json()) as T;
}

export async function prepareGoogleSheetSyncPlan(params: {
  spreadsheetUrl: string;
  localMembers: CafeMember[];
  accessToken: string;
}): Promise<GoogleSheetSyncPlan> {
  const { spreadsheetId, gid } = parseGoogleSheetUrl(params.spreadsheetUrl);

  const meta = await googleSheetsFetch<SheetMetadataResponse>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=properties.title,sheets.properties(sheetId,title)`,
    params.accessToken
  );

  const sheets = meta.sheets ?? [];
  if (sheets.length === 0) {
    throw new Error('هیچ برگه‌ای (Tab) در فایل گوگل‌شیت یافت نشد.');
  }

  const matchedSheet =
    gid !== undefined
      ? sheets.find((s) => s.properties?.sheetId === gid) ?? sheets[0]
      : sheets[0];
  const sheetTitle = matchedSheet.properties?.title?.trim() || 'Sheet1';
  const spreadsheetTitle = meta.properties?.title?.trim() || 'Google Sheet';

  const quotedRange = quoteSheetTitle(sheetTitle);
  const valuesResp = await googleSheetsFetch<SheetValuesResponse>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(quotedRange)}`,
    params.accessToken
  );

  const rawRows = (valuesResp.values ?? []).map((row) =>
    Array.isArray(row) ? row.map((cell) => String(cell ?? '')) : []
  );
  const nonBlankRows = rawRows.filter((r) => r.some((cell) => cell.trim().length > 0));

  const isEmptySheet = nonBlankRows.length === 0;
  const headers = isEmptySheet
    ? [...DEFAULT_SHEET_HEADERS]
    : rawRows[0].map((cell) => cell.trim());

  const colMap = findMemberCsvColumnIndices(headers);
  if (colMap.nameIdx === -1) {
    throw new Error(
      `ستون نام (Name یا «نام») در ردیف اول برگه «${sheetTitle}» یافت نشد.`
    );
  }

  interface ParsedRemoteRow {
    rowNumber: number;
    rawCells: string[];
    member: CafeMember;
  }

  const remoteParsedRows: ParsedRemoteRow[] = [];
  let englishGenderCount = 0;

  if (!isEmptySheet) {
    for (let r = 1; r < rawRows.length; r++) {
      const cols = rawRows[r];
      if (!cols.some((cell) => cell.trim().length > 0)) continue;
      if (colMap.genderIdx !== -1) {
        const gRaw = (cols[colMap.genderIdx] ?? '').trim().toLowerCase();
        if (gRaw === 'male' || gRaw === 'female' || gRaw === 'm' || gRaw === 'f') {
          englishGenderCount += 1;
        }
      }
      const member = parseCsvRowToCafeMember(cols, colMap, remoteParsedRows.length);
      if (member) {
        remoteParsedRows.push({
          rowNumber: r + 1,
          rawCells: cols,
          member,
        });
      }
    }
  }

  const preferEnglishGender = englishGenderCount > 0;
  const remoteMembers = remoteParsedRows.map((entry) => entry.member);

  const {
    merged: mergedMembers,
    addedCount: addedToLocalCount,
    updatedCount: updatedInLocalCount,
  } = mergeCafeMembers(params.localMembers, remoteMembers);

  const usedRemoteRowNumbers = new Set<number>();
  const rowsToUpdate: GoogleSheetRowUpdate[] = [];
  const rowsToAppend: GoogleSheetRowAppend[] = [];

  for (const member of mergedMembers) {
    let matchedRow = remoteParsedRows.find(
      (r) => !usedRemoteRowNumbers.has(r.rowNumber) && r.member.id === member.id
    );

    if (!matchedRow && memberHasPhone(member)) {
      matchedRow = remoteParsedRows.find(
        (r) => !usedRemoteRowNumbers.has(r.rowNumber) && membersShareAnyPhone(r.member, member)
      );
    }

    if (!matchedRow) {
      const normName = member.name.trim().toLowerCase();
      const nameCandidates = remoteParsedRows.filter(
        (r) =>
          !usedRemoteRowNumbers.has(r.rowNumber) &&
          r.member.name.trim().toLowerCase() === normName
      );
      if (nameCandidates.length === 1) {
        const candidate = nameCandidates[0];
        if (!memberHasPhone(member) || !memberHasPhone(candidate.member)) {
          matchedRow = candidate;
        }
      }
    }

    if (matchedRow) {
      usedRemoteRowNumbers.add(matchedRow.rowNumber);
      const remote = matchedRow.member;
      const nameChanged = member.name.trim() !== remote.name.trim();
      const phoneChanged =
        colMap.phoneIdx !== -1 &&
        getNormalizedPhoneKeySet(member) !== getNormalizedPhoneKeySet(remote);
      const genderChanged =
        colMap.genderIdx !== -1 && member.gender !== remote.gender;
      const birthChanged =
        (colMap.birthDateIdx !== -1 || (colMap.dayIdx !== -1 && colMap.monthIdx !== -1)) &&
        (normalizeBirthDate(member.birthDate) ?? '') !==
          (normalizeBirthDate(remote.birthDate) ?? '');
      const notesChanged =
        colMap.notesIdx !== -1 &&
        (member.notes?.trim() ?? '') !== (remote.notes?.trim() ?? '');
      const idNeedsBackfill =
        colMap.idIdx !== -1 && !(matchedRow.rawCells[colMap.idIdx] ?? '').trim();

      if (
        nameChanged ||
        phoneChanged ||
        genderChanged ||
        birthChanged ||
        notesChanged ||
        idNeedsBackfill
      ) {
        rowsToUpdate.push({
          rowNumber: matchedRow.rowNumber,
          memberName: member.name,
          values: buildSheetRowValues(
            member,
            headers.length,
            colMap,
            preferEnglishGender,
            matchedRow.rawCells,
            remote
          ),
        });
      }
    } else {
      rowsToAppend.push({
        memberName: member.name,
        values: buildSheetRowValues(
          member,
          headers.length,
          colMap,
          preferEnglishGender
        ),
      });
    }
  }

  return {
    spreadsheetId,
    spreadsheetTitle,
    sheetTitle,
    isEmptySheet,
    headers,
    mergedMembers,
    remoteMemberCount: remoteMembers.length,
    addedToLocalCount,
    updatedInLocalCount,
    rowsToUpdate,
    rowsToAppend,
  };
}

export async function executeGoogleSheetSyncPlan(
  plan: GoogleSheetSyncPlan,
  accessToken: string
): Promise<void> {
  const quotedTitle = quoteSheetTitle(plan.sheetTitle);
  const endCol = columnIndexToA1(Math.max(0, plan.headers.length - 1));

  if (plan.isEmptySheet) {
    const headerRange = `${quotedTitle}!A1:${endCol}1`;
    await googleSheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        plan.spreadsheetId
      )}/values/${encodeURIComponent(headerRange)}?valueInputOption=RAW`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({
          range: headerRange,
          majorDimension: 'ROWS',
          values: [plan.headers],
        }),
      }
    );
  }

  if (plan.rowsToUpdate.length > 0) {
    await googleSheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        plan.spreadsheetId
      )}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: plan.rowsToUpdate.map((row) => ({
            range: `${quotedTitle}!A${row.rowNumber}:${endCol}${row.rowNumber}`,
            majorDimension: 'ROWS',
            values: [row.values],
          })),
        }),
      }
    );
  }

  if (plan.rowsToAppend.length > 0) {
    await googleSheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        plan.spreadsheetId
      )}/values/${encodeURIComponent(quotedTitle)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          majorDimension: 'ROWS',
          values: plan.rowsToAppend.map((row) => row.values),
        }),
      }
    );
  }
}
