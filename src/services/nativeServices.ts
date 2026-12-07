/**
 * ============================================================================
 * لایه Abstraction یکپارچه سرویس‌های نیتیو و وب (NativeServices)
 * (src/services/nativeServices.ts)
 * ============================================================================
 * این بخش برای Capacitor آماده شده
 *
 * هدف: جداسازی کامل کدهای UI از جزئیات مرورگر و پلاگین‌های نیتیو، به‌طوری‌که برنامه
 * به‌سادگی بین محیط Web/PWA و محیط Capacitor (Android / iOS) سوئیچ کند.
 */

import { copyTextToClipboard, readTextFromClipboard } from '../utils/mobileClipboard';
import { pickContactsFromDevice } from '../utils/mobileContacts';
import { readTextFileFromInput, saveTextFile } from '../utils/mobileFiles';
import {
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendMobileNotification,
} from '../utils/mobileNotifications';
import {
  checkMobilePermission,
  getAllMobilePermissionItems,
  getAndroidRuntimeInfo,
  getCapacitorPlatform,
  getCapacitorPlugins,
  getPermissionRationale,
  initiatePhoneCall,
  isCapacitorNativeRuntime,
  MobilePermissionKey,
  openAppSettings,
  openExternalUrlNative,
  requestEssentialMobilePermissions,
  requestMobilePermission,
  requestPermissionWithExplanation,
} from '../utils/mobilePermissions';
import {
  canSendDirectSmsInApp,
  dispatchSmsWithFallback,
  getSmsDispatchCapability,
  openSmsComposer,
  sendBatchPersonalizedSms,
  sendDirectSms,
  sendGroupBroadcastSms,
  sendSmsDirectAndroid,
} from '../utils/mobileSms';

export interface NativeDeviceInfo {
  platform: 'android' | 'ios' | 'web';
  isNative: boolean;
  model: string;
  osVersion: string;
  manufacturer: string;
}

export interface NativeAppShellOptions {
  isDark: boolean;
  onHardwareBack?: () => boolean; // Return true if handled internally, false to let OS exit/minimize
}

/**
 * این بخش برای Capacitor آماده شده
 * سرویس مرکزی NativeServices برای دسترسی ایمن به امکانات گوشی و مرورگر.
 */
export const NativeServices = {
  runtime: {
    isNative: isCapacitorNativeRuntime,
    getPlatform: getCapacitorPlatform,
    getAndroidInfo: getAndroidRuntimeInfo,
  },

  permissions: {
    check: checkMobilePermission,
    getAll: getAllMobilePermissionItems,
    getRationale: getPermissionRationale,
    request: requestMobilePermission,
    requestWithExplanation: requestPermissionWithExplanation,
    requestAllEssential: requestEssentialMobilePermissions,
    openAppSettings,
    hasNativeSettingsSupport: () => {
      const plugins = getCapacitorPlugins();
      return Boolean(
        plugins?.NativeSettings ||
          (getCapacitorPlatform() === 'ios' && plugins?.App?.openUrl)
      );
    },
  },

  sms: {
    getCapability: getSmsDispatchCapability,
    canSendDirectAndroid: () =>
      getCapacitorPlatform() !== 'ios' && canSendDirectSmsInApp(),
    // مسیر ۱ (امن - اندروید و iOS): باز کردن صفحه پیامک آماده
    openComposer: openSmsComposer,
    // مسیر ۲ (پیشرفته - فقط اندروید با مجوز SEND_SMS): ارسال مستقیم درون‌برنامه‌ای
    sendDirectAndroid: sendSmsDirectAndroid,
    sendSingle: sendDirectSms,
    sendBatchAndroid: sendBatchPersonalizedSms,
    sendGroupBroadcast: sendGroupBroadcastSms,
    dispatch: dispatchSmsWithFallback,
  },

  phone: {
    call: initiatePhoneCall,
  },

  contacts: {
    canUseNativePicker: () => getAndroidRuntimeInfo().hasContactPicker,
    pick: pickContactsFromDevice,
  },

  notifications: {
    getStatus: getNotificationPermissionStatus,
    requestPermission: requestNotificationPermission,
    send: sendMobileNotification,
  },

  files: {
    saveText: saveTextFile,
    readText: readTextFileFromInput,
  },

  clipboard: {
    write: copyTextToClipboard,
    read: readTextFromClipboard,
  },

  browser: {
    // این بخش برای Capacitor آماده شده
    openExternal: openExternalUrlNative,
    share: async (opts: { title?: string; text?: string; url?: string }) => {
      const plugins = getCapacitorPlugins();
      if (plugins?.Share?.share) {
        try {
          await plugins.Share.share(opts);
          return true;
        } catch {
          return false;
        }
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share(opts);
          return true;
        } catch {
          return false;
        }
      }
      return false;
    },
  },

  network: {
    // این بخش برای Capacitor آماده شده
    getOnlineStatus: async (): Promise<boolean> => {
      const plugins = getCapacitorPlugins();
      if (plugins?.Network?.getStatus) {
        try {
          const st = await plugins.Network.getStatus();
          if (typeof st.connected === 'boolean') return st.connected;
        } catch {
          // fall through
        }
      }
      return typeof navigator !== 'undefined' ? navigator.onLine : true;
    },

    subscribe: (onChange: (isOnline: boolean) => void): (() => void) => {
      const plugins = getCapacitorPlugins();
      let disposed = false;
      let removeNativeListener: (() => void) | null = null;

      void NativeServices.network.getOnlineStatus().then((online) => {
        if (!disposed) onChange(online);
      });

      if (plugins?.Network?.addListener) {
        Promise.resolve(
          plugins.Network.addListener('networkStatusChange', (st) => {
            if (!disposed && typeof st.connected === 'boolean') {
              onChange(st.connected);
            }
          })
        )
          .then((handle) => {
            if (disposed) {
              void handle?.remove?.();
            } else if (handle?.remove) {
              removeNativeListener = () => {
                void handle.remove();
              };
            }
          })
          .catch(() => {
            // ignore optional native network listener errors
          });
      }

      const handleOnline = () => onChange(true);
      const handleOffline = () => onChange(false);
      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
      }

      return () => {
        disposed = true;
        removeNativeListener?.();
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', handleOnline);
          window.removeEventListener('offline', handleOffline);
        }
      };
    },
  },

  device: {
    // این بخش برای Capacitor آماده شده
    getInfo: async (): Promise<NativeDeviceInfo> => {
      const plugins = getCapacitorPlugins();
      if (plugins?.Device?.getInfo) {
        try {
          const info = await plugins.Device.getInfo();
          return {
            platform: info.platform ?? getCapacitorPlatform(),
            isNative: isCapacitorNativeRuntime(),
            model: info.model ?? 'Unknown',
            osVersion: info.osVersion ?? '',
            manufacturer: info.manufacturer ?? '',
          };
        } catch {
          // fall through
        }
      }
      const android = getAndroidRuntimeInfo();
      return {
        platform: getCapacitorPlatform(),
        isNative: android.isCapacitorNative,
        model: android.isAndroid ? 'Android Device' : 'Web Browser',
        osVersion: android.androidMajorVersion ? String(android.androidMajorVersion) : '',
        manufacturer: '',
      };
    },
  },

  camera: {
    // این بخش برای Capacitor آماده شده
    isNativeCameraAvailable: () => Boolean(getCapacitorPlugins()?.Camera?.getPhoto),
    captureOrPickPhoto: async (
      source: 'PROMPT' | 'CAMERA' | 'PHOTOS' = 'PROMPT'
    ): Promise<{ ok: boolean; dataUrl?: string; errorMessage?: string }> => {
      const plugins = getCapacitorPlugins();
      if (plugins?.Camera?.getPhoto) {
        try {
          const perm = await requestPermissionWithExplanation('camera');
          if (!perm.granted && perm.status !== 'prompt') {
            return { ok: false, errorMessage: perm.message };
          }
          const photo = await plugins.Camera.getPhoto({
            quality: 80,
            allowEditing: true,
            resultType: 'dataUrl',
            source,
          });
          if (photo.dataUrl) {
            return { ok: true, dataUrl: photo.dataUrl };
          }
          return { ok: false, errorMessage: 'تصویری انتخاب نشد.' };
        } catch {
          return { ok: false, errorMessage: 'دریافت تصویر لغو شد یا با خطا مواجه شد.' };
        }
      }
      return {
        ok: false,
        errorMessage: 'در نسخه وب از انتخابگر فایل تصویر استفاده کنید.',
      };
    },
  },

  lifecycle: {
    // این بخش برای Capacitor آماده شده
    syncStatusBarTheme: async (isDark: boolean): Promise<void> => {
      const plugins = getCapacitorPlugins();
      if (!isCapacitorNativeRuntime() || !plugins?.StatusBar) return;
      try {
        await plugins.StatusBar.setStyle?.({ style: isDark ? 'DARK' : 'LIGHT' });
        if (getCapacitorPlatform() === 'android') {
          await plugins.StatusBar.setBackgroundColor?.({
            color: isDark ? '#090B10' : '#F4F5F7',
          });
        }
      } catch {
        // ignore StatusBar errors on unsupported OS versions
      }
    },

    hideSplashScreen: async (): Promise<void> => {
      const plugins = getCapacitorPlugins();
      if (!isCapacitorNativeRuntime() || !plugins?.SplashScreen?.hide) return;
      try {
        await plugins.SplashScreen.hide({ fadeOutDuration: 250 });
      } catch {
        // ignore
      }
    },

    initializeAppShell: (options: NativeAppShellOptions): (() => void) => {
      void NativeServices.lifecycle.syncStatusBarTheme(options.isDark);
      void NativeServices.lifecycle.hideSplashScreen();

      const plugins = getCapacitorPlugins();
      let disposed = false;
      let removeBackListener: (() => void) | null = null;

      if (isCapacitorNativeRuntime() && plugins?.App?.addListener && options.onHardwareBack) {
        Promise.resolve(
          plugins.App.addListener('backButton', () => {
            if (disposed) return;
            const handled = options.onHardwareBack?.() ?? false;
            if (!handled) {
              void plugins.App?.minimizeApp?.().catch(() => {
                void plugins.App?.exitApp?.();
              });
            }
          })
        )
          .then((handle) => {
            if (disposed) {
              void handle?.remove?.();
            } else if (handle?.remove) {
              removeBackListener = () => {
                void handle.remove();
              };
            }
          })
          .catch(() => {
            // ignore
          });
      }

      return () => {
        disposed = true;
        removeBackListener?.();
      };
    },
  },
};

export type { MobilePermissionKey };
