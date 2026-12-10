import {
  DeviceActionErrorCode,
  getCapacitorPlatform,
  getCapacitorPlugins,
  getNativeAndroidBridge,
} from './mobilePermissions';


/** Play-safe vs club direct. Stored in preferences.smsDeliveryMode */
export type SmsDeliveryMode = 'direct-android' | 'composer' | 'auto';

const SMS_MODE_STORAGE_KEY = 'godclub_sms_delivery_mode';

export function getSmsDeliveryMode(): SmsDeliveryMode {
  try {
    const raw = localStorage.getItem(SMS_MODE_STORAGE_KEY);
    if (raw === 'direct-android' || raw === 'composer' || raw === 'auto') return raw;
  } catch {}
  return 'auto';
}

export function setSmsDeliveryMode(mode: SmsDeliveryMode): void {
  try {
    localStorage.setItem(SMS_MODE_STORAGE_KEY, mode);
  } catch {}
}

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

export type SmsProgressPhase = 'queued' | 'sending' | 'sent' | 'failed';

export interface SmsProgressEvent {
  phase: SmsProgressPhase;
  phone?: string;
  index?: number;
  total?: number;
  message?: string;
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

function getAndroidSmsBridge(): any {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return (
    w.GodClubAndroid ||
    w.DialogueAndroid ||
    w.AndroidBridge ||
    getNativeAndroidBridge() ||
    null
  );
}

export function getSmsDispatchCapability(): SmsCapabilityInfo {
  if (typeof window === 'undefined') {
    return { mode: 'intent-fallback', supportsSilentDirectSend: false };
  }
  const bridge = getAndroidSmsBridge();
  if (bridge && typeof bridge.sendSms === 'function') {
    return { mode: 'native-bridge', supportsSilentDirectSend: true };
  }
  const plugins = getCapacitorPlugins();
  if (plugins?.SmsManager?.send || plugins?.Sms?.send) {
    return { mode: 'capacitor', supportsSilentDirectSend: true };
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
  if (!body) return `sms:${joinedRecipients}`;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIos = getCapacitorPlatform() === 'ios' || /iphone|ipad|ipod/i.test(ua);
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

export async function openSmsComposer(params: {
  phones: string | string[];
  message: string;
}): Promise<SmsDispatchResult> {
  const rawList = Array.isArray(params.phones) ? params.phones : [params.phones];
  const normalizedList = Array.from(
    new Set(rawList.map(normalizeSmsRecipientPhone).filter(Boolean))
  );
  if (normalizedList.length === 0) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر وجود ندارد.',
    };
  }
  const intentUri = buildSmsIntentUri(normalizedList, params.message.trim());
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: triggered ? normalizedList.length : 0,
    intentUri,
  };
}

export async function sendSms(params: {
  phones: string | string[];
  message: string;
}): Promise<SmsDispatchResult> {
  return dispatchSmsWithFallback({ ...params, preferredMode: 'direct-android' });
}

export async function sendSmsDirectAndroid({
  phone,
  message,
}: SmsSendRequest): Promise<SmsDispatchResult> {
  return sendDirectSms({ phone, message });
}

export async function dispatchSmsWithFallback(params: {
  phones: string | string[];
  message: string;
  preferredMode?: 'auto' | 'composer' | 'direct-android';
  fallbackToComposer?: boolean;
}): Promise<SmsDispatchResult> {
  const { phones, message, preferredMode = 'auto', fallbackToComposer = false } = params;
  const list = Array.isArray(phones) ? phones : [phones];

  const storedMode = getSmsDeliveryMode();
  const effective: 'composer' | 'direct-android' =
    preferredMode === 'composer' || preferredMode === 'direct-android'
      ? preferredMode
      : storedMode === 'composer'
        ? 'composer'
        : 'direct-android';

  // Google Play / policy-safe path
  if (effective === 'composer') {
    return openSmsComposer({ phones: list, message });
  }

  if (canSendDirectSmsInApp()) {
    if (list.length === 1) {
      const res = await sendDirectSms({ phone: list[0], message });
      if (res.ok || !fallbackToComposer) return res;
    } else {
      const res = await sendGroupBroadcastSms({ phones: list, message });
      if (res.ok || !fallbackToComposer) return res;
    }
  }

  if (fallbackToComposer) {
    return openSmsComposer({ phones: list, message });
  }

  return {
    ok: false,
    mode: 'native-bridge',
    sentCount: 0,
    errorCode: 'native-failed',
    errorMessage:
      'ارسال مستقیم ممکن نشد. مجوز SMS، سیم پیش‌فرض پیامک را بررسی کنید یا حالت Composer را در تنظیمات فعال کنید.',
  };
}

export async function sendDirectSms({
  phone,
  message,
  onProgress,
}: SmsSendRequest & {
  onProgress?: (event: SmsProgressEvent) => void;
}): Promise<SmsDispatchResult> {
  const dial = normalizeSmsRecipientPhone(phone);
  const body = message.trim();

  if (!dial) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر نیست.',
    };
  }

  onProgress?.({ phase: 'sending', phone: dial, message: 'در حال ارسال پیامک…' });

  const bridge = getAndroidSmsBridge();
  if (bridge && (typeof bridge.sendSmsAsync === 'function' || typeof bridge.sendSms === 'function')) {
    try {
      try {
        if (typeof bridge.hasSmsPermission === 'function' && !bridge.hasSmsPermission()) {
          if (typeof bridge.requestPermission === 'function') {
            bridge.requestPermission('android.permission.SEND_SMS');
          }
        }
      } catch {
        // ignore
      }

      // Use instant-return native sendSms (queues on background worker — no UI freeze).
      // Radio ACK is handled natively with Toast; JS stays responsive.
      if (typeof bridge.sendSms === 'function') {
        const raw = await Promise.resolve(bridge.sendSms(dial, body));
        const ok = raw === true || raw === 'true' || raw === 1;
        if (ok) {
          onProgress?.({ phase: 'queued', phone: dial, message: 'پیامک در صف ارسال قرار گرفت' });
          return { ok: true, mode: 'native-bridge', sentCount: 1 };
        }
        onProgress?.({ phase: 'failed', phone: dial, message: 'ارسال شروع نشد' });
        return {
          ok: false,
          mode: 'native-bridge',
          sentCount: 0,
          errorCode: 'native-failed',
          errorMessage:
            'ارسال پیامک شروع نشد. مجوز SMS و سیم‌کارت پیش‌فرض پیامک را بررسی کنید.',
        };
      }

      // Optional: async confirmed path (callback) if only sendSmsAsync exists
      if (typeof bridge.sendSmsAsync === 'function') {
        const result = await new Promise<{ ok: boolean; message?: string }>((resolve) => {
          const cbName = `__godclub_sms_cb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
          const timer = window.setTimeout(() => {
            try { delete (window as any)[cbName]; } catch { /* ignore */ }
            resolve({ ok: false, message: 'زمان انتظار ارسال پیامک به پایان رسید.' });
          }, 15000);
          (window as any)[cbName] = (ok: boolean, message?: string) => {
            window.clearTimeout(timer);
            try { delete (window as any)[cbName]; } catch { /* ignore */ }
            resolve({ ok: Boolean(ok), message: message || undefined });
          };
          try {
            bridge.sendSmsAsync(dial, body, cbName);
          } catch {
            window.clearTimeout(timer);
            try { delete (window as any)[cbName]; } catch { /* ignore */ }
            resolve({ ok: false, message: 'خطا در فراخوانی ارسال پیامک.' });
          }
        });
        if (result.ok) return { ok: true, mode: 'native-bridge', sentCount: 1 };
        return {
          ok: false,
          mode: 'native-bridge',
          sentCount: 0,
          errorCode: 'native-failed',
          errorMessage: result.message || 'پیامک توسط شبکه تأیید نشد.',
        };
      }
    } catch (err) {
      return {
        ok: false,
        mode: 'native-bridge',
        sentCount: 0,
        errorCode: 'native-failed',
        errorMessage: 'خطا در ارتباط با سرویس پیامک گوشی.',
      };
    }
  }

  const intentUri = buildSmsIntentUri(dial, body);
  const triggered = triggerSmsIntentUri(intentUri);
  return {
    ok: triggered,
    mode: 'intent-fallback',
    sentCount: triggered ? 1 : 0,
    intentUri,
  };
}

export async function sendBatchPersonalizedSms(
  items: SmsBatchItem[],
  options?: {
    delayMs?: number;
    onItemSent?: (item: SmsBatchItem, index: number) => void;
    onItemFailed?: (item: SmsBatchItem, index: number) => void;
    onProgress?: (event: SmsProgressEvent) => void;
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
      errorMessage: 'گیرنده معتبری انتخاب نشده است.',
    };
  }

  const bridge = getAndroidSmsBridge();
  if (bridge && typeof bridge.sendBatchSms === 'function') {
    try {
      const payload = JSON.stringify(
        validItems.map((i) => ({ phone: i.phone, message: i.message }))
      );
      const ok = Boolean(await Promise.resolve(bridge.sendBatchSms(payload)));
      if (ok) {
        validItems.forEach((item, idx) => options?.onItemSent?.(item, idx));
        return { ok: true, mode: 'native-bridge', sentCount: validItems.length };
      }
    } catch {
      // fallback to loop below
    }
  }

  let sentCount = 0;
  const failedPhones: string[] = [];
  const delayMs = Math.max(150, options?.delayMs ?? 200);

  for (let i = 0; i < validItems.length; i++) {
    const item = validItems[i];
    options?.onProgress?.({
      phase: 'sending',
      phone: item.phone,
      index: i,
      total: validItems.length,
      message: `در حال ارسال ${i + 1} از ${validItems.length}…`,
    });
    const res = await sendDirectSms({
      phone: item.phone,
      message: item.message,
      onProgress: options?.onProgress,
    });
    if (res.ok && res.mode !== 'intent-fallback') {
      sentCount += 1;
      options?.onItemSent?.(item, i);
    } else {
      failedPhones.push(item.phone);
      options?.onItemFailed?.(item, i);
    }
    if (i < validItems.length - 1) {
      await new Promise((r) => window.setTimeout(r, delayMs));
    }
  }

  return {
    ok: sentCount > 0,
    mode: 'native-bridge',
    sentCount,
    failedPhones: failedPhones.length > 0 ? failedPhones : undefined,
    errorMessage: sentCount > 0 ? undefined : 'ارسال گروهی پیامک انجام نشد.',
  };
}

export async function sendGroupBroadcastSms(params: {
  phones: string[];
  message: string;
}): Promise<SmsDispatchResult> {
  const uniquePhones = Array.from(
    new Set(params.phones.map(normalizeSmsRecipientPhone).filter(Boolean))
  );
  const body = params.message.trim();
  if (uniquePhones.length === 0) {
    return {
      ok: false,
      mode: 'intent-fallback',
      sentCount: 0,
      errorCode: 'invalid-input',
      errorMessage: 'شماره تماس معتبر انتخاب کنید.',
    };
  }
  return sendBatchPersonalizedSms(
    uniquePhones.map((phone) => ({ phone, message: body }))
  );
}
