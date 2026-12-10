import type { MobilePermissionKey } from './mobilePermissions';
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

/**
 * Unified permission gate for SMS/contacts/phone actions.
 * Callers should open PermissionDeniedModal when ok === false && needsSettings.
 */
export async function ensurePermission(
  key: MobilePermissionKey
): Promise<PermissionGateResult> {
  let status = await checkMobilePermission(key);
  if (status === 'granted') return { ok: true };

  if (status === 'prompt' || status === 'denied') {
    status = await requestMobilePermission(key);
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
