import { toEnglishDigits, toPersianDigits } from './persian';

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

export interface JalaliDate {
  year: number;
  month: number;
  day: number;
}

export interface ParsedBirthDate {
  year?: number;
  month: number;
  day: number;
}

export type BirthDatePreset = 'today' | 'week' | 'month';

export interface BirthDateFilterValue {
  preset?: BirthDatePreset;
  year?: number;
  month?: number;
  day?: number;
}

/**
 * Official Iranian Solar Hijri leap year check (33-year Birashk/Iranian cycle, accurate 1200–1500 SH).
 */
export function isJalaliLeapYear(jy: number): boolean {
  const mod = ((jy - 474) % 128 + 128) % 128;
  // Standard 33-year cycle check used in Iran's official calendar
  const r = (((jy > 0 ? jy - 474 : jy - 473) % 2820) + 2820) % 2820 + 474;
  void mod;
  return (((r + 38) * 682) % 2816) < 682;
}

export function getJalaliMonthDays(month: number, year?: number): number {
  if (month >= 1 && month <= 6) return 31;
  if (month >= 7 && month <= 11) return 30;
  if (month === 12) {
    if (typeof year === 'number' && Number.isFinite(year)) {
      return isJalaliLeapYear(year) ? 30 : 29;
    }
    return 30;
  }
  return 31;
}

/**
 * Converts a Gregorian date (gy, gm: 1-12, gd: 1-31) to Solar Hijri (Jalali).
 * Algorithm by Kazimierz M. Borkowski.
 */
export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];

  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }

  let jm: number;
  let jd: number;
  if (days < 186) {
    jm = 1 + Math.floor(days / 31);
    jd = 1 + (days % 31);
  } else {
    jm = 7 + Math.floor((days - 186) / 30);
    jd = 1 + ((days - 186) % 30);
  }

  return { year: jy, month: jm, day: jd };
}

/**
 * Returns today's official Iranian Solar Hijri date in Asia/Tehran timezone.
 */
export function getTodayJalaliInIran(now = new Date()): JalaliDate & {
  weekdayName: string;
  formattedFull: string;
  formattedCompact: string;
} {
  let weekdayName: string = PERSIAN_WEEKDAYS[now.getDay()];
  let jalali: JalaliDate | null = null;

  try {
    const weekdayFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tehran',
      weekday: 'short',
    });
    const wShort = weekdayFmt.format(now);
    const map: Record<string, string> = {
      Sun: 'یکشنبه',
      Mon: 'دوشنبه',
      Tue: 'سه‌شنبه',
      Wed: 'چهارشنبه',
      Thu: 'پنجشنبه',
      Fri: 'جمعه',
      Sat: 'شنبه',
    };
    if (map[wShort]) {
      weekdayName = map[wShort];
    }

    const persianFmt = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    const parts = persianFmt.formatToParts(now);
    const y = Number(parts.find((p) => p.type === 'year')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    const d = Number(parts.find((p) => p.type === 'day')?.value);
    if (
      Number.isInteger(y) &&
      y >= 1300 &&
      y <= 1500 &&
      Number.isInteger(m) &&
      m >= 1 &&
      m <= 12 &&
      Number.isInteger(d) &&
      d >= 1 &&
      d <= 31
    ) {
      jalali = { year: y, month: m, day: d };
    }
  } catch {
    // fallback below
  }

  if (!jalali) {
    // Tehran is UTC+03:30 year-round (Iran abolished DST in 2022)
    const tehranMs = now.getTime() + 210 * 60 * 1000;
    const tehranDate = new Date(tehranMs);
    weekdayName = PERSIAN_WEEKDAYS[tehranDate.getUTCDay()];
    jalali = gregorianToJalali(
      tehranDate.getUTCFullYear(),
      tehranDate.getUTCMonth() + 1,
      tehranDate.getUTCDate()
    );
  }

  const monthName = JALALI_MONTH_NAMES[jalali.month - 1] ?? '';
  const formattedFull = `${weekdayName} ${toPersianDigits(jalali.day)} ${monthName} ${toPersianDigits(jalali.year)}`;
  const formattedCompact = `${toPersianDigits(jalali.day)} ${monthName} ${toPersianDigits(jalali.year)}`;

  return {
    ...jalali,
    weekdayName,
    formattedFull,
    formattedCompact,
  };
}

/**
 * Returns formatted Jalali date and current 24-hour time in Asia/Tehran timezone.
 */
export function getCurrentIranDateTimeLabel(now = new Date()): string {
  const today = getTodayJalaliInIran(now);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  let hourStr = '';
  let minStr = '';

  try {
    const timeFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = timeFmt.formatToParts(now);
    const h = parts.find((p) => p.type === 'hour')?.value ?? '';
    const m = parts.find((p) => p.type === 'minute')?.value ?? '';
    if (/^\d{2}$/.test(h) && /^\d{2}$/.test(m)) {
      hourStr = h === '24' ? '00' : h;
      minStr = m;
    }
  } catch {
    // fallback below
  }

  if (!hourStr || !minStr) {
    const tehranDate = new Date(now.getTime() + 210 * 60 * 1000);
    hourStr = pad2(tehranDate.getUTCHours());
    minStr = pad2(tehranDate.getUTCMinutes());
  }

  const datePart = `${toPersianDigits(today.year)}/${toPersianDigits(pad2(today.month))}/${toPersianDigits(pad2(today.day))}`;
  const timePart = `${toPersianDigits(hourStr)}:${toPersianDigits(minStr)}`;
  return `${datePart} · ساعت ${timePart}`;
}

export function buildBirthDateString(
  month?: number,
  day?: number,
  year?: number
): string | undefined {
  if (!month || !day) return undefined;
  const maxDays = getJalaliMonthDays(month, year);
  const safeDay = Math.min(Math.max(1, day), maxDays);
  const mm = String(month).padStart(2, '0');
  const dd = String(safeDay).padStart(2, '0');
  if (typeof year === 'number' && Number.isInteger(year) && year >= 1280 && year <= 1420) {
    return `${String(year).padStart(4, '0')}/${mm}/${dd}`;
  }
  return `${mm}/${dd}`;
}

export function parseBirthDate(raw?: string): ParsedBirthDate | null {
  if (!raw || typeof raw !== 'string') return null;
  const ascii = toEnglishDigits(raw.trim()).replace(/[-.]/g, '/');
  if (!ascii) return null;

  const fullMatch = ascii.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (fullMatch) {
    const year = Number(fullMatch[1]);
    const month = Number(fullMatch[2]);
    const day = Number(fullMatch[3]);
    if (
      year >= 1280 &&
      year <= 1420 &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= getJalaliMonthDays(month, year)
    ) {
      return { year, month, day };
    }
    return null;
  }

  const mdMatch = ascii.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (mdMatch) {
    const month = Number(mdMatch[1]);
    const day = Number(mdMatch[2]);
    if (
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= getJalaliMonthDays(month)
    ) {
      return { month, day };
    }
  }

  return null;
}

export function normalizeBirthDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const parsed = parseBirthDate(raw);
  if (!parsed) return undefined;
  return buildBirthDateString(parsed.month, parsed.day, parsed.year);
}

export function formatBirthDateDisplay(raw?: string): string {
  const parsed = parseBirthDate(raw);
  if (!parsed) return '';
  const monthName = JALALI_MONTH_NAMES[parsed.month - 1] ?? '';
  if (parsed.year) {
    return `${toPersianDigits(parsed.day)} ${monthName} ${toPersianDigits(parsed.year)}`;
  }
  return `${toPersianDigits(parsed.day)} ${monthName}`;
}

export function getIranWeekdayIndex(now = new Date()): number {
  try {
    const weekdayFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tehran',
      weekday: 'short',
    });
    const wShort = weekdayFmt.format(now);
    const map: Record<string, number> = {
      Sat: 0,
      Sun: 1,
      Mon: 2,
      Tue: 3,
      Wed: 4,
      Thu: 5,
      Fri: 6,
    };
    if (wShort in map) {
      return map[wShort];
    }
  } catch {
    // fallback below
  }
  const tehranMs = now.getTime() + 210 * 60 * 1000;
  const tehranDay = new Date(tehranMs).getUTCDay();
  return (tehranDay + 1) % 7;
}

export function getCurrentIranWeekJalaliDays(
  now = new Date()
): Array<{ month: number; day: number }> {
  const daysSinceSaturday = getIranWeekdayIndex(now);
  const dayMs = 24 * 60 * 60 * 1000;
  const result: Array<{ month: number; day: number }> = [];
  for (let offset = 0; offset < 7; offset++) {
    const d = new Date(now.getTime() + (offset - daysSinceSaturday) * dayMs);
    const j = getTodayJalaliInIran(d);
    result.push({ month: j.month, day: j.day });
  }
  return result;
}

export function isBirthdayTodayInIran(
  birthDate?: string,
  today = getTodayJalaliInIran()
): boolean {
  const parsed = parseBirthDate(birthDate);
  if (!parsed) return false;
  return parsed.month === today.month && parsed.day === today.day;
}

export function hasActiveBirthDateFilter(filter: BirthDateFilterValue): boolean {
  return Boolean(filter.preset || filter.year || filter.month || filter.day);
}

export function matchesBirthDateFilter(
  birthDate: string | undefined,
  filter: BirthDateFilterValue,
  today = getTodayJalaliInIran(),
  weekDays?: Array<{ month: number; day: number }>
): boolean {
  if (!hasActiveBirthDateFilter(filter)) return true;
  const parsed = parseBirthDate(birthDate);
  if (!parsed) return false;

  if (filter.preset === 'today') {
    return parsed.month === today.month && parsed.day === today.day;
  }
  if (filter.preset === 'week') {
    const days = weekDays ?? getCurrentIranWeekJalaliDays();
    return days.some((d) => d.month === parsed.month && d.day === parsed.day);
  }
  if (filter.preset === 'month') {
    return parsed.month === today.month;
  }

  if (filter.month && parsed.month !== filter.month) return false;
  if (filter.day && parsed.day !== filter.day) return false;
  if (filter.year && parsed.year !== filter.year) return false;
  return true;
}

export function formatBirthDateFilterLabel(filter: BirthDateFilterValue): string {
  if (filter.preset === 'today') return 'امروز';
  if (filter.preset === 'week') return 'این هفته';
  if (filter.preset === 'month') return 'این ماه';
  const parts: string[] = [];
  if (filter.day) parts.push(toPersianDigits(filter.day));
  if (filter.month) parts.push(JALALI_MONTH_NAMES[filter.month - 1] ?? '');
  if (filter.year) parts.push(toPersianDigits(filter.year));
  return parts.join(' ');
}
