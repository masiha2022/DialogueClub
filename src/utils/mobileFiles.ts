/**
 * ============================================================================
 * Centralized Mobile File Save & Read Bridge (src/utils/mobileFiles.ts)
 * ============================================================================
 * Priority order for saving/exporting files:
 *   1. Capacitor.Plugins.Filesystem (+ Share dialog so user can save/send on Android)
 *   2. Web Share API with File (where supported) or Web Blob `<a download>`
 *      (with delayed URL.revokeObjectURL for Android 8 WebView compatibility)
 */

import {
  classifyDeviceError,
  DeviceActionErrorCode,
  emitPermissionsChanged,
  getCapacitorPlugins,
  normalizePermissionResult,
} from './mobilePermissions';

export interface SaveFileRequest {
  filename: string;
  content: string;
  mimeType?: string;
  shareTitle?: string;
  includeUtf8Bom?: boolean;
}

export interface SaveFileResult {
  ok: boolean;
  mode: 'capacitor-filesystem' | 'web-share' | 'web-download' | 'failed';
  uri?: string;
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

export interface ReadFileResult {
  ok: boolean;
  content: string;
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[\\/:*?"<>|]+/g, '_').trim();
  return cleaned || `clubman-export-${Date.now()}.txt`;
}

function triggerWebBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revoking object URL so Android 8 Chrome/WebView download manager completes handoff cleanly
  window.setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }, 1500);
  return true;
}

/**
 * Saves or exports a text file (JSON, CSV, TXT) across Capacitor Android 8+ and mobile browsers.
 */
export async function saveTextFile(req: SaveFileRequest): Promise<SaveFileResult> {
  const filename = sanitizeFilename(req.filename);
  const mimeType = req.mimeType || 'text/plain;charset=utf-8';
  const body =
    req.includeUtf8Bom && !req.content.startsWith('\uFEFF')
      ? `\uFEFF${req.content}`
      : req.content;

  // 1. Capacitor.Plugins.Filesystem FIRST
  const plugins = getCapacitorPlugins();
  if (plugins?.Filesystem?.writeFile) {
    try {
      if (plugins.Filesystem.requestPermissions) {
        const perm = await plugins.Filesystem.requestPermissions();
        const status = normalizePermissionResult(perm?.publicStorage);
        if (status === 'denied' || status === 'denied-permanently') {
          emitPermissionsChanged('storage', status);
          return {
            ok: false,
            mode: 'capacitor-filesystem',
            errorCode:
              status === 'denied-permanently'
                ? 'permission-permanently-denied'
                : 'permission-denied',
            errorMessage:
              status === 'denied-permanently'
                ? 'مجوز دسترسی به حافظه در تنظیمات اندروید مسدود است.'
                : 'مجوز ذخیره فایل در حافظه دستگاه تایید نشد.',
          };
        }
      }

      const writeRes = await plugins.Filesystem.writeFile({
        path: filename,
        data: body,
        directory: 'DOCUMENTS',
        encoding: 'utf8',
        recursive: true,
      });

      const fileUri =
        writeRes?.uri ||
        (plugins.Filesystem.getUri
          ? (await plugins.Filesystem.getUri({ path: filename, directory: 'DOCUMENTS' }))?.uri
          : undefined);

      // Offer native Android share sheet if available so user can save to Downloads/WhatsApp/Drive
      if (fileUri && plugins.Share?.share) {
        try {
          await plugins.Share.share({
            title: req.shareTitle || filename,
            url: fileUri,
            files: [fileUri],
            dialogTitle: req.shareTitle || 'ذخیره یا اشتراک‌گذاری فایل',
          });
        } catch {
          // User dismissing the share dialog does not cancel the already-written file
        }
      }

      emitPermissionsChanged('storage', 'granted');
      return {
        ok: true,
        mode: 'capacitor-filesystem',
        uri: fileUri,
      };
    } catch (err) {
      const classified = classifyDeviceError(err, 'ذخیره فایل');
      if (
        classified.code === 'permission-denied' ||
        classified.code === 'permission-permanently-denied'
      ) {
        emitPermissionsChanged(
          'storage',
          classified.code === 'permission-permanently-denied' ? 'denied-permanently' : 'denied'
        );
        return {
          ok: false,
          mode: 'capacitor-filesystem',
          errorCode: classified.code,
          errorMessage: classified.message,
        };
      }
      // Fall through to Web download fallback
    }
  }

  // 2. Web Blob Download fallback
  try {
    const blob = new Blob([body], { type: mimeType });
    if (triggerWebBlobDownload(blob, filename)) {
      return { ok: true, mode: 'web-download' };
    }
    return {
      ok: false,
      mode: 'failed',
      errorCode: 'unsupported',
      errorMessage: 'ذخیره فایل در این مرورگر پشتیبانی نمی‌شود.',
    };
  } catch (err) {
    const classified = classifyDeviceError(err, 'ذخیره فایل');
    return {
      ok: false,
      mode: 'failed',
      errorCode: 'file-write-error',
      errorMessage: classified.message,
    };
  }
}

/**
 * Reads an imported File object reliably as UTF-8 text on Android 8 WebView & modern browsers.
 */
export function readTextFileFromInput(file: File): Promise<ReadFileResult> {
  if (typeof file.text === 'function') {
    return file
      .text()
      .then((content) => ({ ok: true, content }))
      .catch(() => ({
        ok: false,
        content: '',
        errorCode: 'file-read-error' as const,
        errorMessage: 'خطا در خواندن محتوای فایل انتخاب‌شده.',
      }));
  }

  return new Promise<ReadFileResult>((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          ok: true,
          content: String(reader.result ?? ''),
        });
      reader.onerror = () =>
        resolve({
          ok: false,
          content: '',
          errorCode: 'file-read-error',
          errorMessage: 'خطا در خواندن محتوای فایل انتخاب‌شده.',
        });
      reader.readAsText(file, 'utf-8');
    } catch {
      resolve({
        ok: false,
        content: '',
        errorCode: 'file-read-error',
        errorMessage: 'مرورگر امکان خواندن این فایل را ندارد.',
      });
    }
  });
}
