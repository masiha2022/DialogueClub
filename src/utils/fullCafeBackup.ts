import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import {
  AppPreferences,
  CafeColumnIconName,
  CafeMember,
  CafeOrderColumn,
  HomeLobbyPlayer,
  LastMoveCard,
  RoleBankItem,
  SavedRoster,
  Scenario,
} from '../types/game';
import { normalizeBirthDate } from './jalali';
import { generateLocalId, toPersianDigits } from './persian';
import {
  clampUiScale,
  createDefaultLobbySeats,
  createDefaultSeat,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_CAFE_ORDER_COLUMNS,
  DEFAULT_SEAT_COUNT,
  loadLastMoveCards,
  loadRosters,
} from './storage';

export interface FullCafeBackupData {
  scenarios: Scenario[];
  customBankRoles: RoleBankItem[];
  cafeMembers: CafeMember[];
  cafeOrderColumns: CafeOrderColumn[];
  homeLobbyPlayers: HomeLobbyPlayer[];
  preferences: AppPreferences;
  lastMoveCards?: LastMoveCard[];
  rosters?: SavedRoster[];
}

export interface FullCafeBackupPayload {
  app: 'Dialogue';
  type: 'full-cafe-backup';
  version: 1;
  exportedAt: string;
  data: FullCafeBackupData;
}

const VALID_CAFE_ICONS = new Set<CafeColumnIconName>([
  'coffee',
  'glass-water',
  'cup-soda',
  'utensils',
  'pizza',
  'sandwich',
  'cookie',
  'cake-slice',
  'soup',
  'ice-cream',
  'flame',
  'cigarette',
  'sparkles',
  'shopping-bag',
  'star',
  'package',
]);

export function buildFullCafeBackupPayload(
  input: Pick<
    FullCafeBackupData,
    | 'scenarios'
    | 'customBankRoles'
    | 'cafeMembers'
    | 'cafeOrderColumns'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
): FullCafeBackupPayload {
  return {
    app: 'Dialogue',
    type: 'full-cafe-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      scenarios: input.scenarios,
      customBankRoles: input.customBankRoles,
      cafeMembers: input.cafeMembers,
      cafeOrderColumns: input.cafeOrderColumns,
      homeLobbyPlayers: input.homeLobbyPlayers,
      preferences: input.preferences,
      lastMoveCards: loadLastMoveCards(),
      rosters: loadRosters(),
    },
  };
}

export function serializeFullCafeBackup(
  input: Pick<
    FullCafeBackupData,
    | 'scenarios'
    | 'customBankRoles'
    | 'cafeMembers'
    | 'cafeOrderColumns'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
): string {
  return JSON.stringify(buildFullCafeBackupPayload(input), null, 2);
}

export function downloadFullCafeBackup(
  input: Pick<
    FullCafeBackupData,
    | 'scenarios'
    | 'customBankRoles'
    | 'cafeMembers'
    | 'cafeOrderColumns'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
): void {
  const json = serializeFullCafeBackup(input);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dialogue-full-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseFullCafeBackup(rawText: string): FullCafeBackupPayload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('فایل یا متن بکاپ خالی است.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error('فرمت فایل بکاپ معتبر نیست (JSON نامعتبر).');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('ساختار فایل بکاپ معتبر نیست.');
  }

  const root = parsed as Record<string, unknown>;
  const rawData =
    root.data && typeof root.data === 'object'
      ? (root.data as Record<string, unknown>)
      : root;

  if (
    !Array.isArray(rawData.scenarios) &&
    !Array.isArray(rawData.cafeMembers) &&
    typeof rawData.preferences !== 'object'
  ) {
    throw new Error('این فایل شامل اطلاعات بکاپ کامل کافه دیالوگ نیست.');
  }

  const scenarios = Array.isArray(rawData.scenarios)
    ? (rawData.scenarios as Scenario[])
    : [];

  if (scenarios.length === 0) {
    throw new Error('لیست سناریوها در فایل بکاپ خالی یا نامعتبر است.');
  }

  const customBankRoles = Array.isArray(rawData.customBankRoles)
    ? (rawData.customBankRoles as RoleBankItem[])
    : [];

  const cafeMembers: CafeMember[] = Array.isArray(rawData.cafeMembers)
    ? rawData.cafeMembers
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m, idx) => ({
          id:
            typeof m.id === 'string' && m.id.trim()
              ? m.id.trim()
              : generateLocalId('member'),
          name: typeof m.name === 'string' && m.name.trim() ? m.name.trim() : `عضو ${toPersianDigits(idx + 1)}`,
          phone: typeof m.phone === 'string' ? m.phone.trim() : '',
          gender:
            m.gender === 'male' || m.gender === 'female' ? m.gender : undefined,
          birthDate: normalizeBirthDate(m.birthDate),
          avatarUrl:
            typeof m.avatarUrl === 'string' && m.avatarUrl.trim()
              ? m.avatarUrl.trim()
              : buildPortraitAvatarDataUrl(idx),
          notes:
            typeof m.notes === 'string' && m.notes.trim() ? m.notes.trim() : undefined,
          createdAt:
            typeof m.createdAt === 'number' && Number.isFinite(m.createdAt)
              ? m.createdAt
              : Date.now(),
        }))
    : [];

  const cafeOrderColumns: CafeOrderColumn[] =
    Array.isArray(rawData.cafeOrderColumns) && rawData.cafeOrderColumns.length === 4
      ? rawData.cafeOrderColumns.map((col, idx) => {
          const obj = (col && typeof col === 'object' ? col : {}) as Record<string, unknown>;
          const icon = obj.icon as CafeColumnIconName;
          return {
            id: typeof obj.id === 'string' ? obj.id : `col-${idx + 1}`,
            label:
              typeof obj.label === 'string' && obj.label.trim()
                ? obj.label.trim()
                : DEFAULT_CAFE_ORDER_COLUMNS[idx].label,
            icon: VALID_CAFE_ICONS.has(icon)
              ? icon
              : DEFAULT_CAFE_ORDER_COLUMNS[idx].icon,
          };
        })
      : DEFAULT_CAFE_ORDER_COLUMNS;

  let homeLobbyPlayers: HomeLobbyPlayer[] = Array.isArray(rawData.homeLobbyPlayers)
    ? rawData.homeLobbyPlayers
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p, idx) => {
          const rawName =
            typeof p.name === 'string' && p.name.trim()
              ? p.name.trim()
              : `سیت ${toPersianDigits(idx + 1)}`;
          const isPlaceholder =
            typeof p.isSeatPlaceholder === 'boolean'
              ? p.isSeatPlaceholder
              : !p.memberId && /^سیت\s+[۰-۹0-9]+$/.test(rawName);
          return {
            id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `seat-${idx + 1}`,
            memberId: typeof p.memberId === 'string' ? p.memberId : undefined,
            name: rawName,
            phone: typeof p.phone === 'string' ? p.phone : undefined,
            isSeatPlaceholder: isPlaceholder,
            checks:
              Array.isArray(p.checks) && p.checks.length === 4
                ? [
                    Boolean(p.checks[0]),
                    Boolean(p.checks[1]),
                    Boolean(p.checks[2]),
                    Boolean(p.checks[3]),
                  ]
                : [false, false, false, false],
          };
        })
    : createDefaultLobbySeats(DEFAULT_SEAT_COUNT);

  while (homeLobbyPlayers.length < DEFAULT_SEAT_COUNT) {
    homeLobbyPlayers.push(createDefaultSeat(homeLobbyPlayers.length));
  }

  const rawPrefs =
    rawData.preferences && typeof rawData.preferences === 'object'
      ? (rawData.preferences as Partial<AppPreferences>)
      : {};
  const preferences: AppPreferences = {
    ...DEFAULT_APP_PREFERENCES,
    ...rawPrefs,
    customNightTracks: Array.isArray(rawPrefs.customNightTracks)
      ? rawPrefs.customNightTracks
      : DEFAULT_APP_PREFERENCES.customNightTracks,
    customTimerPresets:
      Array.isArray(rawPrefs.customTimerPresets) && rawPrefs.customTimerPresets.length > 0
        ? rawPrefs.customTimerPresets
        : DEFAULT_APP_PREFERENCES.customTimerPresets,
    uiScale: clampUiScale(rawPrefs.uiScale),
  };

  const lastMoveCards = Array.isArray(rawData.lastMoveCards)
    ? (rawData.lastMoveCards as LastMoveCard[])
    : undefined;

  const rosters = Array.isArray(rawData.rosters)
    ? (rawData.rosters as SavedRoster[])
    : undefined;

  return {
    app: 'Dialogue',
    type: 'full-cafe-backup',
    version: 1,
    exportedAt:
      typeof root.exportedAt === 'string' ? root.exportedAt : new Date().toISOString(),
    data: {
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns,
      homeLobbyPlayers,
      preferences,
      lastMoveCards,
      rosters,
    },
  };
}
