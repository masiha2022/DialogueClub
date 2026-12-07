/**
 * ============================================================================
 * Centralized Mobile Notifications Bridge (src/utils/mobileNotifications.ts)
 * ============================================================================
 * Priority order:
 *   1. Capacitor.Plugins.LocalNotifications (creates Android 8+ NotificationChannel)
 *   2. ServiceWorkerRegistration.showNotification (Android Chrome / PWA standard)
 *   3. Web Notification constructor fallback (Desktop browsers)
 */

import {
  checkMobilePermission,
  classifyDeviceError,
  DeviceActionErrorCode,
  emitPermissionsChanged,
  getCapacitorPlugins,
  MobilePermissionStatus,
  normalizePermissionResult,
  requestMobilePermission,
} from './mobilePermissions';

export interface MobileNotificationRequest {
  title: string;
  body: string;
  id?: number;
  tag?: string;
  channelId?: string;
}

export interface MobileNotificationResult {
  ok: boolean;
  mode: 'capacitor' | 'service-worker' | 'web-notification' | 'unavailable';
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

const DEFAULT_ANDROID_CHANNEL_ID = 'dialogue_timer_alerts';
const DEFAULT_SMALL_ICON = 'ic_launcher_foreground';
let channelInitialized = false;

export async function getNotificationPermissionStatus(): Promise<MobilePermissionStatus> {
  return checkMobilePermission('notifications');
}

export async function requestNotificationPermission() {
  return requestMobilePermission('notifications');
}

async function ensureCapacitorChannel(channelId: string): Promise<void> {
  if (channelInitialized) return;
  const plugins = getCapacitorPlugins();
  if (!plugins?.LocalNotifications?.createChannel) {
    channelInitialized = true;
    return;
  }
  try {
    await plugins.LocalNotifications.createChannel({
      id: channelId,
      name: 'هشدارهای تایمر و بازی ClubMan',
      description: 'اعلان پایان زمان صحبت و هشدارهای مدیر بازی',
      importance: 4, // HIGH importance for Android 8+ (API 26+)
      visibility: 1,
      vibration: false,
    });
    channelInitialized = true;
  } catch {
    // Channel creation optional on older wrappers
  }
}

/**
 * Displays a local notification using Capacitor LocalNotifications FIRST,
 * then ServiceWorkerRegistration.showNotification (Android 8+ Chrome/PWA),
 * then `new Notification` fallback on desktop browsers.
 */
export async function sendMobileNotification(
  req: MobileNotificationRequest
): Promise<MobileNotificationResult> {
  const title = req.title.trim();
  const body = req.body.trim();
  if (!title) {
    return {
      ok: false,
      mode: 'unavailable',
      errorCode: 'invalid-input',
      errorMessage: 'عنوان اعلان خالی است.',
    };
  }

  const channelId = req.channelId || DEFAULT_ANDROID_CHANNEL_ID;
  const plugins = getCapacitorPlugins();

  // 1. Capacitor.Plugins.LocalNotifications FIRST
  if (plugins?.LocalNotifications?.schedule) {
    try {
      if (plugins.LocalNotifications.checkPermissions) {
        const current = await plugins.LocalNotifications.checkPermissions();
        let status = normalizePermissionResult(current?.display);
        if (status === 'prompt' && plugins.LocalNotifications.requestPermissions) {
          const requested = await plugins.LocalNotifications.requestPermissions();
          status = normalizePermissionResult(requested?.display) ?? status;
        }
        if (status === 'denied' || status === 'denied-permanently') {
          emitPermissionsChanged('notifications', status);
          return {
            ok: false,
            mode: 'capacitor',
            errorCode:
              status === 'denied-permanently'
                ? 'permission-permanently-denied'
                : 'permission-denied',
            errorMessage:
              status === 'denied-permanently'
                ? 'مجوز اعلان‌ها در تنظیمات اندروید مسدود است.'
                : 'مجوز ارسال اعلان تایید نشده است.',
          };
        }
      }

      await ensureCapacitorChannel(channelId);
      const notificationId = req.id ?? Math.floor(Date.now() % 2147483000);
      await plugins.LocalNotifications.schedule({
        notifications: [
          {
            id: notificationId,
            title,
            body,
            channelId,
            smallIcon: DEFAULT_SMALL_ICON,
            schedule: { at: new Date(Date.now() + 50) },
          },
        ],
      });
      emitPermissionsChanged('notifications', 'granted');
      return { ok: true, mode: 'capacitor' };
    } catch (err) {
      const classified = classifyDeviceError(err, 'اعلان‌ها');
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        return {
          ok: false,
          mode: 'capacitor',
          errorCode: classified.code,
          errorMessage: classified.message,
        };
      }
      // Fall through to Web notification fallbacks
    }
  }

  // 2. Web Notification check (respect user denial strictly without throwing)
  if (typeof Notification === 'undefined') {
    return {
      ok: false,
      mode: 'unavailable',
      errorCode: 'unsupported',
      errorMessage: 'اعلان سیستمی در این مرورگر/WebView پشتیبانی نمی‌شود.',
    };
  }

  if (Notification.permission === 'denied') {
    return {
      ok: false,
      mode: 'unavailable',
      errorCode: 'permission-permanently-denied',
      errorMessage: 'مجوز اعلان در مرورگر مسدود شده است؛ از تنظیمات سایت آن را فعال کنید.',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      mode: 'unavailable',
      errorCode: 'notification-blocked',
      errorMessage: 'هنوز اجازه ارسال اعلان صادر نشده است.',
    };
  }

  // 3. ServiceWorkerRegistration.showNotification (required on Android Chrome / PWA)
  if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: req.tag || 'dialogue-timer',
          dir: 'rtl',
          lang: 'fa',
        });
        return { ok: true, mode: 'service-worker' };
      }
    } catch {
      // Fall through to window.Notification
    }
  }

  // 4. Desktop Web Notification fallback
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: req.tag || 'dialogue-timer',
      dir: 'rtl',
      lang: 'fa',
    });
    return { ok: true, mode: 'web-notification' };
  } catch (err) {
    const classified = classifyDeviceError(err, 'اعلان');
    return {
      ok: false,
      mode: 'unavailable',
      errorCode: classified.code,
      errorMessage: classified.message,
    };
  }
}
