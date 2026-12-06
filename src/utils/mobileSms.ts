/**
 * ============================================================================
 * CENTRALIZED DIRECT SMS SENDING MODULE (src/utils/mobileSms.ts)
 * ============================================================================
 * ALL SMS sending across the entire application routes exclusively through
 * this module.
 *
 * Transport priority:
 *   1. Capacitor.Plugins.SmsManager / Capacitor.Plugins.Sms
 *   2. Native Android 8+ WebView @JavascriptInterface bridge (ClubManNative.sendDirectSms / sendSms)
 *   3. Cordova SMS plugin (window.sms.send)
 *   4. Android 8+ / Web Intent URI fallback (`sms:<recipient>?body=<encoded>`)
 */

import {
  checkMobilePermission,
  classifyDeviceError,
  DeviceActionErrorCode,
  emitPermissionsChanged,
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
  openedInComposer?: boolean;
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

function getNativeSingleSmsSender() {
  const bridge = getNativeAndroidBridge();
  if (!bridge) return null;
  if (typeof bridge.sendDirectSms === 'function') {
    return bridge.sendDirectSms.bind(bridge);
  }
  if (typeof bridge.sendSms === 'function') {
    return bridge.sendSms.bind(bridge);
  }
  return null;
}

export function getSmsDispatchCapability(): SmsCapabilityInfo {
  if (typeof window === 'undefined') {
    return { mode: 'intent-fallback', supportsSilentDirectSend: false };
  }
  const plugins = getCapacitorPlugins();
  if (plugins?.SmsManager?.send || plugins?.Sms?.send) {
    return { mode: 'capacitor', supportsSilentDirectSend: true };
  }
  if (getNativeSingleSmsSender()) {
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
  return body
    ? `sms:${joinedRecipients}?body=${encodeURIComponent(body)}`
    : `sms:${joinedRecipients}`;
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
 * CENTRALIZED SINGLE SMS DISPATCHER
 * Checks Capacitor.Plugins (SmsManager / Sms) FIRST, then native Android bridge
 * (ClubManNative.sendDirectSms / sendSms) / Cordova, and falls back to Web `sms:` intent URI.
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
    }
  }

  // 2. Native Android WebView @JavascriptInterface bridge
  const nativeSend = getNativeSingleSmsSender();
  if (nativeSend) {
    if (requestPermissionIfNeeded) {
      const currentPerm = await checkMobilePermission('sms');
      if (currentPerm !== 'granted') {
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
    }
    try {
      const res = await Promise.resolve(nativeSend(dial, body));
      if (isBridgeSuccess(res)) {
        emitPermissionsChanged('sms', 'granted');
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
      emitPermissionsChanged('sms', 'granted');
      return { ok: true, mode: 'cordova', sentCount: 1 };
    }
  }

  // 4. Web / Android 8+ Standard SMS Intent URI fallback
  const intentUri = buildSmsIntentUri(dial, body);
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: 0,
    openedInComposer: triggered,
    intentUri,
    errorCode: triggered ? undefined : 'unsupported',
    errorMessage: triggered
      ? 'برنامه پیامک دستگاه باز شد؛ ارسال نهایی را در برنامه پیامک تایید کنید.'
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
    const firstItem = validItems[0];
    const intentUri = buildSmsIntentUri(firstItem.phone, firstItem.message);
    const triggered = triggerSmsIntentUri(intentUri);
    return {
      ok: triggered,
      mode: 'intent-fallback',
      sentCount: 0,
      openedInComposer: triggered,
      intentUri,
      errorCode: triggered ? undefined : 'unsupported',
      errorMessage: triggered
        ? 'ارسال خودکار چندتایی در این محیط در دسترس نیست؛ برنامه پیامک برای اولین گیرنده باز شد.'
        : 'امکان بازکردن برنامه پیامک در این دستگاه وجود ندارد.',
    };
  }

  const currentPerm = await checkMobilePermission('sms');
  if (currentPerm !== 'granted') {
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
  }

  const bridge = getNativeAndroidBridge();
  if (capability.mode === 'native-bridge' && bridge && typeof bridge.sendBatchSms === 'function') {
    try {
      const payload = JSON.stringify(
        validItems.map((i) => ({ phone: i.phone, message: i.message, label: i.label ?? '' }))
      );
      const res = await Promise.resolve(bridge.sendBatchSms(payload));
      if (isBridgeSuccess(res)) {
        emitPermissionsChanged('sms', 'granted');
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
    sentCount: 0,
    openedInComposer: triggered,
    intentUri,
    errorCode: triggered ? undefined : 'unsupported',
    errorMessage: triggered
      ? 'برنامه پیامک دستگاه با لیست گیرندگان باز شد؛ ارسال را در برنامه پیامک تایید کنید.'
      : 'بازکردن برنامه پیامک ناموفق بود.',
  };
}
