import {
  AssignedPlayerRole,
  BaristaMessageMethod,
  CafeMenuItem,
  CafeOrderColumn,
  HomeLobbyPlayer,
  MemberContactMethod,
  RoleDefinition,
  RoleTeam,
} from '../types/game';
import { buildSmsIntentUri } from './mobileSms';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Converts Latin digits in a string or number to Persian digits for native RTL display.
 */
export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/**
 * Converts Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII 0-9.
 */
export function toEnglishDigits(value: string): string {
  return String(value)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Normalizes a phone number for comparison and SMS dialing.
 */
export function normalizePhoneForMatch(phone: string): string {
  const ascii = toEnglishDigits(phone).replace(/[^\d+]/g, '');
  if (!ascii) return '';
  if (ascii.startsWith('+98')) return `0${ascii.slice(3)}`;
  if (ascii.startsWith('0098')) return `0${ascii.slice(4)}`;
  if (/^98\d{10}$/.test(ascii)) return `0${ascii.slice(2)}`;
  return ascii;
}

/**
 * Splits a raw phone string (supports comma, Persian comma, semicolon, slash, newline)
 * and deduplicates normalized numbers while preserving display order.
 */
export function parsePhoneListInput(raw: string): string[] {
  if (!raw || !raw.trim()) return [];
  const parts = raw
    .split(/[,،;\n/]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const unique: string[] = [];
  const seenKeys = new Set<string>();
  for (const part of parts) {
    const key = normalizePhoneForMatch(part) || part.toLowerCase();
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      unique.push(part);
    }
  }
  return unique;
}

/**
 * Collects all phone numbers of a CafeMember (merging legacy `phone` and `phones[]`).
 */
export function getMemberPhones(member: {
  phone?: string;
  phones?: string[];
}): string[] {
  const candidates: string[] = [];
  if (typeof member.phone === 'string' && member.phone.trim()) {
    candidates.push(...parsePhoneListInput(member.phone));
  }
  if (Array.isArray(member.phones)) {
    for (const p of member.phones) {
      if (typeof p === 'string' && p.trim()) {
        candidates.push(...parsePhoneListInput(p));
      }
    }
  }
  const unique: string[] = [];
  const seenKeys = new Set<string>();
  for (const item of candidates) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = normalizePhoneForMatch(trimmed) || trimmed.toLowerCase();
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      unique.push(trimmed);
    }
  }
  return unique;
}

/**
 * Produces normalized `{ phone, phones }` fields where `phone` is always primary (`phones[0] ?? ''`)
 * and `phones` is populated whenever 2 or more numbers exist.
 */
export function syncMemberPhoneFields(phonesInput: string[]): {
  phone: string;
  phones?: string[];
} {
  const unique: string[] = [];
  const seenKeys = new Set<string>();
  for (const raw of phonesInput) {
    for (const item of parsePhoneListInput(raw)) {
      const key = normalizePhoneForMatch(item) || item.toLowerCase();
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        unique.push(item);
      }
    }
  }
  return {
    phone: unique[0] ?? '',
    phones: unique.length > 1 ? unique : undefined,
  };
}

export function getMemberPrimaryPhone(member: {
  phone?: string;
  phones?: string[];
}): string {
  return getMemberPhones(member)[0] ?? '';
}

export function memberHasPhone(member: {
  phone?: string;
  phones?: string[];
}): boolean {
  return getMemberPhones(member).some((p) => Boolean(normalizePhoneForMatch(p)));
}

export function memberMatchesPhoneQuery(
  member: { phone?: string; phones?: string[] },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const asciiQ = toEnglishDigits(q).trim();
  return getMemberPhones(member).some((p) => {
    const lower = p.toLowerCase();
    const norm = normalizePhoneForMatch(p);
    const intl = toInternationalPhoneDigits(p);
    return (
      lower.includes(q) ||
      toPersianDigits(p).includes(q) ||
      Boolean(norm && asciiQ && norm.includes(asciiQ)) ||
      Boolean(intl && asciiQ && intl.includes(asciiQ))
    );
  });
}

export function membersShareAnyPhone(
  a: { phone?: string; phones?: string[] },
  b: { phone?: string; phones?: string[] }
): boolean {
  const aKeys = new Set(
    getMemberPhones(a)
      .map((p) => normalizePhoneForMatch(p))
      .filter(Boolean)
  );
  if (aKeys.size === 0) return false;
  return getMemberPhones(b).some((p) => {
    const norm = normalizePhoneForMatch(p);
    return Boolean(norm && aKeys.has(norm));
  });
}

/**
 * Converts a local/international phone string into international digits starting with 98 instead of leading 0
 * (e.g. "09128357950" -> "989128357950") for Bale, Telegram, and WhatsApp messenger links.
 */
export function toInternationalPhoneDigits(phone: string): string {
  const digits = toEnglishDigits(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00980')) {
    return `98${digits.slice(5)}`;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  if (digits.startsWith('980')) {
    return `98${digits.slice(3)}`;
  }
  if (digits.startsWith('0')) {
    return `98${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('9')) {
    return `98${digits}`;
  }
  return digits;
}

/**
 * Builds a Bale chat URL using international phone digits with 98 replacing leading 0 (e.g. https://ble.ir/989100043503).
 */
export function buildBaleHref(phone: string): string {
  const intl = toInternationalPhoneDigits(phone);
  return intl ? `https://ble.ir/${intl}` : '';
}

/**
 * Builds the href for contacting a member according to the selected contact method.
 */
export function buildMemberContactHref(
  phone: string,
  method: MemberContactMethod = 'phone'
): string {
  if (method === 'bale') {
    return buildBaleHref(phone) || '#';
  }
  if (method === 'telegram') {
    const intl = toInternationalPhoneDigits(phone);
    return intl ? `https://t.me/+${intl}` : '#';
  }
  if (method === 'whatsapp') {
    const intl = toInternationalPhoneDigits(phone);
    return intl ? `https://wa.me/${intl}` : '#';
  }
  const dial = toEnglishDigits(phone).replace(/[^\d+]/g, '');
  return dial ? `tel:${dial}` : `tel:${phone}`;
}

/**
 * Formats a Toman amount with Persian digits and thousands separators.
 */
export function formatTomanPrice(price: number): string {
  const safe = Number.isFinite(price) ? Math.max(0, Math.round(price)) : 0;
  if (safe === 0) return 'رایگان';
  const withCommas = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return `${toPersianDigits(withCommas)} تومان`;
}

function formatFallbackIranDateTime(now = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const get = (t: Intl.DateTimeFormatPartTypes) =>
      parts.find((p) => p.type === t)?.value ?? '';
    const y = get('year');
    const m = get('month');
    const d = get('day');
    const h = get('hour');
    const min = get('minute');
    if (y && m && d && h && min) {
      return `${y}/${m}/${d} · ساعت ${h}:${min}`;
    }
  } catch {
    // fallback below
  }
  const tehran = new Date(now.getTime() + 210 * 60 * 1000);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return toPersianDigits(
    `${tehran.getUTCFullYear()}/${pad2(tehran.getUTCMonth() + 1)}/${pad2(tehran.getUTCDate())} · ساعت ${pad2(tehran.getUTCHours())}:${pad2(tehran.getUTCMinutes())}`
  );
}

export const QUICK_ORDER_DEFAULT_MENU_IDS: Readonly<[string, string]> = [
  'menu-hot-tea',
  'menu-cold-water',
];

/**
 * Resolves the CafeMenuItem corresponding to quick column 0 (Tea) or 1 (Water).
 */
export function findQuickOrderMenuItem(
  cafeMenu: CafeMenuItem[],
  colIndex: 0 | 1,
  colLabel?: string
): CafeMenuItem | undefined {
  if (cafeMenu.length === 0) return undefined;
  const preferredId = QUICK_ORDER_DEFAULT_MENU_IDS[colIndex];
  const byId = cafeMenu.find((item) => item.id === preferredId);
  if (byId) return byId;

  const cleanLabel = (colLabel ?? '').trim().toLowerCase();
  if (cleanLabel) {
    const exactByName = cafeMenu.find(
      (item) => item.name.trim().toLowerCase() === cleanLabel
    );
    if (exactByName) return exactByName;
  }

  if (colIndex === 0) {
    return cafeMenu.find((item) => {
      const n = item.name.trim().toLowerCase();
      return n === 'چای' || n === 'چایی' || n.startsWith('چای ');
    });
  }
  return cafeMenu.find((item) => {
    const n = item.name.trim().toLowerCase();
    return n === 'آب' || n === 'آب معدنی' || n.startsWith('آب ');
  });
}

export interface ReportedSeatOrders {
  checks: [boolean, boolean];
  menuOrders?: Record<string, number>;
}

export type ReportedOrdersMap = Record<string, ReportedSeatOrders>;

/**
 * Captures each seat's current cafe checks & menu order quantities for incremental barista reporting.
 */
export function createReportedOrdersSnapshot(
  players: HomeLobbyPlayer[]
): ReportedOrdersMap {
  const snapshot: ReportedOrdersMap = {};
  players.forEach((player) => {
    const cleanMenu: Record<string, number> = {};
    if (player.menuOrders) {
      for (const [itemId, rawQty] of Object.entries(player.menuOrders)) {
        const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
        if (qty > 0) cleanMenu[itemId] = qty;
      }
    }
    snapshot[player.id] = {
      checks: [Boolean(player.checks[0]), Boolean(player.checks[1])],
      ...(Object.keys(cleanMenu).length > 0 ? { menuOrders: cleanMenu } : {}),
    };
  });
  return snapshot;
}

/**
 * Formats the barista order report with current date/time and each player's orders (without prices).
 * When `reportedSnapshot` is provided (non-null), only NEW orders added since that snapshot are included.
 */
export function buildBaristaOrderMessage(
  players: HomeLobbyPlayer[],
  orderColumns: CafeOrderColumn[],
  cafeMenu: CafeMenuItem[] = [],
  dateTimeLabel?: string,
  reportedSnapshot?: ReportedOrdersMap | null
): string {
  const hasPreviousReport = reportedSnapshot !== undefined && reportedSnapshot !== null;
  const quickColumns = orderColumns.slice(0, 2);
  const quickMenuItems = quickColumns.map((col, idx) =>
    findQuickOrderMenuItem(cafeMenu, idx === 0 ? 0 : 1, col.label)
  );
  const menuById = new Map(cafeMenu.map((item) => [item.id, item]));
  const menuTotals = new Map<string, number>();
  const quickFallbackTotals = [0, 0];

  const includedEntries = players
    .map((player, idx) => {
      const prevSeat = hasPreviousReport ? reportedSnapshot?.[player.id] : undefined;
      const items: string[] = [];
      quickColumns.forEach((col, colIdx) => {
        const linkedMenuId = quickMenuItems[colIdx]?.id;
        const linkedMenuQty = linkedMenuId
          ? Math.max(0, Math.floor(player.menuOrders?.[linkedMenuId] ?? 0))
          : 0;
        const prevChecked = Boolean(prevSeat?.checks?.[colIdx]);
        if (player.checks[colIdx] && linkedMenuQty === 0 && (!hasPreviousReport || !prevChecked)) {
          items.push(col.label);
          quickFallbackTotals[colIdx] += 1;
        }
      });

      if (player.menuOrders) {
        for (const [itemId, rawQty] of Object.entries(player.menuOrders)) {
          const qty = typeof rawQty === 'number' && rawQty > 0 ? Math.floor(rawQty) : 0;
          const prevQty = hasPreviousReport
            ? Math.max(0, Math.floor(prevSeat?.menuOrders?.[itemId] ?? 0))
            : 0;
          const deltaQty = hasPreviousReport ? Math.max(0, qty - prevQty) : qty;
          if (deltaQty <= 0) continue;
          const menuItem = menuById.get(itemId);
          if (!menuItem) continue;
          menuTotals.set(itemId, (menuTotals.get(itemId) ?? 0) + deltaQty);
          items.push(deltaQty > 1 ? `${menuItem.name} ×${toPersianDigits(deltaQty)}` : menuItem.name);
        }
      }

      const hasPlayer = !player.isSeatPlaceholder && Boolean(player.name.trim());
      if (hasPreviousReport) {
        if (items.length === 0) return null;
      } else if (!hasPlayer && items.length === 0) {
        return null;
      }
      const seatNum = toPersianDigits(idx + 1);
      const label = hasPlayer ? player.name.trim() : `صندلی ${seatNum}`;
      return { seatNum, label, items };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (includedEntries.length === 0) return '';

  const hasAnyOrderItem =
    quickFallbackTotals.some((c) => c > 0) ||
    Array.from(menuTotals.values()).some((c) => c > 0);
  if (hasPreviousReport && !hasAnyOrderItem) {
    return '';
  }

  const timestampLine = `تاریخ: ${dateTimeLabel?.trim() || formatFallbackIranDateTime()}`;

  const orderSummaryLines: string[] = [];
  quickColumns.forEach((col, colIdx) => {
    const count = quickFallbackTotals[colIdx] ?? 0;
    if (count > 0) {
      orderSummaryLines.push(`• ${col.label}: ${toPersianDigits(count)}`);
    }
  });
  cafeMenu.forEach((item) => {
    const qty = menuTotals.get(item.id) ?? 0;
    if (qty > 0) {
      orderSummaryLines.push(`• ${item.name}: ${toPersianDigits(qty)}`);
    }
  });

  const playerLines = includedEntries.map(({ seatNum, label, items }) => {
    if (items.length === 0) return `${seatNum}. ${label}: —`;
    return `${seatNum}. ${label}: ${items.join('، ')}`;
  });

  const lines = [
    hasPreviousReport ? 'گزارش سفارش جدید ClubMan' : 'گزارش سفارش ClubMan',
    timestampLine,
  ];
  if (orderSummaryLines.length > 0) {
    lines.push('', hasPreviousReport ? 'خلاصه سفارشات جدید:' : 'خلاصه سفارشات:', ...orderSummaryLines);
  }
  lines.push(
    '',
    hasPreviousReport ? 'سفارش‌های جدید بازیکنان:' : 'لیست بازیکنان و سفارش‌ها:',
    ...playerLines
  );

  return lines.join('\n');
}

/**
 * Builds an SMS, Bale, Telegram, or WhatsApp deep link for sending a message to a phone number.
 */
export function buildDirectMessageHref(
  phone: string,
  method: BaristaMessageMethod,
  message: string
): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  if (method === 'bale') {
    return buildBaleHref(trimmed);
  }
  const body = message.trim();
  if (method === 'telegram') {
    const intl = toInternationalPhoneDigits(trimmed);
    if (!intl) return '';
    return body
      ? `https://t.me/+${intl}?text=${encodeURIComponent(body)}`
      : `https://t.me/+${intl}`;
  }
  if (method === 'whatsapp') {
    const intl = toInternationalPhoneDigits(trimmed);
    if (!intl) return '';
    return body
      ? `https://wa.me/${intl}?text=${encodeURIComponent(body)}`
      : `https://wa.me/${intl}`;
  }
  return buildSmsIntentUri(trimmed, body);
}

/**
 * Builds an SMS, Bale, Telegram, or WhatsApp deep link pre-filled with the formatted barista order.
 */
export function buildBaristaOrderHref(
  phone: string,
  method: BaristaMessageMethod,
  message: string
): string {
  if (!message.trim()) return '';
  return buildDirectMessageHref(phone, method, message);
}

/**
 * Generates a unique ID offline without external packages.
 */
export function generateLocalId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Unbiased Fisher-Yates shuffle using crypto.getRandomValues when available.
 */
export function fairShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let j: number;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const randomBuffer = new Uint32Array(1);
      crypto.getRandomValues(randomBuffer);
      j = randomBuffer[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Expands role counts into an array of individual roles, shuffles fairly, and assigns player numbers + names.
 */
export function buildShuffledDeck(
  roles: RoleDefinition[],
  playerNames?: string[]
): AssignedPlayerRole[] {
  const expanded: RoleDefinition[] = [];
  for (const role of roles) {
    for (let i = 0; i < role.count; i++) {
      expanded.push(role);
    }
  }
  const shuffled = fairShuffle(expanded);
  return shuffled.map((role, index) => {
    const customName = playerNames?.[index]?.trim();
    return {
      playerNumber: index + 1,
      playerName: customName || `بازیکن ${toPersianDigits(index + 1)}`,
      role,
    };
  });
}

/**
 * Computes total number of players defined by a list of roles.
 */
export function getTotalRoleCount(roles: RoleDefinition[]): number {
  return roles.reduce((sum, role) => sum + Math.max(0, role.count), 0);
}

/**
 * Infers team alignment from explicit customization or Persian/English role name & color.
 */
export function inferRoleTeam(role: RoleDefinition): RoleTeam {
  if (role.team) {
    return role.team;
  }

  const name = role.name.trim();
  const independentKeywords = [
    'زودیاک',
    'قاتل زنجیره‌ای',
    'نوستراداموس',
    'گرگینه',
    'سندیکا',
    'جک',
    'جوکر',
    'مستقل',
    'گرگ تنها',
  ];
  if (independentKeywords.some((k) => name.includes(k))) {
    return 'independent';
  }

  const mafiaKeywords = [
    'مافیا',
    'پدرخوانده',
    'رئیس',
    'لکتر',
    'ناتو',
    'ماتادور',
    'سائول',
    'ساول',
    'گروگان',
    'تروریست',
    'بمب‌گذار',
    'جاسوس',
    'جادوگر',
    'مذاکره‌کننده',
    'دزد',
    'شب‌خسب',
    'سرباز مافیا',
    'شعبده‌باز',
    'یاکوزا',
    'بازپرس تاریک',
    'شیاد',
    'آل کاپون',
  ];
  if (mafiaKeywords.some((k) => name.includes(k))) {
    return 'mafia';
  }

  const colorUpper = role.color.toUpperCase();
  if (colorUpper === '#F43F5E' || colorUpper === '#EF4444' || colorUpper === '#DC2626') {
    return 'mafia';
  }

  return 'citizen';
}

export function getRoleTeamLabel(team: RoleTeam): string {
  if (team === 'mafia') return 'مافیا';
  if (team === 'independent') return 'مستقل';
  return 'شهروند';
}

/**
 * Computes Detective Inquiry result (استعلام کارآگاه), honoring custom per-role overrides first.
 */
export function computeDetectiveInquiry(role: RoleDefinition): {
  isPositive: boolean;
  label: string;
  note: string;
} {
  if (role.inquiryOverride === 'positive') {
    return {
      isPositive: true,
      label: 'استعلام مثبت (👍)',
      note: `طبق تنظیم سفارشی نقش «${role.name}»، استعلام کارآگاه مثبت است.`,
    };
  }
  if (role.inquiryOverride === 'negative') {
    return {
      isPositive: false,
      label: 'استعلام منفی (👎)',
      note: `طبق تنظیم سفارشی نقش «${role.name}»، استعلام کارآگاه منفی است.`,
    };
  }

  const name = role.name.trim();
  const team = inferRoleTeam(role);

  const alwaysNegativeMafia = ['پدرخوانده', 'رئیس مافیا', 'ساول', 'سائول', 'رییس'];
  if (alwaysNegativeMafia.some((k) => name.includes(k))) {
    return {
      isPositive: false,
      label: 'استعلام منفی (👎)',
      note: `${role.name} معمولاً استعلام منفی دارد (مگر در قوانین خاص میز بدون جلیقه).`,
    };
  }

  if (team === 'mafia') {
    return {
      isPositive: true,
      label: 'استعلام مثبت (👍)',
      note: `${role.name} عضو تیم مافیاست و استعلام کارآگاه برای او مثبت است.`,
    };
  }

  if (team === 'independent') {
    return {
      isPositive: false,
      label: 'استعلام منفی (👎)',
      note: `${role.name} نقش مستقل است و در اغلب سناریوها استعلام منفی می‌گیرد.`,
    };
  }

  return {
    isPositive: false,
    label: 'استعلام منفی (👎)',
    note: `${role.name} عضو جبهه شهروند است.`,
  };
}

/**
 * Converts a 6-digit hex color to an rgba() CSS string for glows and soft surfaces.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return `rgba(229, 169, 60, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(229, 169, 60, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Adjusts light/pastel hex colors in Day (light) mode so role titles remain high-contrast on light surfaces.
 */
export function getReadableRoleColor(hex: string, isDark: boolean): string {
  if (isDark) return hex;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (luminance <= 0.46) return hex;
  const factor = 0.58;
  const dr = Math.round(r * factor);
  const dg = Math.round(g * factor);
  const db = Math.round(b * factor);
  return `#${dr.toString(16).padStart(2, '0')}${dg.toString(16).padStart(2, '0')}${db.toString(16).padStart(2, '0')}`;
}
