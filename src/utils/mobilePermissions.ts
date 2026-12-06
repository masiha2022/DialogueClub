/**
 * ============================================================================
 * Centralized Mobile Permissions, Error Classification & Capacitor Bridge
 * (src/utils/mobilePermissions.ts)
 * ============================================================================
 * Checks `window.Capacitor?.Plugins` FIRST for every capability, supports
 * `window.ClubManNative` (MainActivity.java) and legacy bridges, and cleanly
 * distinguishes between:
 *   - 'granted'
 *   - 'denied'
 *   - 'denied-permanently'
 *   - 'prompt'
 *   - 'unsupported'
 * Never fakes 'granted' when a browser/WebView does not support runtime grants.
 */

export type MobilePermissionKey =
  | 'contacts'
  | 'phone'
  | 'sms'
  | 'notifications'
  | 'storage';

export type MobilePermissionStatus =
  | 'granted'
  | 'denied'
  | 'denied-permanently'
  | 'prompt'
  | 'unsupported';

export type DeviceActionErrorCode =
  | 'permission-denied'
  | 'permission-permanently-denied'
  | 'cancelled'
  | 'unsupported'
  | 'plugin-error'
  | 'invalid-input'
  | 'clipboard-error'
  | 'notification-blocked'
  | 'file-write-error'
  | 'file-read-error'
  | 'offline';

export interface MobilePermissionItem {
  key: MobilePermissionKey;
  title: string;
  description: string;
  androidManifestPermission: string;
  status: MobilePermissionStatus;
  nativeSupported: boolean;
}

export interface PermissionRequestResult {
  key: MobilePermissionKey;
  status: MobilePermissionStatus;
  granted: boolean;
  errorCode?: DeviceActionErrorCode;
  message: string;
}

export interface AndroidRuntimeInfo {
  isAndroid: boolean;
  androidMajorVersion: number | null;
  isAndroid8OrOlder: boolean;
  isWebView: boolean;
  isCapacitorNative: boolean;
  hasNativeBridge: boolean;
  hasContactPicker: boolean;
  hasDirectSmsBridge: boolean;
  hasLocalNotificationsPlugin: boolean;
  hasFilesystemPlugin: boolean;
  hasClipboardPlugin: boolean;
}

export interface NativeAndroidBridge {
  checkPermission?: (permission: string) => unknown;
  requestPermission?: (permission: string) => unknown;
  requestPermissions?: (permissionsJson: string) => unknown;
  requestRuntimePermissions?: () => unknown;
  hasSmsPermission?: () => unknown;
  hasContactsPermission?: () => unknown;
  hasPhonePermission?: () => unknown;
  sendSms?: (phone: string, message: string) => unknown;
  sendDirectSms?: (phoneNumber: string, message: string) => unknown;
  sendBatchSms?: (itemsJson: string) => unknown;
  getContacts?: () => unknown;
  getContactsJson?: () => unknown;
  pickContact?: () => unknown;
  makeCall?: (phone: string) => unknown;
}

export interface CapacitorContactsPlugin {
  checkPermissions?: () => Promise<{ contacts?: string }>;
  requestPermissions?: () => Promise<{ contacts?: string }>;
  pickContact?: (opts?: { projection?: Record<string, boolean> }) => Promise<{ contact?: unknown }>;
  getContacts?: (opts?: { projection?: Record<string, boolean> }) => Promise<{ contacts?: unknown[] }>;
}

export interface CapacitorSmsPlugin {
  checkPermissions?: () => Promise<{ sms?: string; state?: string }>;
  requestPermissions?: () => Promise<{ sms?: string; state?: string }>;
  send?: (opts: {
    numbers: string[];
    text: string;
    number?: string;
    message?: string;
  }) => Promise<unknown>;
}

export interface CapacitorClipboardPlugin {
  write?: (opts: { string?: string; url?: string }) => Promise<void>;
  read?: () => Promise<{ value?: string; type?: string }>;
}

export interface CapacitorLocalNotificationsPlugin {
  checkPermissions?: () => Promise<{ display?: string }>;
  requestPermissions?: () => Promise<{ display?: string }>;
  createChannel?: (channel: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    visibility?: number;
    sound?: string;
    vibration?: boolean;
  }) => Promise<void>;
  schedule?: (opts: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId?: string;
      smallIcon?: string;
      schedule?: { at: Date };
    }>;
  }) => Promise<unknown>;
}

export interface CapacitorFilesystemPlugin {
  checkPermissions?: () => Promise<{ publicStorage?: string }>;
  requestPermissions?: () => Promise<{ publicStorage?: string }>;
  writeFile?: (opts: {
    path: string;
    data: string;
    directory?: string;
    encoding?: string;
    recursive?: boolean;
  }) => Promise<{ uri?: string }>;
  getUri?: (opts: { path: string; directory?: string }) => Promise<{ uri?: string }>;
  readFile?: (opts: {
    path: string;
    directory?: string;
    encoding?: string;
  }) => Promise<{ data?: string }>;
}

export interface CapacitorSharePlugin {
  canShare?: () => Promise<{ value?: boolean }>;
  share?: (opts: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }) => Promise<unknown>;
}

export interface CapacitorPluginsMap {
  Permissions?: {
    query?: (opts: { name: string }) => Promise<{ state?: string }>;
    request?: (opts: { name: string }) => Promise<{ state?: string }>;
  };
  Contacts?: CapacitorContactsPlugin;
  SmsManager?: CapacitorSmsPlugin;
  Sms?: CapacitorSmsPlugin;
  Clipboard?: CapacitorClipboardPlugin;
  LocalNotifications?: CapacitorLocalNotificationsPlugin;
  Filesystem?: CapacitorFilesystemPlugin;
  Share?: CapacitorSharePlugin;
}

export interface CapacitorGlobalLike {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: CapacitorPluginsMap;
}

interface CordovaSmsPlugin {
  send?: (
    phone: string | string[],
    message: string,
    options: Record<string, unknown>,
    success: () => void,
    error: (err: unknown) => void
  ) => void;
  hasPermission?: (success: (has: boolean) => void, error?: (err: unknown) => void) => void;
  requestPermission?: (success: () => void, error?: (err: unknown) => void) => void;
}

export interface NavigatorWithContacts extends Navigator {
  contacts?: {
    select?: (
      properties: Array<'name' | 'tel' | 'email'>,
      options?: { multiple?: boolean }
    ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
    find?: (
      fields: string[],
      onSuccess: (contacts: unknown[]) => void,
      onError: (err: unknown) => void,
      options?: Record<string, unknown>
    ) => void;
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobalLike;
    ClubManNative?: NativeAndroidBridge;
    ClubManAndroid?: NativeAndroidBridge;
    DialogueAndroid?: NativeAndroidBridge;
    AndroidBridge?: NativeAndroidBridge;
    Android?: NativeAndroidBridge;
    sms?: CordovaSmsPlugin;
    cordova?: {
      plugins?: {
        permissions?: {
          checkPermission?: (
            perm: string,
            onSuccess: (status: { hasPermission?: boolean }) => void,
            onError?: (err: unknown) => void
          ) => void;
          requestPermission?: (
            perm: string,
            onSuccess: (status: { hasPermission?: boolean }) => void,
            onError?: (err: unknown) => void
          ) => void;
          requestPermissions?: (
            perms: string[],
            onSuccess: (status: { hasPermission?: boolean }) => void,
            onError?: (err: unknown) => void
          ) => void;
        };
      };
    };
  }
}

export const MOBILE_PERMISSIONS_EVENT = 'dialogue:permissions-changed';

const ANDROID_MANIFEST_MAP: Record<MobilePermissionKey, string> = {
  contacts: 'android.permission.READ_CONTACTS',
  phone: 'android.permission.CALL_PHONE',
  sms: 'android.permission.SEND_SMS',
  notifications: 'android.permission.POST_NOTIFICATIONS',
  storage: 'android.permission.WRITE_EXTERNAL_STORAGE',
};

const PERMISSION_PERSIAN_LABELS: Record<MobilePermissionKey, string> = {
  contacts: 'دفتر تلفن و مخاطبین',
  phone: 'تماس تلفنی',
  sms: 'ارسال پیامک مستقیم',
  notifications: 'اعلان و هشدارها',
  storage: 'حافظه و فایل‌ها',
};

function toAsciiDigits(value: string): string {
  return String(value)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function normalizeDialDigits(phone: string): string {
  return toAsciiDigits(phone).replace(/[^\d+]/g, '').trim();
}

export function getCapacitorPlugins(): CapacitorPluginsMap | null {
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins ?? null;
}

export function isCapacitorNativeRuntime(): boolean {
  if (typeof window === 'undefined' || !window.Capacitor) return false;
  try {
    if (typeof window.Capacitor.isNativePlatform === 'function') {
      return Boolean(window.Capacitor.isNativePlatform());
    }
    if (typeof window.Capacitor.getPlatform === 'function') {
      return window.Capacitor.getPlatform() !== 'web';
    }
  } catch {
    // ignore
  }
  return Boolean(window.Capacitor.Plugins);
}

export function getNativeAndroidBridge(): NativeAndroidBridge | null {
  if (typeof window === 'undefined') return null;
  return (
    window.ClubManNative ??
    window.ClubManAndroid ??
    window.DialogueAndroid ??
    window.AndroidBridge ??
    window.Android ??
    null
  );
}

export function emitPermissionsChanged(
  key?: MobilePermissionKey,
  status?: MobilePermissionStatus
): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(MOBILE_PERMISSIONS_EVENT, { detail: { key, status } }));
  } catch {
    // ignore
  }
}

export function normalizePermissionResult(raw: unknown): MobilePermissionStatus | null {
  if (raw === true || raw === 'granted' || raw === 'GRANTED' || raw === 0) {
    return 'granted';
  }
  if (
    raw === 'denied-permanently' ||
    raw === 'permanentlyDenied' ||
    raw === 'never_ask_again' ||
    raw === 'restricted'
  ) {
    return 'denied-permanently';
  }
  if (raw === false || raw === 'denied' || raw === 'DENIED') {
    return 'denied';
  }
  if (raw === 'prompt' || raw === 'prompt-with-rationale' || raw === 'default' || raw === 'PROMPT') {
    return 'prompt';
  }
  return null;
}

export function classifyDeviceError(
  error: unknown,
  permissionLabel = 'این قابلیت'
): { code: DeviceActionErrorCode; message: string } {
  const name = error instanceof Error ? error.name : '';
  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : '';
  const lower = `${name} ${rawMsg}`.toLowerCase();

  if (
    name === 'AbortError' ||
    lower.includes('cancel') ||
    lower.includes('dismissed') ||
    lower.includes('user aborted')
  ) {
    return {
      code: 'cancelled',
      message: 'عملیات توسط کاربر لغو شد.',
    };
  }

  if (
    lower.includes('never_ask_again') ||
    lower.includes('permanently') ||
    lower.includes('settings')
  ) {
    return {
      code: 'permission-permanently-denied',
      message: `دسترسی ${permissionLabel} به‌صورت دائمی مسدود است؛ لطفاً از تنظیمات دستگاه (برنامه‌ها > مجوزها) آن را فعال کنید.`,
    };
  }

  if (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    lower.includes('permission') ||
    lower.includes('denied') ||
    lower.includes('unauthorized')
  ) {
    return {
      code: 'permission-denied',
      message: `مجوز دسترسی به ${permissionLabel} تایید نشد.`,
    };
  }

  if (
    lower.includes('not implemented') ||
    lower.includes('unavailable') ||
    lower.includes('not supported')
  ) {
    return {
      code: 'unsupported',
      message: `${permissionLabel} در این محیط پشتیبانی نمی‌شود.`,
    };
  }

  return {
    code: 'plugin-error',
    message: rawMsg.trim()
      ? `خطا در اجرای ${permissionLabel}: ${rawMsg.trim()}`
      : `خطا در اجرای ${permissionLabel}.`,
  };
}

export function buildPermissionMessage(
  key: MobilePermissionKey,
  status: MobilePermissionStatus
): string {
  const label = PERMISSION_PERSIAN_LABELS[key];
  switch (status) {
    case 'granted':
      return `مجوز ${label} فعال و تایید شده است.`;
    case 'denied-permanently':
      return `مجوز ${label} مسدود شده است؛ لطفاً از تنظیمات اندروید/مرورگر دسترسی را فعال کنید.`;
    case 'denied':
      return `مجوز ${label} رد شد و در دسترس نیست.`;
    case 'prompt':
      return `برای استفاده از ${label} تایید شما نیاز است.`;
    case 'unsupported':
    default:
      if (key === 'sms') {
        return 'دسترسی مستقیم پیامک در مرورگر وب فعال نیست؛ هنگام ارسال، برنامه پیام‌رسان دستگاه باز می‌شود.';
      }
      if (key === 'phone') {
        return 'تماس مستقیم درون‌برنامه‌ای در مرورگر وب فعال نیست؛ هنگام لمس، شماره‌گیر گوشی باز می‌شود.';
      }
      if (key === 'contacts') {
        return 'در این مرورگر امکان خواندن مستقیم دفترتلفن وجود ندارد؛ می‌توانید از فایل JSON/CSV استفاده کنید.';
      }
      if (key === 'storage') {
        return 'در مرورگر وب ذخیره فایل از طریق دانلود استاندارد مرورگر انجام می‌شود.';
      }
      return `این مرورگر API مجوز ${label} را پشتیبانی نمی‌کند.`;
  }
}

export function getAndroidRuntimeInfo(): AndroidRuntimeInfo {
  if (typeof navigator === 'undefined') {
    return {
      isAndroid: false,
      androidMajorVersion: null,
      isAndroid8OrOlder: false,
      isWebView: false,
      isCapacitorNative: false,
      hasNativeBridge: false,
      hasContactPicker: false,
      hasDirectSmsBridge: false,
      hasLocalNotificationsPlugin: false,
      hasFilesystemPlugin: false,
      hasClipboardPlugin: false,
    };
  }
  const ua = navigator.userAgent || '';
  const androidMatch = ua.match(/Android\s+(\d+)(?:\.(\d+))?/i);
  const isAndroid = Boolean(androidMatch);
  const androidMajorVersion = androidMatch ? Number(androidMatch[1]) : null;
  const isAndroid8OrOlder = androidMajorVersion !== null && androidMajorVersion <= 8;
  const isWebView = /; wv\)|Version\/\d+\.\d+.*Chrome/i.test(ua);
  const plugins = getCapacitorPlugins();
  const bridge = getNativeAndroidBridge();
  const isCapacitorNative = isCapacitorNativeRuntime();
  const nav = navigator as NavigatorWithContacts;

  const hasWebContactPicker = Boolean(nav.contacts && typeof nav.contacts.select === 'function');
  const hasNativeContacts = Boolean(
    plugins?.Contacts?.getContacts ||
      plugins?.Contacts?.pickContact ||
      bridge?.getContacts ||
      bridge?.getContactsJson ||
      bridge?.pickContact ||
      (nav.contacts && typeof nav.contacts.find === 'function')
  );
  const hasDirectSmsBridge = Boolean(
    plugins?.SmsManager?.send ||
      plugins?.Sms?.send ||
      bridge?.sendSms ||
      bridge?.sendDirectSms ||
      window.sms?.send
  );

  return {
    isAndroid,
    androidMajorVersion,
    isAndroid8OrOlder,
    isWebView,
    isCapacitorNative,
    hasNativeBridge: Boolean(isCapacitorNative || bridge),
    hasContactPicker: hasWebContactPicker || hasNativeContacts,
    hasDirectSmsBridge,
    hasLocalNotificationsPlugin: Boolean(plugins?.LocalNotifications?.schedule),
    hasFilesystemPlugin: Boolean(plugins?.Filesystem?.writeFile),
    hasClipboardPlugin: Boolean(plugins?.Clipboard?.write),
  };
}

async function resolveMaybePromise<T>(value: T | Promise<T>): Promise<T> {
  return Promise.resolve(value);
}

export async function checkMobilePermission(
  key: MobilePermissionKey
): Promise<MobilePermissionStatus> {
  const plugins = getCapacitorPlugins();
  const bridge = getNativeAndroidBridge();
  const manifestPerm = ANDROID_MANIFEST_MAP[key];

  // 1. Check Capacitor.Plugins FIRST
  if (plugins) {
    try {
      if (key === 'contacts' && plugins.Contacts?.checkPermissions) {
        const res = await plugins.Contacts.checkPermissions();
        const parsed = normalizePermissionResult(res?.contacts);
        if (parsed) return parsed;
      }
      if (key === 'sms') {
        const smsPlugin = plugins.SmsManager ?? plugins.Sms;
        if (smsPlugin?.checkPermissions) {
          const res = await smsPlugin.checkPermissions();
          const parsed = normalizePermissionResult(res?.sms ?? res?.state);
          if (parsed) return parsed;
        }
      }
      if (key === 'notifications' && plugins.LocalNotifications?.checkPermissions) {
        const res = await plugins.LocalNotifications.checkPermissions();
        const parsed = normalizePermissionResult(res?.display);
        if (parsed) return parsed;
      }
      if (key === 'storage' && plugins.Filesystem?.checkPermissions) {
        const res = await plugins.Filesystem.checkPermissions();
        const parsed = normalizePermissionResult(res?.publicStorage);
        if (parsed) return parsed;
      }
      if (plugins.Permissions?.query) {
        const res = await plugins.Permissions.query({ name: key });
        const parsed = normalizePermissionResult(res?.state);
        if (parsed) return parsed;
      }
    } catch {
      // Fall through to native bridge / web checks
    }
  }

  // 2. Check custom Android WebView @JavascriptInterface bridge (ClubManNative / legacy)
  if (bridge) {
    try {
      if (key === 'sms' && typeof bridge.hasSmsPermission === 'function') {
        const granted = Boolean(await resolveMaybePromise(bridge.hasSmsPermission()));
        return granted ? 'granted' : 'prompt';
      }
      if (key === 'contacts' && typeof bridge.hasContactsPermission === 'function') {
        const granted = Boolean(await resolveMaybePromise(bridge.hasContactsPermission()));
        return granted ? 'granted' : 'prompt';
      }
      if (key === 'phone' && typeof bridge.hasPhonePermission === 'function') {
        const granted = Boolean(await resolveMaybePromise(bridge.hasPhonePermission()));
        return granted ? 'granted' : 'prompt';
      }
      if (typeof bridge.checkPermission === 'function') {
        const raw = await resolveMaybePromise(bridge.checkPermission(manifestPerm));
        const parsed = normalizePermissionResult(raw);
        if (parsed) return parsed;
      }
    } catch {
      // fall through
    }
  }

  // 3. Cordova plugins if present
  const cordovaPerms = typeof window !== 'undefined' ? window.cordova?.plugins?.permissions : undefined;
  if (cordovaPerms?.checkPermission) {
    const status = await new Promise<MobilePermissionStatus | null>((resolve) => {
      try {
        cordovaPerms.checkPermission?.(
          manifestPerm,
          (res) => resolve(res?.hasPermission ? 'granted' : 'prompt'),
          () => resolve(null)
        );
      } catch {
        resolve(null);
      }
    });
    if (status) return status;
  }

  if (key === 'sms' && typeof window !== 'undefined' && window.sms?.hasPermission) {
    const status = await new Promise<MobilePermissionStatus | null>((resolve) => {
      try {
        window.sms?.hasPermission?.(
          (has) => resolve(has ? 'granted' : 'prompt'),
          () => resolve(null)
        );
      } catch {
        resolve(null);
      }
    });
    if (status) return status;
  }

  // 4. Web APIs (strict — never fake 'granted')
  if (key === 'notifications') {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'granted') return 'granted';
    if (Notification.permission === 'denied') return 'denied-permanently';
    return 'prompt';
  }

  if (key === 'contacts') {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithContacts) : null;
    if (nav?.contacts && typeof nav.contacts.select === 'function') {
      return 'prompt';
    }
    return 'unsupported';
  }

  if (key === 'storage') {
    return typeof Blob !== 'undefined' ? 'granted' : 'unsupported';
  }

  return 'unsupported';
}

export async function getAllMobilePermissionItems(): Promise<MobilePermissionItem[]> {
  const runtime = getAndroidRuntimeInfo();
  const plugins = getCapacitorPlugins();
  const bridge = getNativeAndroidBridge();
  const [contacts, phone, sms, notifications, storage] = await Promise.all([
    checkMobilePermission('contacts'),
    checkMobilePermission('phone'),
    checkMobilePermission('sms'),
    checkMobilePermission('notifications'),
    checkMobilePermission('storage'),
  ]);

  return [
    {
      key: 'contacts',
      title: 'دسترسی به دفتر تلفن و مخاطبین',
      description: runtime.hasContactPicker
        ? 'وارد کردن مستقیم نام و شماره موبایل از مخاطبین گوشی (Capacitor / Native Bridge / Contact Picker)'
        : 'در مرورگر فعلی انتخابگر مخاطبین پشتیبانی نمی‌شود؛ از فایل JSON/CSV می‌توانید استفاده کنید.',
      androidManifestPermission: ANDROID_MANIFEST_MAP.contacts,
      status: contacts,
      nativeSupported: Boolean(
        plugins?.Contacts ||
          bridge?.getContacts ||
          bridge?.getContactsJson ||
          bridge?.pickContact ||
          runtime.hasContactPicker ||
          window.cordova?.plugins?.permissions
      ),
    },
    {
      key: 'phone',
      title: 'دسترسی به تماس تلفنی',
      description:
        plugins?.Permissions || bridge?.makeCall || window.cordova?.plugins?.permissions
          ? 'برقراری تماس مستقیم از پروفایل اعضا'
          : 'در مرورگر وب با کلیک روی شماره، شماره‌گیر پیش‌فرض گوشی (tel:) باز می‌شود.',
      androidManifestPermission: ANDROID_MANIFEST_MAP.phone,
      status: phone,
      nativeSupported: Boolean(
        plugins?.Permissions || bridge?.makeCall || window.cordova?.plugins?.permissions
      ),
    },
    {
      key: 'sms',
      title: 'دسترسی به ارسال پیامک',
      description: runtime.hasDirectSmsBridge
        ? 'ارسال مستقیم پیامک از درون برنامه (Capacitor / ClubManNative / Bridge)'
        : 'در مرورگر وب با کلیک روی ارسال، ماژول مرکزی اپلیکیشن پیامک گوشی را باز می‌کند.',
      androidManifestPermission: ANDROID_MANIFEST_MAP.sms,
      status: sms,
      nativeSupported: Boolean(
        runtime.hasDirectSmsBridge ||
          bridge?.requestPermission ||
          bridge?.requestRuntimePermissions ||
          window.cordova?.plugins?.permissions
      ),
    },
    {
      key: 'notifications',
      title: 'دسترسی به اعلان و هشدار تایمر',
      description: 'اعلان پایان زمان و هشدارهای اندروید ۸ به بالا (LocalNotifications / Web)',
      androidManifestPermission: ANDROID_MANIFEST_MAP.notifications,
      status: notifications,
      nativeSupported: Boolean(plugins?.LocalNotifications || typeof Notification !== 'undefined'),
    },
    {
      key: 'storage',
      title: 'ذخیره و خروجی فایل‌ها',
      description: runtime.hasFilesystemPlugin
        ? 'ذخیره مستقیم فایل بکاپ و خروجی در حافظه موبایل (Capacitor Filesystem)'
        : 'ذخیره و دریافت بکاپ‌ها از طریق دانلود استاندارد مرورگر انجام می‌شود.',
      androidManifestPermission: ANDROID_MANIFEST_MAP.storage,
      status: storage,
      nativeSupported: Boolean(plugins?.Filesystem || typeof Blob !== 'undefined'),
    },
  ];
}

export async function requestMobilePermission(
  key: MobilePermissionKey
): Promise<PermissionRequestResult> {
  const plugins = getCapacitorPlugins();
  const bridge = getNativeAndroidBridge();
  const manifestPerm = ANDROID_MANIFEST_MAP[key];

  // 1. Capacitor.Plugins FIRST
  if (plugins) {
    try {
      if (key === 'contacts' && plugins.Contacts?.requestPermissions) {
        const res = await plugins.Contacts.requestPermissions();
        const status = normalizePermissionResult(res?.contacts) ?? 'denied';
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: status === 'granted',
          errorCode:
            status === 'denied-permanently'
              ? 'permission-permanently-denied'
              : status === 'denied'
              ? 'permission-denied'
              : undefined,
          message: buildPermissionMessage(key, status),
        };
      }

      if (key === 'sms') {
        const smsPlugin = plugins.SmsManager ?? plugins.Sms;
        if (smsPlugin?.requestPermissions) {
          const res = await smsPlugin.requestPermissions();
          const status = normalizePermissionResult(res?.sms ?? res?.state) ?? 'denied';
          emitPermissionsChanged(key, status);
          return {
            key,
            status,
            granted: status === 'granted',
            errorCode:
              status === 'denied-permanently'
                ? 'permission-permanently-denied'
                : status === 'denied'
                ? 'permission-denied'
                : undefined,
            message: buildPermissionMessage(key, status),
          };
        }
      }

      if (key === 'notifications' && plugins.LocalNotifications?.requestPermissions) {
        const res = await plugins.LocalNotifications.requestPermissions();
        const status = normalizePermissionResult(res?.display) ?? 'denied';
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: status === 'granted',
          errorCode:
            status === 'denied-permanently'
              ? 'permission-permanently-denied'
              : status === 'denied'
              ? 'permission-denied'
              : undefined,
          message: buildPermissionMessage(key, status),
        };
      }

      if (key === 'storage' && plugins.Filesystem?.requestPermissions) {
        const res = await plugins.Filesystem.requestPermissions();
        const status = normalizePermissionResult(res?.publicStorage) ?? 'denied';
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: status === 'granted',
          errorCode:
            status === 'denied-permanently'
              ? 'permission-permanently-denied'
              : status === 'denied'
              ? 'permission-denied'
              : undefined,
          message: buildPermissionMessage(key, status),
        };
      }

      if (plugins.Permissions?.request) {
        const res = await plugins.Permissions.request({ name: key });
        const status = normalizePermissionResult(res?.state) ?? 'denied';
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: status === 'granted',
          errorCode:
            status === 'denied-permanently'
              ? 'permission-permanently-denied'
              : status === 'denied'
              ? 'permission-denied'
              : undefined,
          message: buildPermissionMessage(key, status),
        };
      }
    } catch (err) {
      const classified = classifyDeviceError(err, PERMISSION_PERSIAN_LABELS[key]);
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        const status: MobilePermissionStatus =
          classified.code === 'permission-permanently-denied' ? 'denied-permanently' : 'denied';
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: false,
          errorCode: classified.code,
          message: classified.message,
        };
      }
    }
  }

  // 2. Native Android WebView bridge
  if (bridge) {
    try {
      if (typeof bridge.requestPermission === 'function') {
        const res = await resolveMaybePromise(bridge.requestPermission(manifestPerm));
        const status = normalizePermissionResult(res) ?? (await checkMobilePermission(key));
        emitPermissionsChanged(key, status);
        return {
          key,
          status,
          granted: status === 'granted',
          errorCode:
            status === 'denied-permanently'
              ? 'permission-permanently-denied'
              : status === 'denied'
              ? 'permission-denied'
              : undefined,
          message: buildPermissionMessage(key, status),
        };
      }
      if (typeof bridge.requestPermissions === 'function') {
        await resolveMaybePromise(bridge.requestPermissions(JSON.stringify([manifestPerm])));
        const checked = await checkMobilePermission(key);
        emitPermissionsChanged(key, checked);
        return {
          key,
          status: checked,
          granted: checked === 'granted',
          errorCode:
            checked === 'denied-permanently'
              ? 'permission-permanently-denied'
              : checked === 'denied'
              ? 'permission-denied'
              : checked === 'unsupported'
              ? 'unsupported'
              : undefined,
          message: buildPermissionMessage(key, checked),
        };
      }
      if (typeof bridge.requestRuntimePermissions === 'function') {
        await resolveMaybePromise(bridge.requestRuntimePermissions());
        const checked = await checkMobilePermission(key);
        emitPermissionsChanged(key, checked);
        return {
          key,
          status: checked,
          granted: checked === 'granted',
          errorCode:
            checked === 'denied-permanently'
              ? 'permission-permanently-denied'
              : checked === 'denied'
              ? 'permission-denied'
              : checked === 'unsupported'
              ? 'unsupported'
              : undefined,
          message: buildPermissionMessage(key, checked),
        };
      }
    } catch (err) {
      const classified = classifyDeviceError(err, PERMISSION_PERSIAN_LABELS[key]);
      emitPermissionsChanged(key, 'denied');
      return {
        key,
        status: 'denied',
        granted: false,
        errorCode: classified.code,
        message: classified.message,
      };
    }
  }

  // 3. Cordova plugins
  if (key === 'sms' && typeof window !== 'undefined' && window.sms?.requestPermission) {
    const granted = await new Promise<boolean>((resolve) => {
      try {
        window.sms?.requestPermission?.(
          () => resolve(true),
          () => resolve(false)
        );
      } catch {
        resolve(false);
      }
    });
    const status: MobilePermissionStatus = granted ? 'granted' : 'denied';
    emitPermissionsChanged(key, status);
    return {
      key,
      status,
      granted,
      errorCode: granted ? undefined : 'permission-denied',
      message: buildPermissionMessage(key, status),
    };
  }

  const cordovaPerms = typeof window !== 'undefined' ? window.cordova?.plugins?.permissions : undefined;
  if (cordovaPerms?.requestPermission) {
    const status = await new Promise<MobilePermissionStatus>((resolve) => {
      try {
        cordovaPerms.requestPermission?.(
          manifestPerm,
          (res) => resolve(res?.hasPermission ? 'granted' : 'denied'),
          () => resolve('denied')
        );
      } catch {
        resolve('denied');
      }
    });
    emitPermissionsChanged(key, status);
    return {
      key,
      status,
      granted: status === 'granted',
      errorCode: status === 'granted' ? undefined : 'permission-denied',
      message: buildPermissionMessage(key, status),
    };
  }

  // 4. Web fallback (honest — never report 'granted' when unsupported)
  if (key === 'notifications') {
    if (typeof Notification === 'undefined') {
      return {
        key,
        status: 'unsupported',
        granted: false,
        errorCode: 'unsupported',
        message: buildPermissionMessage(key, 'unsupported'),
      };
    }
    if (Notification.permission === 'denied') {
      emitPermissionsChanged(key, 'denied-permanently');
      return {
        key,
        status: 'denied-permanently',
        granted: false,
        errorCode: 'permission-permanently-denied',
        message: buildPermissionMessage(key, 'denied-permanently'),
      };
    }
    try {
      const res = await Notification.requestPermission();
      const status: MobilePermissionStatus =
        res === 'granted'
          ? 'granted'
          : res === 'denied'
          ? 'denied-permanently'
          : 'prompt';
      emitPermissionsChanged(key, status);
      return {
        key,
        status,
        granted: status === 'granted',
        errorCode:
          status === 'denied-permanently'
            ? 'permission-permanently-denied'
            : undefined,
        message: buildPermissionMessage(key, status),
      };
    } catch (err) {
      const classified = classifyDeviceError(err, PERMISSION_PERSIAN_LABELS[key]);
      return {
        key,
        status: 'denied',
        granted: false,
        errorCode: classified.code,
        message: classified.message,
      };
    }
  }

  const checked = await checkMobilePermission(key);
  emitPermissionsChanged(key, checked);
  return {
    key,
    status: checked,
    granted: checked === 'granted',
    errorCode: checked === 'unsupported' ? 'unsupported' : undefined,
    message: buildPermissionMessage(key, checked),
  };
}

export async function requestEssentialMobilePermissions(): Promise<{
  items: MobilePermissionItem[];
  results: PermissionRequestResult[];
  grantedCount: number;
  deniedCount: number;
  unsupportedCount: number;
}> {
  const bridge = getNativeAndroidBridge();
  const essentialKeys: MobilePermissionKey[] = [
    'contacts',
    'phone',
    'sms',
    'notifications',
    'storage',
  ];

  let handledBatchNative = false;

  if (bridge && typeof bridge.requestPermissions === 'function') {
    try {
      await resolveMaybePromise(
        bridge.requestPermissions(
          JSON.stringify(essentialKeys.map((k) => ANDROID_MANIFEST_MAP[k]))
        )
      );
      handledBatchNative = true;
    } catch {
      // fall through
    }
  } else if (bridge && typeof bridge.requestRuntimePermissions === 'function') {
    try {
      await resolveMaybePromise(bridge.requestRuntimePermissions());
      handledBatchNative = true;
    } catch {
      // fall through
    }
  }

  const cordovaPerms = typeof window !== 'undefined' ? window.cordova?.plugins?.permissions : undefined;
  if (!handledBatchNative && cordovaPerms?.requestPermissions) {
    await new Promise<void>((resolve) => {
      try {
        cordovaPerms.requestPermissions?.(
          essentialKeys.map((k) => ANDROID_MANIFEST_MAP[k]),
          () => resolve(),
          () => resolve()
        );
        handledBatchNative = true;
      } catch {
        resolve();
      }
    });
  }

  const results: PermissionRequestResult[] = [];
  if (handledBatchNative) {
    for (const key of essentialKeys) {
      const status = await checkMobilePermission(key);
      emitPermissionsChanged(key, status);
      results.push({
        key,
        status,
        granted: status === 'granted',
        errorCode:
          status === 'denied-permanently'
            ? 'permission-permanently-denied'
            : status === 'denied'
            ? 'permission-denied'
            : status === 'unsupported'
            ? 'unsupported'
            : undefined,
        message: buildPermissionMessage(key, status),
      });
    }
  } else {
    for (const key of essentialKeys) {
      results.push(await requestMobilePermission(key));
    }
  }

  const items = await getAllMobilePermissionItems();
  const grantedCount = items.filter((item) => item.status === 'granted').length;
  const deniedCount = items.filter(
    (item) => item.status === 'denied' || item.status === 'denied-permanently'
  ).length;
  const unsupportedCount = items.filter((item) => item.status === 'unsupported').length;

  return { items, results, grantedCount, deniedCount, unsupportedCount };
}

/**
 * Initiates a phone call using native Android bridge if present, else standard `tel:` link.
 */
export async function initiatePhoneCall(phone: string): Promise<{
  ok: boolean;
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}> {
  const dial = normalizeDialDigits(phone);
  if (!dial) {
    return {
      ok: false,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر نیست.',
    };
  }

  const bridge = getNativeAndroidBridge();
  if (bridge?.makeCall) {
    try {
      const perm = await requestMobilePermission('phone');
      if (perm.status === 'denied' || perm.status === 'denied-permanently') {
        return {
          ok: false,
          errorCode: perm.errorCode,
          errorMessage: perm.message,
        };
      }
      const res = await resolveMaybePromise(bridge.makeCall(dial));
      if (res === true || res === 'ok') return { ok: true };
    } catch {
      // fall back to tel: link
    }
  }

  if (typeof document !== 'undefined') {
    const anchor = document.createElement('a');
    anchor.href = `tel:${dial}`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return { ok: true };
  }

  return {
    ok: false,
    errorCode: 'unsupported',
    errorMessage: 'برقراری تماس در این محیط در دسترس نیست.',
  };
}
