import { idbGet, idbSet } from './idbKV';
import { DEFAULT_CAFE_MEMBERS } from '../data/defaultCafeMembers';
import { DEFAULT_CAFE_MENU } from '../data/defaultCafeMenu';
import { DEFAULT_SCENARIOS } from '../data/defaultScenarios';
import { DEFAULT_LAST_MOVE_CARDS, DEFAULT_ROSTERS } from '../data/lastMoveCards';
import {
  ActiveGameSession,
  AppPreferences,
  CafeColumnIconName,
  CafeMember,
  CafeMenuCategory,
  CafeMenuItem,
  CafeOrderColumn,
  HomeLobbyPlayer,
  LastMoveCard,
  MemberAccountTransaction,
  ModeratorMatchState,
  RevealMode,
  RoleBankItem,
  SavedRoster,
  Scenario,
} from '../types/game';
import { normalizeBirthDate } from './jalali';
import {
  generateLocalId,
  getMemberPhones,
  syncMemberPhoneFields,
  toPersianDigits,
} from './persian';
import { sanitizeAlternateNames, sanitizeScenarioVariants } from './roleBank';
import { debouncedSave } from './debouncedSave';
import { pruneTransactionsByAge, TX_RETENTION_MS } from './cafeBankLogic';

const STORAGE_KEY_V2 = 'ravi_naghsh_scenarios_v2';
const LEGACY_STORAGE_KEY_V1 = 'ravi_naghsh_scenarios_v1';
const ROSTERS_KEY = 'ravi_naghsh_rosters_v1';
const LAST_MOVE_KEY = 'ravi_naghsh_last_move_v1';
const REVEAL_MODE_KEY = 'ravi_naghsh_reveal_mode_v1';
const ACTIVE_SESSION_KEY = 'ravi_naghsh_active_session_v1';
const MOD_STATE_KEY = 'ravi_naghsh_mod_state_v1';
const PREFS_KEY = 'ravi_naghsh_prefs_v1';
const SCHEMA_VERSION_KEY = 'godclub_storage_schema_v';
/** Bump when prefs/members shape changes (migrations run once). */
export const STORAGE_SCHEMA_VERSION = 3;

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  nightTrackId: 'custom',
  nightCustomTrackName: '',
  customNightTracks: [],
  nightVolume: 0.65,
  alarmSoundId: 'bell',
  alarmCustomName: '',
  lastWordsSoundId: 'bell',
  lastWordsCustomName: '',
  revealSoundId: 'whoosh',
  themeMode: 'dark',
  hapticFeedbackEnabled: false,
  vibrateOnTimerEnd: false,
  warningCountdownSeconds: 10,
  defaultSpeechSeconds: 30,
  challengeSeconds: 20,
  defenseSeconds: 60,
  customTimerPresets: [15, 30, 60],
  revealMode: 'tap',
  holdRevealMs: 650,
  autoHideAfterSeconds: 0,
  showRoleTeamBadgeOnReveal: false,
  largeRevealFont: false,
  defenseVoteFormula: 'half',
  sniperPenaltyOnCitizen: true,
  cardVisualTheme: 'auto',
  uiScale: 100,
  memberContactMethod: 'phone',
  membersViewMode: 'detailed',
  baristaPhone: '',
  baristaMessageMethod: 'sms',
  cardDistributionMethod: 'sms',
  gameEntryUnitFee: 5000,
  gameEntryFee10: 5000,
  gameEntryFee12: 6000,
  gameEntryFee15: 7500,
  cafeBankEnabled: true,
  cafeBankDisabledForWomen: false,
  cafeBankAmount: 50000,
  cashierSettleImmediately: false,
  membersSyncUrl: '',
  membersExportSlug: '',
  membersExportFormat: 'csv',
};

export const MIN_UI_SCALE = 75;
export const MAX_UI_SCALE = 125;
export const UI_SCALE_STEP = 5;

export function clampUiScale(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_APP_PREFERENCES.uiScale;
  }
  const snapped = Math.round(value / UI_SCALE_STEP) * UI_SCALE_STEP;
  return Math.min(MAX_UI_SCALE, Math.max(MIN_UI_SCALE, snapped));
}

const VALID_ALARM_SOUNDS = new Set<AppPreferences['alarmSoundId']>([
  'bell',
  'siren',
  'gong',
  'chime',
  'double-beep',
  'custom',
]);

const LEGACY_TIMER_PRESETS = [20, 30, 45, 60, 90];

export function loadAppPreferences(): AppPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_APP_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    const hasLegacyPresets =
      Array.isArray(parsed.customTimerPresets) &&
      parsed.customTimerPresets.length === LEGACY_TIMER_PRESETS.length &&
      parsed.customTimerPresets.every((v, i) => v === LEGACY_TIMER_PRESETS[i]);
    const customTracks = Array.isArray(parsed.customNightTracks) ? parsed.customNightTracks : [];
    const savedTrackId = parsed.nightTrackId;
    const isCustomTrackId =
      savedTrackId === 'custom' ||
      (typeof savedTrackId === 'string' && savedTrackId.startsWith('custom:'));
    const resolvedNightTrackId = isCustomTrackId
      ? savedTrackId
      : customTracks.length > 0
      ? (`custom:${customTracks[0].id}` as const)
      : 'custom';
    const resolvedAlarmSoundId: AppPreferences['alarmSoundId'] =
      parsed.alarmSoundId === 'custom' && parsed.alarmCustomName
        ? 'custom'
        : 'bell';
    const resolvedLastWordsSoundId: AppPreferences['lastWordsSoundId'] =
      parsed.lastWordsSoundId === 'custom' && parsed.lastWordsCustomName
        ? 'custom'
        : 'bell';

    const sanitizedRaw = { ...(parsed as Record<string, unknown>) };
    delete sanitizedRaw.homeBackdropId;
    delete sanitizedRaw.homeBackdropCustomDataUrl;

    const unitFee =
      typeof parsed.gameEntryUnitFee === 'number' && Number.isFinite(parsed.gameEntryUnitFee)
        ? Math.max(0, Math.round(parsed.gameEntryUnitFee))
        : DEFAULT_APP_PREFERENCES.gameEntryUnitFee;
    const bankAmount =
      typeof parsed.cafeBankAmount === 'number' && Number.isFinite(parsed.cafeBankAmount)
        ? Math.max(0, Math.round(parsed.cafeBankAmount))
        : DEFAULT_APP_PREFERENCES.cafeBankAmount;

    return {
      ...DEFAULT_APP_PREFERENCES,
      ...(sanitizedRaw as Partial<AppPreferences>),
      nightTrackId: resolvedNightTrackId,
      customNightTracks: customTracks,
      alarmSoundId: resolvedAlarmSoundId,
      lastWordsSoundId: resolvedLastWordsSoundId,
      revealSoundId: parsed.revealSoundId ?? DEFAULT_APP_PREFERENCES.revealSoundId,
      hapticFeedbackEnabled: false,
      vibrateOnTimerEnd: false,
      defaultSpeechSeconds:
        hasLegacyPresets && parsed.defaultSpeechSeconds === 45
          ? DEFAULT_APP_PREFERENCES.defaultSpeechSeconds
          : parsed.defaultSpeechSeconds ?? DEFAULT_APP_PREFERENCES.defaultSpeechSeconds,
      customTimerPresets:
        Array.isArray(parsed.customTimerPresets) &&
        parsed.customTimerPresets.length > 0 &&
        !hasLegacyPresets
          ? parsed.customTimerPresets
          : DEFAULT_APP_PREFERENCES.customTimerPresets,
      cardVisualTheme: parsed.cardVisualTheme ?? DEFAULT_APP_PREFERENCES.cardVisualTheme,
      uiScale: clampUiScale(parsed.uiScale),
      memberContactMethod:
        parsed.memberContactMethod === 'bale' ||
        parsed.memberContactMethod === 'telegram' ||
        parsed.memberContactMethod === 'whatsapp' ||
        parsed.memberContactMethod === 'phone'
          ? parsed.memberContactMethod
          : DEFAULT_APP_PREFERENCES.memberContactMethod,
      membersViewMode:
        parsed.membersViewMode === 'minimal' ? 'minimal' : 'detailed',
      baristaPhone:
        typeof parsed.baristaPhone === 'string' ? parsed.baristaPhone.trim() : '',
      baristaMessageMethod:
        parsed.baristaMessageMethod === 'bale' ||
        parsed.baristaMessageMethod === 'telegram' ||
        parsed.baristaMessageMethod === 'whatsapp' ||
        parsed.baristaMessageMethod === 'sms'
          ? parsed.baristaMessageMethod
          : DEFAULT_APP_PREFERENCES.baristaMessageMethod,
      cardDistributionMethod:
        parsed.cardDistributionMethod === 'bale' ||
        parsed.cardDistributionMethod === 'telegram' ||
        parsed.cardDistributionMethod === 'whatsapp' ||
        parsed.cardDistributionMethod === 'sms'
          ? parsed.cardDistributionMethod
          : DEFAULT_APP_PREFERENCES.cardDistributionMethod,
      gameEntryUnitFee: unitFee,
      gameEntryFee10:
        typeof parsed.gameEntryFee10 === 'number' && Number.isFinite(parsed.gameEntryFee10)
          ? Math.max(0, Math.round(parsed.gameEntryFee10))
          : unitFee,
      gameEntryFee12:
        typeof parsed.gameEntryFee12 === 'number' && Number.isFinite(parsed.gameEntryFee12)
          ? Math.max(0, Math.round(parsed.gameEntryFee12))
          : Math.round(unitFee * 1.2),
      gameEntryFee15:
        typeof parsed.gameEntryFee15 === 'number' && Number.isFinite(parsed.gameEntryFee15)
          ? Math.max(0, Math.round(parsed.gameEntryFee15))
          : Math.round(unitFee * 1.5),
      cafeBankEnabled:
        typeof parsed.cafeBankEnabled === 'boolean'
          ? parsed.cafeBankEnabled
          : DEFAULT_APP_PREFERENCES.cafeBankEnabled,
      cafeBankDisabledForWomen:
        typeof parsed.cafeBankDisabledForWomen === 'boolean'
          ? parsed.cafeBankDisabledForWomen
          : DEFAULT_APP_PREFERENCES.cafeBankDisabledForWomen,
      cafeBankAmount: bankAmount,
      cashierSettleImmediately:
        typeof parsed.cashierSettleImmediately === 'boolean'
          ? parsed.cashierSettleImmediately
          : false,
      membersSyncUrl:
        typeof parsed.membersSyncUrl === 'string' &&
        /^https?:\/\//i.test(parsed.membersSyncUrl.trim())
          ? parsed.membersSyncUrl.trim()
          : '',
      membersExportSlug:
        typeof parsed.membersExportSlug === 'string' &&
        /^[A-Za-z0-9_-]{3,64}$/.test(parsed.membersExportSlug.trim())
          ? parsed.membersExportSlug.trim()
          : '',
      membersExportFormat:
        parsed.membersExportFormat === 'json' ? 'json' : 'csv',
    };
  } catch {
    return DEFAULT_APP_PREFERENCES;
  }
}

export function saveAppPreferences(prefs: AppPreferences): void {
  debouncedSave('prefs', () => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      window.localStorage.setItem(REVEAL_MODE_KEY, prefs.revealMode);
    } catch {
      // ignore
    }
  });
}

const REPORTED_ORDERS_KEY = 'godclub_reported_orders_v1';

export function loadReportedOrders(): Record<
  string,
  { checks: [boolean, boolean]; menuOrders?: Record<string, number> }
> | null {
  try {
    const raw = window.localStorage.getItem(REPORTED_ORDERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<
      string,
      { checks: [boolean, boolean]; menuOrders?: Record<string, number> }
    >;
  } catch {
    return null;
  }
}

export function saveReportedOrders(
  snapshot: Record<
    string,
    { checks: [boolean, boolean]; menuOrders?: Record<string, number> }
  > | null
): void {
  try {
    if (!snapshot) {
      window.localStorage.removeItem(REPORTED_ORDERS_KEY);
    } else {
      window.localStorage.setItem(REPORTED_ORDERS_KEY, JSON.stringify(snapshot));
    }
  } catch {
    // ignore
  }
}

/**
 * Loads saved scenarios from localStorage; seeds the full researched library on first launch.
 */
export function loadScenarios(): Scenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_V2);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
      if (legacyRaw) {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY_V1);
      }
      saveScenarios(DEFAULT_SCENARIOS);
      return DEFAULT_SCENARIOS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      saveScenarios(DEFAULT_SCENARIOS);
      return DEFAULT_SCENARIOS;
    }
    return parsed as Scenario[];
  } catch {
    return DEFAULT_SCENARIOS;
  }
}

export function saveScenarios(scenarios: Scenario[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(scenarios));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeDefaultLibrary(current: Scenario[]): Scenario[] {
  const existingIds = new Set(current.map((s) => s.id));
  const missingBuiltIns = DEFAULT_SCENARIOS.filter((s) => !existingIds.has(s.id));
  if (missingBuiltIns.length === 0) {
    const customOnes = current.filter((s) => !s.isBuiltIn);
    return [...DEFAULT_SCENARIOS, ...customOnes];
  }
  return [...current, ...missingBuiltIns];
}

// --- Saved Player Rosters (اکیپ‌ها) ---

export function loadRosters(): SavedRoster[] {
  try {
    const raw = window.localStorage.getItem(ROSTERS_KEY);
    if (!raw) {
      saveRosters(DEFAULT_ROSTERS);
      return DEFAULT_ROSTERS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ROSTERS;
    return parsed as SavedRoster[];
  } catch {
    return DEFAULT_ROSTERS;
  }
}

export function saveRosters(rosters: SavedRoster[]): void {
  try {
    window.localStorage.setItem(ROSTERS_KEY, JSON.stringify(rosters));
  } catch {
    // ignore
  }
}

// --- Last Move Cards (کارت‌های حرکت آخر) ---

export function normalizeLastMoveCards(raw: unknown): LastMoveCard[] {
  if (!Array.isArray(raw)) return DEFAULT_LAST_MOVE_CARDS;
  const seen = new Set<string>();
  const cards: LastMoveCard[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    if (!title) continue;
    const description =
      typeof obj.description === 'string' ? obj.description.trim() : '';
    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : generateLocalId('lm');
    while (seen.has(id)) {
      id = generateLocalId('lm');
    }
    seen.add(id);
    cards.push({
      id,
      title,
      description,
      enabled: obj.enabled !== false,
      isBuiltIn: Boolean(obj.isBuiltIn),
    });
  }
  return cards;
}

export function loadLastMoveCards(): LastMoveCard[] {
  try {
    const raw = window.localStorage.getItem(LAST_MOVE_KEY);
    if (!raw) {
      saveLastMoveCards(DEFAULT_LAST_MOVE_CARDS);
      return DEFAULT_LAST_MOVE_CARDS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_LAST_MOVE_CARDS;
    return normalizeLastMoveCards(parsed);
  } catch {
    return DEFAULT_LAST_MOVE_CARDS;
  }
}

export function saveLastMoveCards(cards: LastMoveCard[]): void {
  try {
    window.localStorage.setItem(LAST_MOVE_KEY, JSON.stringify(cards));
  } catch {
    // ignore
  }
}

// --- Reveal Security Mode Preference ---

export function loadRevealMode(): RevealMode {
  try {
    const raw = window.localStorage.getItem(REVEAL_MODE_KEY);
    return raw === 'hold' ? 'hold' : 'tap';
  } catch {
    return 'tap';
  }
}

export function saveRevealMode(mode: RevealMode): void {
  try {
    window.localStorage.setItem(REVEAL_MODE_KEY, mode);
  } catch {
    // ignore
  }
}

// --- Active Match Session & Moderator Board Persistence ---

export function loadActiveSession(): ActiveGameSession | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveGameSession;
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveGameSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(ACTIVE_SESSION_KEY);
      return;
    }
    window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function loadModeratorMatchState(): ModeratorMatchState | null {
  try {
    const raw = window.localStorage.getItem(MOD_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ModeratorMatchState;
  } catch {
    return null;
  }
}

export function saveModeratorMatchState(state: ModeratorMatchState | null): void {
  try {
    if (!state) {
      window.localStorage.removeItem(MOD_STATE_KEY);
      return;
    }
    window.localStorage.setItem(MOD_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

const GUIDE_BANNER_DISMISSED_KEY = 'ravi_naghsh_guide_dismissed_v1';

export function loadGuideDismissed(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveGuideDismissed(dismissed: boolean): void {
  try {
    if (dismissed) {
      window.localStorage.setItem(GUIDE_BANNER_DISMISSED_KEY, '1');
    } else {
      window.localStorage.removeItem(GUIDE_BANNER_DISMISSED_KEY);
    }
  } catch {
    // ignore
  }
}

const ROLE_BANK_KEY = 'ravi_naghsh_role_bank_v1';

export function loadCustomRoleBank(): RoleBankItem[] {
  try {
    const raw = window.localStorage.getItem(ROLE_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is RoleBankItem => Boolean(item && typeof item === 'object' && typeof item.name === 'string'))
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
      });
  } catch {
    return [];
  }
}

export function saveCustomRoleBank(items: RoleBankItem[]): void {
  try {
    window.localStorage.setItem(ROLE_BANK_KEY, JSON.stringify(items));
  } catch {
    // ignore quota errors gracefully
  }
}

const CAFE_MEMBERS_KEY = 'dialogue_cafe_members_v2';
const LEGACY_CAFE_MEMBERS_KEY = 'dialogue_cafe_members_v1';
const CAFE_ORDER_COLUMNS_KEY = 'dialogue_cafe_order_columns_v1';
const HOME_LOBBY_PLAYERS_KEY = 'dialogue_home_lobby_players_v2';
const LEGACY_HOME_LOBBY_PLAYERS_KEY = 'dialogue_home_lobby_players_v1';

export const DEFAULT_SEAT_COUNT = 10;

export function ensureUniqueSeatIds(seats: HomeLobbyPlayer[]): HomeLobbyPlayer[] {
  const seen = new Set<string>();
  let changed = false;
  const next = seats.map((seat) => {
    const trimmedId = typeof seat.id === 'string' ? seat.id.trim() : '';
    if (trimmedId && !seen.has(trimmedId)) {
      seen.add(trimmedId);
      if (trimmedId === seat.id) return seat;
      changed = true;
      return { ...seat, id: trimmedId };
    }
    changed = true;
    let freshId = generateLocalId('seat');
    while (seen.has(freshId)) {
      freshId = generateLocalId('seat');
    }
    seen.add(freshId);
    return { ...seat, id: freshId };
  });
  return changed ? next : seats;
}

export function createDefaultSeat(index: number, uniqueId = false): HomeLobbyPlayer {
  return {
    id: uniqueId ? generateLocalId('seat') : `seat-${index + 1}`,
    name: `سیت ${toPersianDigits(index + 1)}`,
    isSeatPlaceholder: true,
    checks: [false, false, false, false],
  };
}

export function createDefaultLobbySeats(count = DEFAULT_SEAT_COUNT): HomeLobbyPlayer[] {
  return Array.from({ length: count }, (_, idx) => createDefaultSeat(idx));
}

export const DEFAULT_CAFE_ORDER_COLUMNS: CafeOrderColumn[] = [
  { id: 'col-1', label: 'چای', icon: 'coffee' },
  { id: 'col-2', label: 'آب', icon: 'glass-water' },
  { id: 'col-3', label: 'غذا', icon: 'utensils' },
  { id: 'col-4', label: 'سایر', icon: 'sparkles' },
];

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

const DEFAULT_MEMBER_GENDER_BY_ID = new Map(
  DEFAULT_CAFE_MEMBERS.map((m) => [m.id, m.gender])
);

const DEFAULT_MEMBER_BIRTHDATE_BY_ID = new Map(
  DEFAULT_CAFE_MEMBERS.map((m) => [m.id, m.birthDate])
);

export function sanitizeMemberAccountTransactions(
  raw: unknown
): MemberAccountTransaction[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const cleaned: MemberAccountTransaction[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const amount =
      typeof obj.amount === 'number' && Number.isFinite(obj.amount)
        ? Math.round(obj.amount)
        : 0;
    if (amount === 0) continue;
    const type: MemberAccountTransaction['type'] =
      obj.type === 'payment' || obj.type === 'adjustment' || obj.type === 'charge'
        ? obj.type
        : amount > 0
        ? 'payment'
        : 'charge';
    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : generateLocalId('tx');
    if (seen.has(id)) continue;
    seen.add(id);
    cleaned.push({
      id,
      type,
      amount,
      ...(typeof obj.entryFee === 'number' && Number.isFinite(obj.entryFee)
        ? { entryFee: Math.max(0, Math.round(obj.entryFee)) }
        : {}),
      ...(typeof obj.cafeOrdersTotal === 'number' && Number.isFinite(obj.cafeOrdersTotal)
        ? { cafeOrdersTotal: Math.max(0, Math.round(obj.cafeOrdersTotal)) }
        : {}),
      ...(typeof obj.cafeBankFee === 'number' && Number.isFinite(obj.cafeBankFee)
        ? { cafeBankFee: Math.max(0, Math.round(obj.cafeBankFee)) }
        : {}),
      ...(typeof obj.cafeOrderDetail === 'string' && obj.cafeOrderDetail.trim()
        ? { cafeOrderDetail: obj.cafeOrderDetail.trim().slice(0, 200) }
        : {}),
      ...(typeof obj.playerCount === 'number' && Number.isFinite(obj.playerCount)
        ? { playerCount: Math.max(1, Math.round(obj.playerCount)) }
        : {}),
      note: typeof obj.note === 'string' ? obj.note.trim() : '',
      createdAt:
        typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
          ? obj.createdAt
          : Date.now(),
    });
  }
  if (cleaned.length === 0) return undefined;
  cleaned.sort((a, b) => b.createdAt - a.createdAt);
  // Keep ~72h for bank window math; hard cap 80 rows for profile render
  const now = Date.now();
  const aged = cleaned.filter((tx) => now - tx.createdAt <= TX_RETENTION_MS);
  const kept = (aged.length ? aged : cleaned).slice(0, 80);
  return kept.length ? kept : undefined;
}

export function sanitizeMemberAccountBalance(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  const rounded = Math.round(raw);
  return rounded === 0 ? undefined : rounded;
}

function normalizeLoadedCafeMembers(list: CafeMember[]): CafeMember[] {
  return list.map((m) => {
    const validGender =
      m.gender === 'male' || m.gender === 'female'
        ? m.gender
        : DEFAULT_MEMBER_GENDER_BY_ID.get(m.id);
    const validBirthDate =
      normalizeBirthDate(m.birthDate) ?? DEFAULT_MEMBER_BIRTHDATE_BY_ID.get(m.id);
    const syncedPhones = syncMemberPhoneFields(getMemberPhones(m));
    const accountTransactions = sanitizeMemberAccountTransactions(m.accountTransactions);
    const accountBalance = sanitizeMemberAccountBalance(m.accountBalance);
    return {
      ...m,
      phone: syncedPhones.phone,
      phones: syncedPhones.phones,
      ...(validGender ? { gender: validGender } : {}),
      ...(validBirthDate ? { birthDate: validBirthDate } : { birthDate: undefined }),
      ...(accountBalance !== undefined ? { accountBalance } : { accountBalance: undefined }),
      ...(accountTransactions ? { accountTransactions } : { accountTransactions: undefined }),
    };
  });
}

export function loadCafeMembers(): CafeMember[] {
  try {
    const raw = window.localStorage.getItem(CAFE_MEMBERS_KEY);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_CAFE_MEMBERS_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        window.localStorage.removeItem(LEGACY_CAFE_MEMBERS_KEY);
        if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
          const normalized = normalizeLoadedCafeMembers(legacyParsed as CafeMember[]);
          saveCafeMembers(normalized);
          return normalized;
        }
      }
      saveCafeMembers(DEFAULT_CAFE_MEMBERS);
      return DEFAULT_CAFE_MEMBERS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? normalizeLoadedCafeMembers(parsed as CafeMember[])
      : DEFAULT_CAFE_MEMBERS;
  } catch {
    return DEFAULT_CAFE_MEMBERS;
  }
}

export function saveCafeMembers(members: CafeMember[]): void {
  debouncedSave('cafeMembers', () => {
  try {
    window.localStorage.setItem(CAFE_MEMBERS_KEY, JSON.stringify(members));
  } catch {
    // ignore
  }
  });
}

export function loadCafeOrderColumns(): CafeOrderColumn[] {
  try {
    const raw = window.localStorage.getItem(CAFE_ORDER_COLUMNS_KEY);
    if (!raw) return DEFAULT_CAFE_ORDER_COLUMNS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 4) return DEFAULT_CAFE_ORDER_COLUMNS;
    return parsed.map((col, idx) => ({
      id: typeof col?.id === 'string' ? col.id : `col-${idx + 1}`,
      label:
        typeof col?.label === 'string' && col.label.trim()
          ? col.label
          : DEFAULT_CAFE_ORDER_COLUMNS[idx].label,
      icon: VALID_CAFE_ICONS.has(col?.icon)
        ? (col.icon as CafeColumnIconName)
        : DEFAULT_CAFE_ORDER_COLUMNS[idx].icon,
    }));
  } catch {
    return DEFAULT_CAFE_ORDER_COLUMNS;
  }
}

const CAFE_MENU_KEY = 'dialogue_cafe_menu_v1';
const VALID_CAFE_MENU_CATEGORIES = new Set<CafeMenuCategory>([
  'hot',
  'cold',
  'ice-cream',
  'hookah',
  'food',
]);

export function sanitizeMenuOrdersRecord(
  raw: unknown
): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const cleaned: Record<string, number> = {};
  let hasAny = false;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const qty = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0;
    if (k && qty > 0) {
      cleaned[k] = qty;
      hasAny = true;
    }
  }
  return hasAny ? cleaned : undefined;
}

export function normalizeCafeMenuItems(raw: unknown): CafeMenuItem[] {
  if (!Array.isArray(raw)) return DEFAULT_CAFE_MENU;
  const items: CafeMenuItem[] = [];
  const seenIds = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    if (!name) continue;
    const category = VALID_CAFE_MENU_CATEGORIES.has(obj.category as CafeMenuCategory)
      ? (obj.category as CafeMenuCategory)
      : 'hot';
    const rawPrice =
      typeof obj.price === 'number' && Number.isFinite(obj.price)
        ? Math.max(0, Math.round(obj.price))
        : 0;
    let id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim()
        : generateLocalId('menu');
    while (seenIds.has(id)) {
      id = generateLocalId('menu');
    }
    seenIds.add(id);
    items.push({ id, name, category, price: rawPrice });
  }
  return items;
}

const CAFE_MENU_QUICK_SEED_KEY = 'dialogue_cafe_menu_quick_seed_v1';

export function loadCafeMenu(): CafeMenuItem[] {
  try {
    const raw = window.localStorage.getItem(CAFE_MENU_KEY);
    if (!raw) {
      saveCafeMenu(DEFAULT_CAFE_MENU);
      window.localStorage.setItem(CAFE_MENU_QUICK_SEED_KEY, '1');
      return DEFAULT_CAFE_MENU;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_CAFE_MENU;
    let items = normalizeCafeMenuItems(parsed);

    if (window.localStorage.getItem(CAFE_MENU_QUICK_SEED_KEY) !== '1') {
      const hasTea = items.some(
        (i) => i.id === 'menu-hot-tea' || i.name.trim() === 'چای'
      );
      const hasWater = items.some(
        (i) => i.id === 'menu-cold-water' || i.name.trim() === 'آب'
      );
      const next = [...items];
      let changed = false;
      if (!hasTea) {
        const defaultTea = DEFAULT_CAFE_MENU.find((i) => i.id === 'menu-hot-tea');
        if (defaultTea) {
          next.unshift(defaultTea);
          changed = true;
        }
      }
      if (!hasWater) {
        const defaultWater = DEFAULT_CAFE_MENU.find((i) => i.id === 'menu-cold-water');
        if (defaultWater) {
          const firstColdIdx = next.findIndex((i) => i.category === 'cold');
          if (firstColdIdx >= 0) {
            next.splice(firstColdIdx, 0, defaultWater);
          } else {
            next.push(defaultWater);
          }
          changed = true;
        }
      }
      if (changed) {
        items = next;
        saveCafeMenu(items);
      }
      window.localStorage.setItem(CAFE_MENU_QUICK_SEED_KEY, '1');
    }

    return items;
  } catch {
    return DEFAULT_CAFE_MENU;
  }
}

export function saveCafeMenu(items: CafeMenuItem[]): void {
  debouncedSave('cafeMenu', () => {
  try {
    window.localStorage.setItem(CAFE_MENU_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
  });
}

export function saveCafeOrderColumns(columns: CafeOrderColumn[]): void {
  try {
    window.localStorage.setItem(CAFE_ORDER_COLUMNS_KEY, JSON.stringify(columns));
  } catch {
    // ignore
  }
}

export function loadHomeLobbyPlayers(): HomeLobbyPlayer[] {
  try {
    let raw = window.localStorage.getItem(HOME_LOBBY_PLAYERS_KEY);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_HOME_LOBBY_PLAYERS_KEY);
      if (legacyRaw) {
        window.localStorage.removeItem(LEGACY_HOME_LOBBY_PLAYERS_KEY);
        raw = legacyRaw;
      }
    }
    if (!raw) {
      const defaults = createDefaultLobbySeats(DEFAULT_SEAT_COUNT);
      saveHomeLobbyPlayers(defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const defaults = createDefaultLobbySeats(DEFAULT_SEAT_COUNT);
      saveHomeLobbyPlayers(defaults);
      return defaults;
    }
    const normalized: HomeLobbyPlayer[] = parsed.map((p, idx) => {
      const rawName = typeof p?.name === 'string' && p.name.trim() ? p.name.trim() : `سیت ${toPersianDigits(idx + 1)}`;
      const isPlaceholder =
        typeof p?.isSeatPlaceholder === 'boolean'
          ? p.isSeatPlaceholder
          : !p?.memberId && /^سیت\s+[۰-۹0-9]+$/.test(rawName);
      return {
        id: typeof p?.id === 'string' ? p.id : `seat-${idx + 1}`,
        memberId: typeof p?.memberId === 'string' ? p.memberId : undefined,
        name: rawName,
        phone: typeof p?.phone === 'string' ? p.phone : undefined,
        isSeatPlaceholder: isPlaceholder,
        checks:
          Array.isArray(p?.checks) && p.checks.length === 4
            ? [Boolean(p.checks[0]), Boolean(p.checks[1]), Boolean(p.checks[2]), Boolean(p.checks[3])]
            : [false, false, false, false],
        menuOrders: sanitizeMenuOrdersRecord(p?.menuOrders),
      };
    });
    while (normalized.length < DEFAULT_SEAT_COUNT) {
      normalized.push(createDefaultSeat(normalized.length, true));
    }
    const deduped = ensureUniqueSeatIds(normalized);
    if (deduped !== normalized) {
      saveHomeLobbyPlayers(deduped);
    }
    return deduped;
  } catch {
    return createDefaultLobbySeats(DEFAULT_SEAT_COUNT);
  }
}

export function saveHomeLobbyPlayers(players: HomeLobbyPlayer[]): void {
  try {
    window.localStorage.setItem(HOME_LOBBY_PLAYERS_KEY, JSON.stringify(players));
  } catch {
    // ignore
  }
}


/** Prefer IndexedDB for large member lists (item 7). Sync localStorage still used by existing callers. */
export async function persistLargeJson(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  await idbSet(key, raw);
}

export async function readLargeJson<T>(key: string, fallback: T): Promise<T> {
  const raw = await idbGet(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}


/** Run once per schema bump (prefs fee tiers, tx retention, …). */
export function runStorageMigrations(): void {
  try {
    const raw = window.localStorage.getItem(SCHEMA_VERSION_KEY);
    const current = raw ? Number.parseInt(raw, 10) : 0;
    if (current >= STORAGE_SCHEMA_VERSION) return;

    if (current < 3) {
      const prefsRaw = window.localStorage.getItem(PREFS_KEY);
      if (prefsRaw) {
        try {
          const prefs = JSON.parse(prefsRaw) as Record<string, unknown>;
          const unit =
            typeof prefs.gameEntryUnitFee === 'number' ? prefs.gameEntryUnitFee : 5000;
          if (typeof prefs.gameEntryFee10 !== 'number') prefs.gameEntryFee10 = unit;
          if (typeof prefs.gameEntryFee12 !== 'number')
            prefs.gameEntryFee12 = Math.round(Number(unit) * 1.2);
          if (typeof prefs.gameEntryFee15 !== 'number')
            prefs.gameEntryFee15 = Math.round(Number(unit) * 1.5);
          window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
        } catch {
          /* ignore */
        }
      }
      const memRaw = window.localStorage.getItem(CAFE_MEMBERS_KEY);
      if (memRaw) {
        try {
          const list = JSON.parse(memRaw) as CafeMember[];
          if (Array.isArray(list)) {
            const next = list.map((m) => {
              const pruned = pruneTransactionsByAge(m.accountTransactions);
              return pruned
                ? { ...m, accountTransactions: pruned }
                : { ...m, accountTransactions: undefined };
            });
            window.localStorage.setItem(CAFE_MEMBERS_KEY, JSON.stringify(next));
          }
        } catch {
          /* ignore */
        }
      }
    }

    window.localStorage.setItem(SCHEMA_VERSION_KEY, String(STORAGE_SCHEMA_VERSION));
  } catch {
    /* ignore */
  }
}
