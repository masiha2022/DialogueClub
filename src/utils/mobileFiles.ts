/**
 * ============================================================================
 * Centralized Mobile File Save & Read Bridge (src/utils/mobileFiles.ts)
 * ============================================================================
 * Priority order for saving/exporting files:
 *   1. Capacitor.Plugins.Filesystem (DOCUMENTS/GodClub with CACHE fallback + Share dialog)
 *   2. Web Blob `<a download>` (with delayed URL.revokeObjectURL for Android 8+ compatibility)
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
  return cleaned || `godclub-export-${Date.now()}.txt`;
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
    let fileUri: string | undefined;

    // Try DOCUMENTS/GodClub first (works on Android 10+ scoped storage & older with permission)
    try {
      if (plugins.Filesystem.requestPermissions) {
        const perm = await plugins.Filesystem.requestPermissions();
        const status = normalizePermissionResult(perm?.publicStorage);
        if (status === 'denied' || status === 'denied-permanently') {
          emitPermissionsChanged('storage', status);
        }
      }

      const docsPath = `GodClub/${filename}`;
      const writeRes = await plugins.Filesystem.writeFile({
        path: docsPath,
        data: body,
        directory: 'DOCUMENTS',
        encoding: 'utf8',
        recursive: true,
      });

      fileUri =
        writeRes?.uri ||
        (plugins.Filesystem.getUri
          ? (await plugins.Filesystem.getUri({ path: docsPath, directory: 'DOCUMENTS' }))?.uri
          : undefined);
    } catch {
      // Fallback to CACHE directory (requires zero storage permissions on all Android versions)
      try {
        const cacheRes = await plugins.Filesystem.writeFile({
          path: filename,
          data: body,
          directory: 'CACHE',
          encoding: 'utf8',
          recursive: true,
        });

        fileUri =
          cacheRes?.uri ||
          (plugins.Filesystem.getUri
            ? (await plugins.Filesystem.getUri({ path: filename, directory: 'CACHE' }))?.uri
            : undefined);
      } catch (cacheErr) {
        const classified = classifyDeviceError(cacheErr, 'ذخیره فایل');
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
      }
    }

    if (fileUri) {
      if (plugins.Share?.share) {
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
