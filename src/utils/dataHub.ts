/**
 * GodClub Data Hub — unified backup / restore / share.
 *
 * Detects payload kind, builds professional packages, keeps local auto-snapshots,
 * and produces human-readable restore previews.
 */

import type {
  AppPreferences,
  CafeMember,
  CafeMenuItem,
  CafeOrderColumn,
  HomeLobbyPlayer,
  RoleBankItem,
  Scenario,
} from '../types/game';
import {
  buildFullCafeBackupPayload,
  type FullCafeBackupData,
  type FullCafeBackupPayload,
  mergeFullCafeBackupWithReport,
  parseFullCafeBackup,
  serializeFullCafeBackup,
} from './fullCafeBackup';
import { saveTextFile } from './mobileFiles';
import { toPersianDigits } from './persian';
import { tryParseQrToken } from './backupQr';

const RN_PREFIX = 'RN2:';

export type DataPackageKind =
  | 'full-cafe-backup'
  | 'members-backup'
  | 'scenario-share'
  | 'unknown';

export type DetectedPackage = {
  kind: DataPackageKind;
  label: string;
  summary: string[];
  raw: string;
  full?: FullCafeBackupPayload;
  memberCount?: number;
  scenarioCount?: number;
};

export type HubSnapshotMeta = {
  id: string;
  savedAt: number;
  label: string;
  members: number;
  scenarios: number;
  bytes: number;
};

const SNAPSHOTS_KEY = 'godclub_auto_snapshots_v1';
const MAX_SNAPSHOTS = 5;

function safeJsonParse(raw: string): unknown | null {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Detect clipboard/file content kind for one smart import entrypoint. */
export function detectDataPackage(rawText: string): DetectedPackage {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { kind: 'unknown', label: 'خالی', summary: ['متن خالی است'], raw: trimmed };
  }

  if (trimmed.startsWith(RN_PREFIX) || trimmed.startsWith('RN1:') || trimmed.startsWith('RN2:')) {
    return {
      kind: 'scenario-share',
      label: 'کد اشتراک سناریو',
      summary: ['کد فشرده سناریو تشخیص داده شد', 'از صفحه سناریوها → درون‌ریزی استفاده کنید'],
      raw: trimmed,
      scenarioCount: 1,
    };
  }

  const qr = tryParseQrToken(trimmed);
  if (qr) {
    if (qr.kind === 'members') {
      return {
        kind: 'members-backup',
        label: 'QR / توکن فشرده اعضا',
        summary: ['توکن QR اعضای باشگاه'],
        raw: qr.json,
        memberCount: (() => {
          try {
            const body = JSON.parse(qr.json) as { m?: unknown[] };
            return Array.isArray(body.m) ? body.m.length : 0;
          } catch {
            return 0;
          }
        })(),
      };
    }
    // full compact
    try {
      const full = parseFullCafeBackupLenient(qr.json);
      return {
        kind: 'full-cafe-backup',
        label: 'QR / توکن بکاپ کامل',
        summary: [
          `${toPersianDigits(full.data.scenarios?.length ?? 0)} سناریو`,
          `${toPersianDigits(full.data.cafeMembers?.length ?? 0)} عضو`,
        ],
        raw: qr.json,
        full,
        memberCount: full.data.cafeMembers?.length ?? 0,
        scenarioCount: full.data.scenarios?.length ?? 0,
      };
    } catch {
      return {
        kind: 'unknown',
        label: 'توکن QR نامعتبر',
        summary: ['توکن QR قابل خواندن نبود'],
        raw: trimmed,
      };
    }
  }

  const parsed = safeJsonParse(trimmed);
  if (!parsed || typeof parsed !== 'object') {
    return {
      kind: 'unknown',
      label: 'ناشناخته',
      summary: ['فرمت JSON یا کد اشتراک معتبر نیست'],
      raw: trimmed,
    };
  }

  const root = parsed as Record<string, unknown>;
  const data =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root;

  const type = typeof root.type === 'string' ? root.type : '';
  const members = Array.isArray(data.cafeMembers)
    ? data.cafeMembers
    : Array.isArray(data.members)
    ? data.members
    : null;
  const scenarios = Array.isArray(data.scenarios) ? data.scenarios : null;

  // Members-only package
  if (
    type === 'cafe-members-backup' ||
    (members && !scenarios && !data.preferences && type !== 'full-cafe-backup')
  ) {
    const n = members?.length ?? 0;
    return {
      kind: 'members-backup',
      label: 'پشتیبان اعضا',
      summary: [`${toPersianDigits(n)} عضو`, 'قابل ادغام یا جایگزینی'],
      raw: trimmed,
      memberCount: n,
    };
  }

  // Full / partial club backup
  if (
    type === 'full-cafe-backup' ||
    scenarios ||
    data.preferences ||
    (members && data.cafeOrderColumns)
  ) {
    try {
      const full = parseFullCafeBackupLenient(trimmed);
      const d = full.data;
      const summary = [
        `${toPersianDigits(d.scenarios?.length ?? 0)} سناریو`,
        `${toPersianDigits(d.cafeMembers?.length ?? 0)} عضو`,
        `${toPersianDigits(d.cafeMenu?.length ?? 0)} آیتم منو`,
        full.exportedAt ? `تاریخ: ${new Date(full.exportedAt).toLocaleString('fa-IR')}` : '',
      ].filter(Boolean);
      return {
        kind: 'full-cafe-backup',
        label: 'بکاپ کامل / باشگاه',
        summary,
        raw: trimmed,
        full,
        memberCount: d.cafeMembers?.length ?? 0,
        scenarioCount: d.scenarios?.length ?? 0,
      };
    } catch (err) {
      return {
        kind: 'unknown',
        label: 'بکاپ ناقص',
        summary: [err instanceof Error ? err.message : 'خطا در خواندن بکاپ'],
        raw: trimmed,
      };
    }
  }

  return {
    kind: 'unknown',
    label: 'ناشناخته',
    summary: ['ساختار پشتیبانی‌شده یافت نشد'],
    raw: trimmed,
  };
}

/**
 * Lenient full backup parse: scenarios may be empty if members/prefs present.
 * Wraps strict parser with a soft fallback.
 */
export function parseFullCafeBackupLenient(rawText: string): FullCafeBackupPayload {
  try {
    return parseFullCafeBackup(rawText);
  } catch (strictErr) {
    const trimmed = rawText.trim();
    const parsed = safeJsonParse(trimmed);
    if (!parsed || typeof parsed !== 'object') throw strictErr;
    const root = parsed as Record<string, unknown>;
    const rawData =
      root.data && typeof root.data === 'object'
        ? (root.data as Record<string, unknown>)
        : root;

    const scenarios = Array.isArray(rawData.scenarios)
      ? (rawData.scenarios as Scenario[])
      : [];
    const cafeMembers = Array.isArray(rawData.cafeMembers)
      ? (rawData.cafeMembers as CafeMember[])
      : [];
    const hasPrefs = rawData.preferences && typeof rawData.preferences === 'object';
    if (scenarios.length === 0 && cafeMembers.length === 0 && !hasPrefs) {
      throw strictErr;
    }

    // Minimal valid payload for merge/replace paths
    const data: FullCafeBackupData = {
      scenarios,
      customBankRoles: Array.isArray(rawData.customBankRoles)
        ? (rawData.customBankRoles as RoleBankItem[])
        : [],
      cafeMembers,
      cafeOrderColumns: Array.isArray(rawData.cafeOrderColumns)
        ? (rawData.cafeOrderColumns as CafeOrderColumn[])
        : [],
      cafeMenu: Array.isArray(rawData.cafeMenu)
        ? (rawData.cafeMenu as CafeMenuItem[])
        : [],
      homeLobbyPlayers: Array.isArray(rawData.homeLobbyPlayers)
        ? (rawData.homeLobbyPlayers as HomeLobbyPlayer[])
        : [],
      preferences: (hasPrefs
        ? rawData.preferences
        : {}) as AppPreferences,
    };

    return {
      app: 'GodClub',
      type: 'full-cafe-backup',
      version: typeof root.version === 'number' ? root.version : 2,
      exportedAt:
        typeof root.exportedAt === 'string'
          ? root.exportedAt
          : new Date().toISOString(),
      data,
    };
  }
}

export type BuildHubInput = Pick<
  FullCafeBackupData,
  | 'scenarios'
  | 'customBankRoles'
  | 'cafeMembers'
  | 'cafeOrderColumns'
  | 'cafeMenu'
  | 'homeLobbyPlayers'
  | 'preferences'
>;

/** Professional export with counts metadata (version 2). */
export function buildSmartBackupJson(input: BuildHubInput): string {
  const base = buildFullCafeBackupPayload(input);
  const enriched = {
    ...base,
    version: 2,
    meta: {
      members: input.cafeMembers?.length ?? 0,
      scenarios: input.scenarios?.length ?? 0,
      menuItems: input.cafeMenu?.length ?? 0,
      lobbySeats: input.homeLobbyPlayers?.length ?? 0,
      schemaHint: 'godclub-full-v2',
      interop: 'shareable',
      consumeModes: ['merge', 'replace'],
      appId: 'ir.dialogueclub.godclub',
    },
  };
  return JSON.stringify(enriched, null, 2);
}

export async function exportSmartBackup(input: BuildHubInput) {
  const json = buildSmartBackupJson(input);
  const datePart = new Date().toISOString().slice(0, 10);
  const timePart = new Date().toISOString().slice(11, 16).replace(':', '');
  return saveTextFile({
    filename: `GodClub-Backup-${datePart}-${timePart}.json`,
    content: json,
    mimeType: 'application/json;charset=utf-8',
    shareTitle: 'پشتیبان GodClub',
  });
}

/** Local rotating auto-snapshots (survives accidental wipe). */
export function listAutoSnapshots(): HubSnapshotMeta[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HubSnapshotMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAutoSnapshot(input: BuildHubInput, label = 'خودکار'): HubSnapshotMeta {
  const json = buildSmartBackupJson(input);
  const id = `snap_${Date.now()}`;
  const meta: HubSnapshotMeta = {
    id,
    savedAt: Date.now(),
    label,
    members: input.cafeMembers?.length ?? 0,
    scenarios: input.scenarios?.length ?? 0,
    bytes: json.length,
  };
  try {
    window.localStorage.setItem(`${SNAPSHOTS_KEY}:${id}`, json);
    const list = listAutoSnapshots().filter((s) => s.id !== id);
    list.unshift(meta);
    while (list.length > MAX_SNAPSHOTS) {
      const drop = list.pop();
      if (drop) window.localStorage.removeItem(`${SNAPSHOTS_KEY}:${drop.id}`);
    }
    window.localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(list));
  } catch {
    /* quota */
  }
  return meta;
}

export function loadAutoSnapshot(id: string): FullCafeBackupPayload | null {
  try {
    const raw = window.localStorage.getItem(`${SNAPSHOTS_KEY}:${id}`);
    if (!raw) return null;
    return parseFullCafeBackupLenient(raw);
  } catch {
    return null;
  }
}

export function formatSnapshotLabel(s: HubSnapshotMeta): string {
  const when = new Date(s.savedAt).toLocaleString('fa-IR');
  return `${s.label} · ${when} · ${toPersianDigits(s.members)} عضو · ${toPersianDigits(s.scenarios)} سناریو`;
}

export function previewMerge(
  current: FullCafeBackupData,
  incoming: FullCafeBackupData
) {
  return mergeFullCafeBackupWithReport(current, incoming);
}

const DAILY_SNAP_KEY = 'godclub_daily_snapshot_ymd';

function todayYmd(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** At most one automatic snapshot per calendar day (local). Manual snapshots still allowed. */
export function scheduleAutoSnapshot(input: BuildHubInput, label = 'روزانه'): void {
  try {
    const ymd = todayYmd();
    if (window.localStorage.getItem(DAILY_SNAP_KEY) === ymd) return;
  } catch {
    /* ignore */
  }
  // debounce only the write within the day-first change
  const existing = (scheduleAutoSnapshot as unknown as { _t?: ReturnType<typeof setTimeout> })._t;
  if (existing) clearTimeout(existing);
  (scheduleAutoSnapshot as unknown as { _t?: ReturnType<typeof setTimeout> })._t = setTimeout(() => {
    try {
      const ymd = todayYmd();
      if (window.localStorage.getItem(DAILY_SNAP_KEY) === ymd) return;
      saveAutoSnapshot(input, label);
      window.localStorage.setItem(DAILY_SNAP_KEY, ymd);
    } catch {
      /* ignore */
    }
  }, 4000);
}


/** Fetch a shared http(s) link and detect package (full backup, members, scenario). */
export async function importFromShareUrl(url: string): Promise<DetectedPackage> {
  const trimmed = (url || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return {
      kind: 'unknown',
      label: 'لینک نامعتبر',
      summary: ['لینک باید با http:// یا https:// شروع شود'],
      raw: '',
    };
  }
  let rawText = '';
  try {
    const res = await fetch(trimmed, { method: 'GET' });
    if (!res.ok) {
      return {
        kind: 'unknown',
        label: 'خطای دریافت',
        summary: [`HTTP ${res.status}`],
        raw: '',
      };
    }
    rawText = await res.text();
  } catch (err) {
    return {
      kind: 'unknown',
      label: 'خطای شبکه',
      summary: [err instanceof Error ? err.message : 'دریافت لینک ممکن نشد'],
      raw: '',
    };
  }
  return detectDataPackage(rawText);
}
