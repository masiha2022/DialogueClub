/**
 * Offline-first policy: daily play never depends on Google Sheets/Drive.
 * Sheets is backup/share only (security if phone is lost/damaged).
 */

export const OFFLINE_FIRST_POLICY = {
  sheetsRequiredForDailyUse: false,
  sheetsPurpose: 'backup-and-colleague-share' as const,
  localSourceOfTruth: true,
};

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

/** UI copy for settings */
export const SHEETS_HELP_FA =
  'Google Sheets فقط برای پشتیبان‌گیری و اشتراک با همکاران است و برای بازی روزمره لازم نیست. همه داده‌های اصلی روی همین گوشی می‌مانند.';
