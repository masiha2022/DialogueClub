import type { MobilePermissionKey } from './mobilePermissions';
import { nativeBreadcrumb } from './nativeBreadcrumb';
import {
  checkMobilePermission,
  openAppPermissionSettings,
  requestMobilePermission,
} from './mobilePermissions';

export type PermissionGateResult =
  | { ok: true }
  | {
      ok: false;
      key: MobilePermissionKey;
      status: string;
      needsSettings: boolean;
      message: string;
    };


const SMS_RATIONALE_SEEN_KEY = 'godclub_sms_rationale_seen_v1';

/** One-time short explanation before first SMS permission prompt. */
export function shouldShowSmsRationale(): boolean {
  try {
    return window.localStorage.getItem(SMS_RATIONALE_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

export function markSmsRationaleSeen(): void {
  try {
    window.localStorage.setItem(SMS_RATIONALE_SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

export const SMS_RATIONALE_TEXT =
  'برای ارسال مستقیم پیامک نقش و سفارش، دسترسی پیامک لازم است. می‌توانید از تنظیمات دستگاه آن را فعال یا بعداً لغو کنید.';

/**
 * Unified permission gate for SMS/contacts/phone actions.
 * Callers should open PermissionDeniedModal when ok === false && needsSettings.
 */
export async function ensurePermission(
  key: MobilePermissionKey
): Promise<PermissionGateResult> {
  let status = await checkMobilePermission(key);
  if (status === 'granted') return { ok: true };

  // One-time in-app explanation before the system SMS prompt
  if (key === 'sms' && (status === 'prompt' || status === 'denied') && shouldShowSmsRationale()) {
    const proceed =
      typeof window !== 'undefined' &&
      window.confirm(`${SMS_RATIONALE_TEXT}\n\nادامه برای درخواست مجوز؟`);
    markSmsRationaleSeen();
    if (!proceed) {
      return {
        ok: false,
        key,
        status: status || 'denied',
        needsSettings: false,
        message: 'برای ارسال پیامک، مجوز لازم است.',
      };
    }
  }

  if (status === 'prompt' || status === 'denied') {
    nativeBreadcrumb('permission', 'request', { key, status });
    status = await requestMobilePermission(key);
    nativeBreadcrumb('permission', 'result', { key, status });
    if (status === 'granted') return { ok: true };
  }

  const needsSettings = status === 'denied-permanently' || status === 'denied';
  const labels: Record<string, string> = {
    sms: 'پیامک',
    contacts: 'مخاطبین',
    phone: 'تلفن',
    storage: 'حافظه',
    notifications: 'اعلان‌ها',
    camera: 'دوربین',
  };
  const label = labels[key] || key;
  return {
    ok: false,
    key,
    status,
    needsSettings,
    message: needsSettings
      ? `مجوز ${label} مسدود است. از دکمه «رفتن به تنظیمات» آن را فعال کنید.`
      : `برای ادامه، مجوز ${label} لازم است.`,
  };
}

export async function openSystemPermissionSettings(): Promise<void> {
  try {
    await openAppPermissionSettings();
  } catch {
    /* ignore */
  }
}
