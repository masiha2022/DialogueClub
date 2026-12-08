/**
 * ============================================================================
 * Centralized Device Contacts Bridge (src/utils/mobileContacts.ts)
 * ============================================================================
 * Priority order:
 *   1. Capacitor.Plugins.Contacts (@capacitor-community/contacts v6)
 *   2. Native Android WebView bridge (getContactsJson / getContacts / pickContact)
 *   3. Web Contact Picker API (navigator.contacts.select)
 *   4. Cordova Contacts plugin
 */

import {
  checkMobilePermission,
  classifyDeviceError,
  DeviceActionErrorCode,
  emitPermissionsChanged,
  getCapacitorPlugins,
  getNativeAndroidBridge,
  MobilePermissionStatus,
  NavigatorWithContacts,
  normalizePermissionResult,
  requestMobilePermission,
} from './mobilePermissions';

export interface ImportedDeviceContact {
  name: string;
  phones: string[];
}

export interface ContactPickResult {
  ok: boolean;
  source: 'capacitor' | 'native-bridge' | 'cordova' | 'web-picker' | 'unavailable';
  contacts: ImportedDeviceContact[];
  errorCode?: DeviceActionErrorCode | 'empty';
  message?: string;
}

type ExtendedNativeContactsBridge = {
  getContactsJson?: () => unknown;
  getContacts?: () => unknown;
  pickContact?: () => unknown;
};

function toAsciiDigits(value: string): string {
  return String(value)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalizeDialDigits(phone: string): string {
  return toAsciiDigits(phone).replace(/[^\d+]/g, '').trim();
}

function parseRawContactsPayload(raw: unknown): ImportedDeviceContact[] {
  let list: unknown[] = [];
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [];
    }
  } else if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    const wrapped = raw as { contacts?: unknown; contact?: unknown };
    if (Array.isArray(wrapped.contacts)) {
      list = wrapped.contacts;
    } else if (wrapped.contact) {
      list = Array.isArray(wrapped.contact) ? wrapped.contact : [wrapped.contact];
    } else {
      list = [raw];
    }
  }

  const result: ImportedDeviceContact[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;

    let cleanName = '';
    if (Array.isArray(record.name)) {
      const firstStr = record.name.find((v) => typeof v === 'string' && v.trim());
      if (typeof firstStr === 'string') cleanName = firstStr.trim();
    } else if (record.name && typeof record.name === 'object') {
      const nameObj = record.name as {
        display?: unknown;
        given?: unknown;
        family?: unknown;
      };
      cleanName = String(
        nameObj.display ??
          [nameObj.given, nameObj.family].filter(Boolean).join(' ') ??
          ''
      ).trim();
    } else if (typeof record.displayName === 'string') {
      cleanName = record.displayName.trim();
    } else if (typeof record.name === 'string') {
      cleanName = record.name.trim();
    }

    const rawPhones: string[] = [];
    const pushPhoneEntry = (p: unknown) => {
      if (typeof p === 'string') {
        rawPhones.push(p);
      } else if (p && typeof p === 'object') {
        const obj = p as { number?: unknown; value?: unknown };
        if (typeof obj.number === 'string') rawPhones.push(obj.number);
        else if (typeof obj.value === 'string') rawPhones.push(obj.value);
      }
    };

    if (Array.isArray(record.tel)) record.tel.forEach(pushPhoneEntry);
    if (Array.isArray(record.phones)) record.phones.forEach(pushPhoneEntry);
    if (Array.isArray(record.phoneNumbers)) record.phoneNumbers.forEach(pushPhoneEntry);
    if (typeof record.phone === 'string') rawPhones.push(record.phone);

    const uniquePhones: string[] = [];
    const seen = new Set<string>();
    for (const p of rawPhones) {
      const dial = normalizeDialDigits(p);
      if (dial.length >= 7 && !seen.has(dial)) {
        seen.add(dial);
        uniquePhones.push(dial);
      }
    }

    if (cleanName || uniquePhones.length > 0) {
      result.push({
        name: cleanName || uniquePhones[0] || 'مخاطب جدید',
        phones: uniquePhones,
      });
    }
  }
  return result;
}

export async function getDeviceContactsPermissionStatus(): Promise<MobilePermissionStatus> {
  return checkMobilePermission('contacts');
}

export async function requestDeviceContactsPermission() {
  return requestMobilePermission('contacts');
}

/**
 * Picks/reads contacts from the mobile device's phonebook.
 * Checks Capacitor.Plugins.Contacts FIRST, then native Android bridge,
 * Web Contact Picker API, and Cordova Contacts.
 */
export async function pickContactsFromDevice(): Promise<ContactPickResult> {
  const plugins = getCapacitorPlugins();

  // 1. Capacitor.Plugins.Contacts FIRST
  if (plugins?.Contacts && (plugins.Contacts.pickContact || plugins.Contacts.getContacts)) {
    try {
      if (plugins.Contacts.requestPermissions) {
        const permRes = await plugins.Contacts.requestPermissions();
        const status = normalizePermissionResult(permRes?.contacts);
        if (status === 'denied' || status === 'denied-permanently') {
          emitPermissionsChanged('contacts', status);
          return {
            ok: false,
            source: 'capacitor',
            contacts: [],
            errorCode:
              status === 'denied-permanently'
                ? 'permission-permanently-denied'
                : 'permission-denied',
            message:
              status === 'denied-permanently'
                ? 'دسترسی به دفترتلفن مسدود شده است؛ لطفاً از تنظیمات اندروید مجوز Contacts را فعال کنید.'
                : 'مجوز دسترسی به دفترتلفن توسط شما تایید نشد.',
          };
        }
      }

      if (false && plugins.Contacts.pickContact) {
        try {
          const picked = await plugins.Contacts.pickContact({
            projection: { name: true, phones: true },
          });
          const contacts = parseRawContactsPayload(picked?.contact ? [picked.contact] : []);
          if (contacts.length > 0) {
            emitPermissionsChanged('contacts', 'granted');
            return { ok: true, source: 'capacitor', contacts };
          }
        } catch (pickErr) {
          const classifiedPick = classifyDeviceError(pickErr, 'دفتر تلفن و مخاطبین');
          if (classifiedPick.code === 'cancelled') {
            return {
              ok: false,
              source: 'capacitor',
              contacts: [],
              errorCode: 'cancelled',
              message: 'انتخاب مخاطب لغو شد.',
            };
          }
          // Fall through to getContacts if pickContact is unsupported or fails
        }
      }

      if (plugins.Contacts.getContacts) {
        const capContacts = plugins.Contacts as unknown as {
          getContacts: (opts?: {
            projection?: Record<string, boolean>;
            fields?: Array<'name' | 'phones' | 'emails'>;
          }) => Promise<{ contacts?: unknown[] }>;
        };
        const res = await capContacts.getContacts({
          fields: ['name', 'phones'],
          projection: { name: true, phones: true },
        });
        const contacts = parseRawContactsPayload(res?.contacts ?? []);
        if (contacts.length === 0) {
          return {
            ok: false,
            source: 'capacitor',
            contacts: [],
            errorCode: 'empty',
            message: 'مخاطب شماره‌داری در دفترتلفن یافت نشد.',
          };
        }
        emitPermissionsChanged('contacts', 'granted');
        return { ok: true, source: 'capacitor', contacts };
      }
    } catch (err) {
      const classified = classifyDeviceError(err, 'دفتر تلفن و مخاطبین');
      if (classified.code === 'cancelled') {
        return {
          ok: false,
          source: 'capacitor',
          contacts: [],
          errorCode: 'cancelled',
          message: 'انتخاب مخاطب لغو شد.',
        };
      }
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        emitPermissionsChanged(
          'contacts',
          classified.code === 'permission-permanently-denied' ? 'denied-permanently' : 'denied'
        );
        return {
          ok: false,
          source: 'capacitor',
          contacts: [],
          errorCode: classified.code,
          message: classified.message,
        };
      }
    }
  }

  // 2. Native Android WebView bridge
  const bridge = getNativeAndroidBridge() as ExtendedNativeContactsBridge | null;
  const nativeContactGetter =
    bridge?.pickContact ?? bridge?.getContactsJson ?? bridge?.getContacts;
  if (bridge && typeof nativeContactGetter === 'function') {
    try {
      const currentPerm = await checkMobilePermission('contacts');
      if (currentPerm !== 'granted') {
        const perm = await requestMobilePermission('contacts');
        if (perm.status === 'denied' || perm.status === 'denied-permanently') {
          return {
            ok: false,
            source: 'native-bridge',
            contacts: [],
            errorCode: perm.errorCode,
            message: perm.message,
          };
        }
      }
      const raw = await Promise.resolve(nativeContactGetter.call(bridge));
      const contacts = parseRawContactsPayload(raw);
      if (contacts.length === 0) {
        return {
          ok: false,
          source: 'native-bridge',
          contacts: [],
          errorCode: 'empty',
          message: 'مخاطب شماره‌داری در دفترتلفن یافت نشد.',
        };
      }
      emitPermissionsChanged('contacts', 'granted');
      return { ok: true, source: 'native-bridge', contacts };
    } catch (err) {
      const classified = classifyDeviceError(err, 'دفتر تلفن');
      return {
        ok: false,
        source: 'native-bridge',
        contacts: [],
        errorCode: classified.code,
        message: classified.message,
      };
    }
  }

  // 3. Web Contact Picker API (Android Chrome / PWA)
  const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithContacts) : null;
  if (nav?.contacts && typeof nav.contacts.select === 'function') {
    try {
      const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
      const contacts = parseRawContactsPayload(picked);
      if (contacts.length === 0) {
        return {
          ok: false,
          source: 'web-picker',
          contacts: [],
          errorCode: 'cancelled',
          message: 'مخاطبی از دفترتلفن انتخاب نشد.',
        };
      }
      emitPermissionsChanged('contacts', 'granted');
      return { ok: true, source: 'web-picker', contacts };
    } catch (err) {
      const classified = classifyDeviceError(err, 'دفتر تلفن');
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        emitPermissionsChanged(
          'contacts',
          classified.code === 'permission-permanently-denied' ? 'denied-permanently' : 'denied'
        );
      }
      return {
        ok: false,
        source: 'web-picker',
        contacts: [],
        errorCode: classified.code,
        message:
          classified.code === 'cancelled'
            ? 'انتخاب مخاطب توسط شما لغو شد.'
            : classified.message,
      };
    }
  }

  // 4. Cordova Contacts plugin
  if (nav?.contacts && typeof nav.contacts.find === 'function') {
    return new Promise<ContactPickResult>((resolve) => {
      try {
        nav.contacts?.find?.(
          ['displayName', 'name', 'phoneNumbers'],
          (raw) => {
            const contacts = parseRawContactsPayload(raw);
            if (contacts.length === 0) {
              resolve({
                ok: false,
                source: 'cordova',
                contacts: [],
                errorCode: 'empty',
                message: 'مخاطب شماره‌داری یافت نشد.',
              });
              return;
            }
            emitPermissionsChanged('contacts', 'granted');
            resolve({ ok: true, source: 'cordova', contacts });
          },
          (err) => {
            const classified = classifyDeviceError(err, 'دفتر تلفن');
            emitPermissionsChanged('contacts', 'denied');
            resolve({
              ok: false,
              source: 'cordova',
              contacts: [],
              errorCode: classified.code,
              message: classified.message,
            });
          },
          { multiple: true }
        );
      } catch (err) {
        const classified = classifyDeviceError(err, 'دفتر تلفن');
        resolve({
          ok: false,
          source: 'cordova',
          contacts: [],
          errorCode: classified.code,
          message: classified.message,
        });
      }
    });
  }

  return {
    ok: false,
    source: 'unavailable',
    contacts: [],
    errorCode: 'unsupported',
    message:
      'این مرورگر دسترسی مستقیم به دفترتلفن را پشتیبانی نمی‌کند (در اندروید کروم یا اپ اندرویدی Capacitor پشتیبانی می‌شود؛ می‌توانید از فایل CSV/JSON استفاده کنید).',
  };
}
