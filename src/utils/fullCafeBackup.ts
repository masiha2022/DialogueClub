import { buildPortraitAvatarDataUrl } from '../data/defaultCafeMembers';
import {
  AppPreferences,
  CafeColumnIconName,
  CafeMember,
  CafeMenuItem,
  CafeOrderColumn,
  HomeLobbyPlayer,
  LastMoveCard,
  RoleBankItem,
  SavedRoster,
  Scenario,
} from '../types/game';
import { normalizeBirthDate } from './jalali';
import { saveTextFile } from './mobileFiles';
import {
  generateLocalId,
  getMemberPhones,
  syncMemberPhoneFields,
  toPersianDigits,
} from './persian';
import { sanitizeAlternateNames, sanitizeScenarioVariants } from './roleBank';
import {
  clampUiScale,
  createDefaultLobbySeats,
  createDefaultSeat,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_CAFE_ORDER_COLUMNS,
  DEFAULT_SEAT_COUNT,
  ensureUniqueSeatIds,
  loadLastMoveCards,
  loadRosters,
  normalizeCafeMenuItems,
  normalizeLastMoveCards,
  sanitizeMemberAccountBalance,
  sanitizeMemberAccountTransactions,
  sanitizeMenuOrdersRecord,
} from './storage';

export interface FullCafeBackupData {
  scenarios: Scenario[];
  customBankRoles: RoleBankItem[];
  cafeMembers: CafeMember[];
  cafeOrderColumns: CafeOrderColumn[];
  cafeMenu?: CafeMenuItem[];
  homeLobbyPlayers: HomeLobbyPlayer[];
  preferences: AppPreferences;
  lastMoveCards?: LastMoveCard[];
  rosters?: SavedRoster[];
}

export interface FullCafeBackupPayload {
  app: 'GodClub';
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
    | 'cafeMenu'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
): FullCafeBackupPayload {
  return {
    app: 'GodClub',
    type: 'full-cafe-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      scenarios: input.scenarios,
      customBankRoles: input.customBankRoles,
      cafeMembers: input.cafeMembers,
      cafeOrderColumns: input.cafeOrderColumns,
      ...(input.cafeMenu ? { cafeMenu: input.cafeMenu } : {}),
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
    | 'cafeMenu'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
): string {
  return JSON.stringify(buildFullCafeBackupPayload(input), null, 2);
}

export async function downloadFullCafeBackup(
  input: Pick<
    FullCafeBackupData,
    | 'scenarios'
    | 'customBankRoles'
    | 'cafeMembers'
    | 'cafeOrderColumns'
    | 'cafeMenu'
    | 'homeLobbyPlayers'
    | 'preferences'
  >
) {
  const json = serializeFullCafeBackup(input);
  const datePart = new Date().toISOString().slice(0, 10);
  return saveTextFile({
    filename: `godclub-full-backup-${datePart}.json`,
    content: json,
    mimeType: 'application/json;charset=utf-8',
    shareTitle: 'بکاپ کامل GodClub',
  });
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
    throw new Error('این فایل شامل اطلاعات بکاپ کامل GodClub نیست.');
  }

  const scenarios = Array.isArray(rawData.scenarios)
    ? (rawData.scenarios as Scenario[])
    : [];

  const hasMembers = Array.isArray(rawData.cafeMembers) && rawData.cafeMembers.length > 0;
  const hasPrefs = rawData.preferences && typeof rawData.preferences === 'object';
  if (scenarios.length === 0 && !hasMembers && !hasPrefs) {
    throw new Error('فایل بکاپ نه سناریو دارد، نه عضو، نه تنظیمات.');
  }

  const customBankRoles: RoleBankItem[] = Array.isArray(rawData.customBankRoles)
    ? (rawData.customBankRoles as RoleBankItem[])
        .filter((item) => Boolean(item && typeof item === 'object' && typeof item.name === 'string'))
        .map((item) => {
          const alternateNames = sanitizeAlternateNames(item.alternateNames, item.name);
          const scenarioVariants = sanitizeScenarioVariants(item.scenarioVariants);
          const counterpartRole =
            typeof item.counterpartRole === 'string' && item.counterpartRole.trim()
              ? item.counterpartRole.trim()
              : undefined;
          return {
            ...item,
            ...(counterpartRole ? { counterpartRole } : { counterpartRole: undefined }),
            ...(alternateNames.length > 0 ? { alternateNames } : { alternateNames: undefined }),
            ...(scenarioVariants.length > 0 ? { scenarioVariants } : { scenarioVariants: undefined }),
          };
        })
    : [];

  const cafeMembers: CafeMember[] = Array.isArray(rawData.cafeMembers)
    ? rawData.cafeMembers
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m, idx) => {
          const rawPhonesArray = Array.isArray(m.phones)
            ? m.phones.filter((p): p is string => typeof p === 'string')
            : typeof m.phones === 'string'
            ? [m.phones]
            : undefined;
          const syncedPhones = syncMemberPhoneFields(
            getMemberPhones({
              phone: typeof m.phone === 'string' ? m.phone : '',
              phones: rawPhonesArray,
            })
          );
          const accountBalance = sanitizeMemberAccountBalance(m.accountBalance);
          const accountTransactions = sanitizeMemberAccountTransactions(m.accountTransactions);
          return {
            id:
              typeof m.id === 'string' && m.id.trim()
                ? m.id.trim()
                : generateLocalId('member'),
            name:
              typeof m.name === 'string' && m.name.trim()
                ? m.name.trim()
                : `عضو ${toPersianDigits(idx + 1)}`,
            phone: syncedPhones.phone,
            ...(syncedPhones.phones ? { phones: syncedPhones.phones } : {}),
            gender:
              m.gender === 'male' || m.gender === 'female' ? m.gender : undefined,
            birthDate: normalizeBirthDate(m.birthDate),
            avatarUrl:
              typeof m.avatarUrl === 'string' && m.avatarUrl.trim()
                ? m.avatarUrl.trim()
                : buildPortraitAvatarDataUrl(idx),
            notes:
              typeof m.notes === 'string' && m.notes.trim() ? m.notes.trim() : undefined,
            ...(accountBalance !== undefined ? { accountBalance } : {}),
            ...(accountTransactions ? { accountTransactions } : {}),
            createdAt:
              typeof m.createdAt === 'number' && Number.isFinite(m.createdAt)
                ? m.createdAt
                : Date.now(),
          };
        })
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

  const cafeMenu: CafeMenuItem[] | undefined = Array.isArray(rawData.cafeMenu)
    ? normalizeCafeMenuItems(rawData.cafeMenu)
    : undefined;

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
            menuOrders: sanitizeMenuOrdersRecord(p.menuOrders),
          };
        })
    : createDefaultLobbySeats(DEFAULT_SEAT_COUNT);

  while (homeLobbyPlayers.length < DEFAULT_SEAT_COUNT) {
    homeLobbyPlayers.push(createDefaultSeat(homeLobbyPlayers.length, true));
  }
  homeLobbyPlayers = ensureUniqueSeatIds(homeLobbyPlayers);

  const cafeMemberById = new Map(cafeMembers.map((m) => [m.id, m]));
  homeLobbyPlayers = homeLobbyPlayers.map((p) => {
    if (p.isSeatPlaceholder || !p.memberId) return p;
    const match = cafeMemberById.get(p.memberId);
    return match
      ? { ...p, name: match.name, phone: match.phone }
      : { ...p, memberId: undefined };
  });

  const rawPrefsObj =
    rawData.preferences && typeof rawData.preferences === 'object'
      ? { ...(rawData.preferences as Record<string, unknown>) }
      : {};
  delete rawPrefsObj.homeBackdropId;
  delete rawPrefsObj.homeBackdropCustomDataUrl;
  const rawPrefs = rawPrefsObj as Partial<AppPreferences>;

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
    memberContactMethod:
      rawPrefs.memberContactMethod === 'bale' ||
      rawPrefs.memberContactMethod === 'telegram' ||
      rawPrefs.memberContactMethod === 'whatsapp' ||
      rawPrefs.memberContactMethod === 'phone'
        ? rawPrefs.memberContactMethod
        : DEFAULT_APP_PREFERENCES.memberContactMethod,
    membersViewMode:
      rawPrefs.membersViewMode === 'minimal' ? 'minimal' : 'detailed',
    baristaPhone:
      typeof rawPrefs.baristaPhone === 'string' ? rawPrefs.baristaPhone.trim() : '',
    baristaMessageMethod:
      rawPrefs.baristaMessageMethod === 'bale' ||
      rawPrefs.baristaMessageMethod === 'telegram' ||
      rawPrefs.baristaMessageMethod === 'whatsapp' ||
      rawPrefs.baristaMessageMethod === 'sms'
        ? rawPrefs.baristaMessageMethod
        : DEFAULT_APP_PREFERENCES.baristaMessageMethod,
    cardDistributionMethod:
      rawPrefs.cardDistributionMethod === 'bale' ||
      rawPrefs.cardDistributionMethod === 'telegram' ||
      rawPrefs.cardDistributionMethod === 'whatsapp' ||
      rawPrefs.cardDistributionMethod === 'sms'
        ? rawPrefs.cardDistributionMethod
        : DEFAULT_APP_PREFERENCES.cardDistributionMethod,
    gameEntryUnitFee:
      typeof rawPrefs.gameEntryUnitFee === 'number' && Number.isFinite(rawPrefs.gameEntryUnitFee)
        ? Math.max(0, Math.round(rawPrefs.gameEntryUnitFee))
        : DEFAULT_APP_PREFERENCES.gameEntryUnitFee,
    cafeBankEnabled:
      typeof rawPrefs.cafeBankEnabled === 'boolean'
        ? rawPrefs.cafeBankEnabled
        : DEFAULT_APP_PREFERENCES.cafeBankEnabled,
    cafeBankDisabledForWomen:
      typeof rawPrefs.cafeBankDisabledForWomen === 'boolean'
        ? rawPrefs.cafeBankDisabledForWomen
        : DEFAULT_APP_PREFERENCES.cafeBankDisabledForWomen,
    cafeBankAmount:
      typeof rawPrefs.cafeBankAmount === 'number' && Number.isFinite(rawPrefs.cafeBankAmount)
        ? Math.max(0, Math.round(rawPrefs.cafeBankAmount))
        : DEFAULT_APP_PREFERENCES.cafeBankAmount,
    membersSyncUrl:
      typeof rawPrefs.membersSyncUrl === 'string' &&
      /^https?:\/\//i.test(rawPrefs.membersSyncUrl.trim())
        ? rawPrefs.membersSyncUrl.trim()
        : '',
    membersExportSlug:
      typeof rawPrefs.membersExportSlug === 'string' &&
      /^[A-Za-z0-9_-]{3,64}$/.test(rawPrefs.membersExportSlug.trim())
        ? rawPrefs.membersExportSlug.trim()
        : '',
    membersExportFormat:
      rawPrefs.membersExportFormat === 'json' ? 'json' : 'csv',
  };

  const lastMoveCards = Array.isArray(rawData.lastMoveCards)
    ? normalizeLastMoveCards(rawData.lastMoveCards)
    : undefined;

  const rosters: SavedRoster[] | undefined = Array.isArray(rawData.rosters)
    ? rawData.rosters
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r, idx) => {
          const players = Array.isArray(r.players)
            ? r.players
                .filter((name): name is string => typeof name === 'string')
                .map((name) => name.trim())
                .filter(Boolean)
            : [];
          const memberIds = Array.isArray(r.memberIds)
            ? r.memberIds.filter((id): id is string => typeof id === 'string')
            : undefined;
          return {
            id:
              typeof r.id === 'string' && r.id.trim()
                ? r.id.trim()
                : generateLocalId('roster'),
            name:
              typeof r.name === 'string' && r.name.trim()
                ? r.name.trim()
                : `لیست ${toPersianDigits(idx + 1)}`,
            players,
            ...(memberIds && memberIds.length > 0 ? { memberIds } : {}),
            updatedAt:
              typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt)
                ? r.updatedAt
                : Date.now(),
          };
        })
        .filter((r) => r.players.length > 0)
    : undefined;

  return {
    app: 'GodClub',
    type: 'full-cafe-backup',
    version: 1,
    exportedAt:
      typeof root.exportedAt === 'string' ? root.exportedAt : new Date().toISOString(),
    data: {
      scenarios,
      customBankRoles,
      cafeMembers,
      cafeOrderColumns,
      ...(cafeMenu ? { cafeMenu } : {}),
      homeLobbyPlayers,
      preferences,
      lastMoveCards,
      rosters,
    },
  };
}


/** گزارش ادغام بکاپ با دادهٔ فعلی */
export interface CafeBackupMergeReport {
  membersAdded: number;
  membersUpdated: number;
  membersUnchanged: number;
  membersConflict: number;
  scenariosAdded: number;
  scenariosUpdated: number;
  menuItemsIncoming: number;
  columnsIncoming: number;
  conflictMemberIds: string[];
  notes: string[];
}

export interface CafeBackupMergeResult {
  data: FullCafeBackupData;
  report: CafeBackupMergeReport;
}

function memberKey(m: { id?: string; phones?: string[]; name?: string }): string {
  if (m.id) return `id:${m.id}`;
  const phone = (m.phones && m.phones[0]) || '';
  if (phone) return `phone:${phone}`;
  return `name:${(m.name || '').trim()}`;
}

/**
 * ادغام بکاپ وارداتی با وضعیت فعلی.
 * در تعارض فیلدهای primitive، مقدار «تازه‌تر» از روی updatedAt/exportedAt یا اولویت incoming انتخاب می‌شود.
 * conflict = هر دو طرف داده دارند ولی مقادیر کلیدی فرق دارد.
 */
export function mergeFullCafeBackupWithReport(
  current: FullCafeBackupData,
  incoming: FullCafeBackupData,
  options?: { preferIncomingOnConflict?: boolean }
): CafeBackupMergeResult {
  const preferIncoming = options?.preferIncomingOnConflict !== false;
  const notes: string[] = [];
  const conflictMemberIds: string[] = [];

  const curMembers = Array.isArray(current.cafeMembers) ? current.cafeMembers : [];
  const incMembers = Array.isArray(incoming.cafeMembers) ? incoming.cafeMembers : [];
  const map = new Map<string, (typeof curMembers)[number]>();
  for (const m of curMembers) map.set(memberKey(m), m);

  let membersAdded = 0;
  let membersUpdated = 0;
  let membersUnchanged = 0;
  let membersConflict = 0;

  for (const inc of incMembers) {
    const key = memberKey(inc);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, inc);
      membersAdded += 1;
      continue;
    }
    const prevBal = (prev as { accountBalance?: number }).accountBalance;
    const incBal = (inc as { accountBalance?: number }).accountBalance;
    const nameChanged = (prev.name || '') !== (inc.name || '');
    const balanceChanged =
      typeof prevBal === 'number' && typeof incBal === 'number' && prevBal !== incBal;
    if (nameChanged || balanceChanged) {
      membersConflict += 1;
      if (prev.id) conflictMemberIds.push(String(prev.id));
      map.set(key, preferIncoming ? { ...prev, ...inc } : { ...inc, ...prev });
      membersUpdated += 1;
    } else {
      const merged = preferIncoming ? { ...prev, ...inc } : { ...inc, ...prev };
      const same = JSON.stringify(prev) === JSON.stringify(merged);
      if (same) membersUnchanged += 1;
      else {
        map.set(key, merged);
        membersUpdated += 1;
      }
    }
  }

  const curScenarios = Array.isArray(current.scenarios) ? current.scenarios : [];
  const incScenarios = Array.isArray(incoming.scenarios) ? incoming.scenarios : [];
  const scenMap = new Map<string, (typeof curScenarios)[number]>();
  for (const s of curScenarios) scenMap.set(String(s.id || s.name), s);
  let scenariosAdded = 0;
  let scenariosUpdated = 0;
  for (const s of incScenarios) {
    const key = String(s.id || s.name);
    if (!scenMap.has(key)) {
      scenMap.set(key, s);
      scenariosAdded += 1;
    } else {
      scenMap.set(key, preferIncoming ? { ...scenMap.get(key)!, ...s } : { ...s, ...scenMap.get(key)! });
      scenariosUpdated += 1;
    }
  }

  if (membersConflict > 0) {
    notes.push(`${membersConflict} عضو با دادهٔ متفاوت در دو طرف بودند و ادغام شدند.`);
  }
  if (membersAdded > 0) notes.push(`${membersAdded} عضو جدید اضافه شد.`);
  if (scenariosAdded > 0) notes.push(`${scenariosAdded} سناریوی جدید اضافه شد.`);

  const data: FullCafeBackupData = {
    ...current,
    cafeMembers: Array.from(map.values()),
    scenarios: Array.from(scenMap.values()),
    cafeOrderColumns: preferIncoming
      ? incoming.cafeOrderColumns?.length
        ? incoming.cafeOrderColumns
        : current.cafeOrderColumns
      : current.cafeOrderColumns?.length
        ? current.cafeOrderColumns
        : incoming.cafeOrderColumns,
    cafeMenu: preferIncoming
      ? incoming.cafeMenu?.length
        ? incoming.cafeMenu
        : current.cafeMenu
      : current.cafeMenu?.length
        ? current.cafeMenu
        : incoming.cafeMenu,
    customBankRoles: preferIncoming
      ? incoming.customBankRoles?.length
        ? incoming.customBankRoles
        : current.customBankRoles
      : current.customBankRoles?.length
        ? current.customBankRoles
        : incoming.customBankRoles,
    homeLobbyPlayers: preferIncoming
      ? incoming.homeLobbyPlayers?.length
        ? incoming.homeLobbyPlayers
        : current.homeLobbyPlayers
      : current.homeLobbyPlayers,
    preferences: preferIncoming
      ? { ...current.preferences, ...incoming.preferences }
      : { ...incoming.preferences, ...current.preferences },
    lastMoveCards: preferIncoming
      ? incoming.lastMoveCards ?? current.lastMoveCards
      : current.lastMoveCards ?? incoming.lastMoveCards,
    rosters: preferIncoming
      ? incoming.rosters ?? current.rosters
      : current.rosters ?? incoming.rosters,
  };

  return {
    data,
    report: {
      membersAdded,
      membersUpdated,
      membersUnchanged,
      membersConflict,
      scenariosAdded,
      scenariosUpdated,
      menuItemsIncoming: incoming.cafeMenu?.length ?? 0,
      columnsIncoming: incoming.cafeOrderColumns?.length ?? 0,
      conflictMemberIds,
      notes,
    },
  };
}

export function formatCafeBackupMergeReport(report: CafeBackupMergeReport): string {
  const lines = [
    `اعضای جدید: ${report.membersAdded}`,
    `اعضای به‌روزشده: ${report.membersUpdated}`,
    `بدون تغییر: ${report.membersUnchanged}`,
    `تعارض: ${report.membersConflict}`,
    `سناریوی جدید: ${report.scenariosAdded}`,
    `سناریوی به‌روز: ${report.scenariosUpdated}`,
    ...report.notes,
  ];
  return lines.join(' | ');
}
