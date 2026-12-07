/**
 * ============================================================================
 * CENTRALIZED DIRECT SMS SENDING MODULE (src/utils/mobileSms.ts)
 * ============================================================================
 * ALL SMS sending across the entire application routes exclusively through
 * this module.
 *
 * Transport priority:
 *   1. Capacitor.Plugins.SmsManager / Capacitor.Plugins.Sms
 *   2. Native Android 8+ WebView @JavascriptInterface bridge
 *   3. Cordova SMS plugin (window.sms.send)
 *   4. Android 8+ / Web Intent URI fallback (`sms:<recipient>?body=<encoded>`)
 */

// این بخش برای Capacitor آماده شده
import {
  classifyDeviceError,
  DeviceActionErrorCode,
  emitPermissionsChanged,
  getCapacitorPlatform,
  getCapacitorPlugins,
  getNativeAndroidBridge,
  normalizePermissionResult,
  requestMobilePermission,
} from './mobilePermissions';

export type SmsTransportMode =
  | 'capacitor'
  | 'native-bridge'
  | 'cordova'
  | 'intent-fallback';

export interface SmsSendRequest {
  phone: string;
  message: string;
  requestPermissionIfNeeded?: boolean;
}

export interface SmsBatchItem {
  id?: string | number;
  label?: string;
  phone: string;
  message: string;
}

export interface SmsDispatchResult {
  ok: boolean;
  mode: SmsTransportMode;
  sentCount: number;
  failedPhones?: string[];
  intentUri?: string;
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

export interface SmsCapabilityInfo {
  mode: SmsTransportMode;
  supportsSilentDirectSend: boolean;
}

function toAsciiDigits(value: string): string {
  return String(value)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

export function normalizeSmsRecipientPhone(phone: string): string {
  const ascii = toAsciiDigits(phone).replace(/[^\d+]/g, '').trim();
  if (!ascii) return '';
  if (ascii.startsWith('+98')) return `0${ascii.slice(3)}`;
  if (ascii.startsWith('0098')) return `0${ascii.slice(4)}`;
  if (/^98\d{10}$/.test(ascii)) return `0${ascii.slice(2)}`;
  return ascii;
}

export function getSmsDispatchCapability(): SmsCapabilityInfo {
  if (typeof window === 'undefined') {
    return { mode: 'intent-fallback', supportsSilentDirectSend: false };
  }
  const plugins = getCapacitorPlugins();
  if (plugins?.SmsManager?.send || plugins?.Sms?.send) {
    return { mode: 'capacitor', supportsSilentDirectSend: true };
  }
  const bridge = getNativeAndroidBridge();
  if (bridge && typeof bridge.sendSms === 'function') {
    return { mode: 'native-bridge', supportsSilentDirectSend: true };
  }
  if (window.sms && typeof window.sms.send === 'function') {
    return { mode: 'cordova', supportsSilentDirectSend: true };
  }
  return { mode: 'intent-fallback', supportsSilentDirectSend: false };
}

export function canSendDirectSmsInApp(): boolean {
  return getSmsDispatchCapability().supportsSilentDirectSend;
}

// این بخش برای Capacitor آماده شده
export function buildSmsIntentUri(
  recipients: string | string[],
  message: string
): string {
  const rawList = Array.isArray(recipients) ? recipients : [recipients];
  const seen = new Set<string>();
  const normalizedList: string[] = [];

  for (const raw of rawList) {
    const dial = normalizeSmsRecipientPhone(raw);
    if (dial && !seen.has(dial)) {
      seen.add(dial);
      normalizedList.push(dial);
    }
  }

  if (normalizedList.length === 0) return '';
  const body = message.trim();
  const joinedRecipients = normalizedList.join(',');
  if (!body) return `sms:${joinedRecipients}`;

  // iOS Safari / WebKit prefers `&body=` while Android expects `?body=`
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos =
    getCapacitorPlatform() === 'ios' || /iphone|ipad|ipod/i.test(ua);
  const separator = isIos ? '&' : '?';
  return `sms:${joinedRecipients}${separator}body=${encodeURIComponent(body)}`;
}

export function triggerSmsIntentUri(uri: string): boolean {
  if (!uri || typeof document === 'undefined') return false;
  const link = document.createElement('a');
  link.href = uri;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

/**
 * این بخش برای Capacitor آماده شده
 * مسیر ۱ (امن - اندروید و iOS): باز کردن صفحه SMS پیش‌فرض گوشی با شماره و متن از پیش پر شده.
 * بدون نیاز به مجوز حساس SEND_SMS و کاملاً منطبق با قوانین گوگل پلی و اپل استور.
 */
export async function openSmsComposer(params: {
  phones: string | string[];
  message: string;
}): Promise<SmsDispatchResult> {
  const rawList = Array.isArray(params.phones) ? params.phones : [params.phones];
  const seen = new Set<string>();
  const normalizedList: string[] = [];
  for (const raw of rawList) {
    const dial = normalizeSmsRecipientPhone(raw);
    if (dial && !seen.has(dial)) {
      seen.add(dial);
      normalizedList.push(dial);
    }
  }

  if (normalizedList.length === 0) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر برای ارسال پیامک وجود ندارد.',
    };
  }

  const body = params.message.trim();
  const plugins = getCapacitorPlugins();

  // Check native SmsComposer plugin if installed in Capacitor
  if (plugins?.SmsComposer?.open) {
    try {
      await plugins.SmsComposer.open({ numbers: normalizedList, body });
      return { ok: true, mode: 'capacitor', sentCount: normalizedList.length };
    } catch {
      // fall through to URI composer
    }
  }

  const capSms = plugins?.SmsManager ?? plugins?.Sms;
  if (capSms?.openComposer) {
    try {
      await capSms.openComposer({
        numbers: normalizedList,
        number: normalizedList[0],
        body,
        message: body,
      });
      return { ok: true, mode: 'capacitor', sentCount: normalizedList.length };
    } catch {
      // fall through to URI composer
    }
  }

  const intentUri = buildSmsIntentUri(normalizedList, body);
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: triggered ? normalizedList.length : 0,
    intentUri,
    errorCode: triggered ? undefined : 'unsupported',
    errorMessage: triggered
      ? undefined
      : 'امکان بازکردن صفحه پیامک سیستم در این دستگاه وجود ندارد.',
  };
}

function isBridgeSuccess(result: unknown): boolean {
  if (result === true || result === 'ok' || result === 'OK' || result === 'sent') {
    return true;
  }
  if (result && typeof result === 'object') {
    const obj = result as { ok?: unknown; success?: unknown };
    return Boolean(obj.ok ?? obj.success);
  }
  if (typeof result === 'string') {
    try {
      const parsed = JSON.parse(result) as { ok?: unknown; success?: unknown };
      if (typeof parsed === 'object' && parsed !== null) {
        return Boolean(parsed.ok ?? parsed.success);
      }
    } catch {
      return result.toLowerCase() !== 'false' && result.toLowerCase() !== 'error';
    }
  }
  return false;
}

/**
 * این بخش برای Capacitor آماده شده
 * مسیر ۲ (پیشرفته - فقط اندروید با مجوز SEND_SMS):
 * ارسال مستقیم پیامک از داخل برنامه بدون ترک اپلیکیشن (روی iOS پشتیبانی نمی‌شود).
 */
export async function sendSmsDirectAndroid({
  phone,
  message,
  requestPermissionIfNeeded = true,
}: SmsSendRequest): Promise<SmsDispatchResult> {
  if (getCapacitorPlatform() === 'ios') {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'unsupported',
      errorMessage: 'ارسال مستقیم پیامک (SEND_SMS) در iOS مجاز نیست؛ از مسیر Composer استفاده کنید.',
    };
  }
  return sendDirectSms({ phone, message, requestPermissionIfNeeded });
}

/**
 * این بخش برای Capacitor آماده شده
 * انتخاب هوشمند بین مسیر امن (Composer) و مسیر پیشرفته (ارسال مستقیم اندروید).
 */
export async function dispatchSmsWithFallback(params: {
  phones: string | string[];
  message: string;
  preferredMode?: 'auto' | 'composer' | 'direct-android';
  fallbackToComposer?: boolean;
}): Promise<SmsDispatchResult> {
  const {
    phones,
    message,
    preferredMode = 'auto',
    fallbackToComposer = true,
  } = params;
  const list = Array.isArray(phones) ? phones : [phones];

  if (preferredMode === 'composer') {
    return openSmsComposer({ phones: list, message });
  }

  const isIos = getCapacitorPlatform() === 'ios';
  const canDirect = !isIos && canSendDirectSmsInApp();

  if (canDirect) {
    if (list.length === 1) {
      const res = await sendDirectSms({ phone: list[0], message });
      if (res.ok || !fallbackToComposer) return res;
    } else {
      const res = await sendGroupBroadcastSms({ phones: list, message });
      if (res.ok || !fallbackToComposer) return res;
    }
  } else if (preferredMode === 'direct-android' && !fallbackToComposer) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'unsupported',
      errorMessage: 'ارسال مستقیم پیامک فقط در نسخه اندرویدی دارای مجوز SEND_SMS فعال است.',
    };
  }

  return openSmsComposer({ phones: list, message });
}

/**
 * CENTRALIZED SINGLE SMS DISPATCHER
 * Checks Capacitor.Plugins (SmsManager / Sms) FIRST, then native Android bridge / Cordova,
 * and falls back seamlessly to safe SMS Composer (`sms:` URI).
 */
export async function sendDirectSms({
  phone,
  message,
  requestPermissionIfNeeded = true,
}: SmsSendRequest): Promise<SmsDispatchResult> {
  const dial = normalizeSmsRecipientPhone(phone);
  const body = message.trim();

  if (!dial) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر برای ارسال پیامک وجود ندارد.',
    };
  }

  // 1. Capacitor.Plugins FIRST
  const plugins = getCapacitorPlugins();
  const capSms = plugins?.SmsManager ?? plugins?.Sms;
  if (capSms?.send) {
    try {
      if (requestPermissionIfNeeded && capSms.requestPermissions) {
        const permRes = await capSms.requestPermissions();
        const status = normalizePermissionResult(permRes?.sms ?? permRes?.state);
        if (status === 'denied' || status === 'denied-permanently') {
          emitPermissionsChanged('sms', status);
          return {
            ok: false,
            mode: 'capacitor',
            sentCount: 0,
            failedPhones: [dial],
            errorCode:
              status === 'denied-permanently'
                ? 'permission-permanently-denied'
                : 'permission-denied',
            errorMessage:
              status === 'denied-permanently'
                ? 'مجوز ارسال پیامک (SEND_SMS) در تنظیمات دستگاه مسدود است.'
                : 'مجوز ارسال پیامک (SEND_SMS) توسط شما رد شد.',
          };
        }
      }

      await capSms.send({
        numbers: [dial],
        text: body,
        number: dial,
        message: body,
      });
      emitPermissionsChanged('sms', 'granted');
      return { ok: true, mode: 'capacitor', sentCount: 1 };
    } catch (err) {
      const classified = classifyDeviceError(err, 'ارسال پیامک');
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        emitPermissionsChanged(
          'sms',
          classified.code === 'permission-permanently-denied' ? 'denied-permanently' : 'denied'
        );
        return {
          ok: false,
          mode: 'capacitor',
          sentCount: 0,
          failedPhones: [dial],
          errorCode: classified.code,
          errorMessage: classified.message,
        };
      }
      // On non-permission plugin error / unimplemented web shim, fall through to bridge/intent
    }
  }

  // 2. Native Android WebView @JavascriptInterface bridge
  const bridge = getNativeAndroidBridge();
  if (bridge && typeof bridge.sendSms === 'function') {
    if (requestPermissionIfNeeded) {
      const perm = await requestMobilePermission('sms');
      if (perm.status === 'denied' || perm.status === 'denied-permanently') {
        return {
          ok: false,
          mode: 'native-bridge',
          sentCount: 0,
          failedPhones: [dial],
          errorCode: perm.errorCode,
          errorMessage: perm.message,
        };
      }
    }
    try {
      const res = await Promise.resolve(bridge.sendSms(dial, body));
      if (isBridgeSuccess(res) || res === undefined) {
        return {
          ok: true,
          mode: 'native-bridge',
          sentCount: 1,
        };
      }
    } catch {
      // fall through to Cordova / intent fallback
    }
  }

  // 3. Cordova SMS Plugin
  if (typeof window !== 'undefined' && window.sms?.send) {
    const cordovaSent = await new Promise<boolean>((resolve) => {
      try {
        window.sms?.send?.(
          dial,
          body,
          { replaceLineBreaks: false, android: { intent: '' } },
          () => resolve(true),
          () => resolve(false)
        );
      } catch {
        resolve(false);
      }
    });
    if (cordovaSent) {
      return { ok: true, mode: 'cordova', sentCount: 1 };
    }
  }

  // 4. Web / Android 8+ Standard SMS Intent URI fallback
  const intentUri = buildSmsIntentUri(dial, body);
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: triggered ? 1 : 0,
    intentUri,
    errorCode: triggered ? undefined : 'unsupported',
    errorMessage: triggered
      ? undefined
      : 'امکان بازکردن برنامه پیامک در این دستگاه وجود ندارد.',
  };
}

/**
 * CENTRALIZED BATCH PERSONALIZED SMS DISPATCHER (e.g., Role Distribution)
 */
export async function sendBatchPersonalizedSms(
  items: SmsBatchItem[],
  options?: {
    delayMs?: number;
    onItemSent?: (item: SmsBatchItem, index: number) => void;
    onItemFailed?: (item: SmsBatchItem, index: number) => void;
  }
): Promise<SmsDispatchResult> {
  const validItems = items
    .map((item) => ({
      ...item,
      phone: normalizeSmsRecipientPhone(item.phone),
      message: item.message.trim(),
    }))
    .filter((item) => Boolean(item.phone && item.message));

  if (validItems.length === 0) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'گیرنده معتبری برای ارسال پیامک انتخاب نشده است.',
    };
  }

  const capability = getSmsDispatchCapability();
  if (!capability.supportsSilentDirectSend) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
    };
  }

  const perm = await requestMobilePermission('sms');
  if (perm.status === 'denied' || perm.status === 'denied-permanently') {
    return {
      ok: false,
      mode: capability.mode,
      sentCount: 0,
      failedPhones: validItems.map((i) => i.phone),
      errorCode: perm.errorCode,
      errorMessage: perm.message,
    };
  }

  const bridge = getNativeAndroidBridge();
  if (capability.mode === 'native-bridge' && bridge && typeof bridge.sendBatchSms === 'function') {
    try {
      const payload = JSON.stringify(
        validItems.map((i) => ({ phone: i.phone, message: i.message, label: i.label ?? '' }))
      );
      const res = await Promise.resolve(bridge.sendBatchSms(payload));
      if (isBridgeSuccess(res) || res === undefined) {
        validItems.forEach((item, idx) => options?.onItemSent?.(item, idx));
        return {
          ok: true,
          mode: 'native-bridge',
          sentCount: validItems.length,
        };
      }
    } catch {
      // fall through to sequential direct dispatch
    }
  }

  const failedPhones: string[] = [];
  let sentCount = 0;
  let lastErrorCode: DeviceActionErrorCode | undefined;
  let lastErrorMessage: string | undefined;
  const delayMs = Math.max(80, options?.delayMs ?? 140);

  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i];
    const res = await sendDirectSms({
      phone: item.phone,
      message: item.message,
      requestPermissionIfNeeded: false,
    });
    if (res.ok && res.mode !== 'intent-fallback') {
      sentCount += 1;
      options?.onItemSent?.(item, i);
    } else {
      failedPhones.push(item.phone);
      lastErrorCode = res.errorCode ?? lastErrorCode;
      lastErrorMessage = res.errorMessage ?? lastErrorMessage;
      options?.onItemFailed?.(item, i);
      if (
        res.errorCode === 'permission-denied' ||
        res.errorCode === 'permission-permanently-denied'
      ) {
        break;
      }
    }
    if (i < validItems.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    }
  }

  return {
    ok: sentCount > 0,
    mode: capability.mode,
    sentCount,
    failedPhones: failedPhones.length > 0 ? failedPhones : undefined,
    errorCode: sentCount > 0 ? undefined : lastErrorCode,
    errorMessage: sentCount > 0 ? undefined : lastErrorMessage,
  };
}

/**
 * CENTRALIZED GROUP BROADCAST SMS DISPATCHER (same message to multiple recipients).
 */
export async function sendGroupBroadcastSms(params: {
  phones: string[];
  message: string;
}): Promise<SmsDispatchResult> {
  const uniquePhones: string[] = [];
  const seen = new Set<string>();
  for (const raw of params.phones) {
    const dial = normalizeSmsRecipientPhone(raw);
    if (dial && !seen.has(dial)) {
      seen.add(dial);
      uniquePhones.push(dial);
    }
  }

  const body = params.message.trim();
  if (uniquePhones.length === 0) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'حداقل یک شماره تماس معتبر انتخاب کنید.',
    };
  }

  const capability = getSmsDispatchCapability();
  if (capability.supportsSilentDirectSend && body) {
    return sendBatchPersonalizedSms(
      uniquePhones.map((phone) => ({ phone, message: body }))
    );
  }

  const intentUri = buildSmsIntentUri(uniquePhones, body);
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: triggered ? uniquePhones.length : 0,
    intentUri,
    errorCode: triggered ? undefined : 'unsupported',
    errorMessage: triggered ? undefined : 'بازکردن برنامه پیامک ناموفق بود.',
  };
}
