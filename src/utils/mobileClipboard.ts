/**
 * ============================================================================
 * Centralized Mobile Clipboard Bridge (src/utils/mobileClipboard.ts)
 * ============================================================================
 * Priority order:
 *   1. Capacitor.Plugins.Clipboard (write / read)
 *   2. Web Clipboard API (navigator.clipboard.writeText)
 *   3. Android 8+ WebView & HTTP-safe execCommand('copy') fallback
 */

import {
  classifyDeviceError,
  DeviceActionErrorCode,
  getCapacitorPlugins,
} from './mobilePermissions';

export interface ClipboardWriteResult {
  ok: boolean;
  mode: 'capacitor' | 'web-clipboard' | 'exec-command' | 'failed';
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

export interface ClipboardReadResult {
  ok: boolean;
  value: string;
  mode: 'capacitor' | 'web-clipboard' | 'failed';
  errorCode?: DeviceActionErrorCode;
  errorMessage?: string;
}

function copyViaExecCommandFallback(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  const activeEl = document.activeElement as HTMLElement | null;
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.top = '0';
  el.style.left = '-9999px';
  el.style.opacity = '0';
  el.style.fontSize = '16px';
  document.body.appendChild(el);

  let copied = false;
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      // ignore
    }
  }
  try {
    el.select();
    el.setSelectionRange(0, text.length);
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(el);
    if (activeEl && typeof activeEl.focus === 'function') {
      try {
        activeEl.focus({ preventScroll: true });
      } catch {
        // ignore
      }
    }
  }
  return copied;
}

/**
 * Copies text reliably on Capacitor Android 8+, mobile Chrome, PWA, and WebView.
 */
export async function copyTextToClipboard(text: string): Promise<ClipboardWriteResult> {
  if (typeof text !== 'string' || !text.length) {
    return {
      ok: false,
      mode: 'failed',
      errorCode: 'invalid-input',
      errorMessage: 'متنی برای کپی وجود ندارد.',
    };
  }

  // 1. Capacitor.Plugins.Clipboard FIRST
  const plugins = getCapacitorPlugins();
  if (plugins?.Clipboard?.write) {
    try {
      await plugins.Clipboard.write({ string: text });
      return { ok: true, mode: 'capacitor' };
    } catch {
      // Fall through to Web fallbacks
    }
  }

  // 2. Web Async Clipboard API (when secure context supports it)
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return { ok: true, mode: 'web-clipboard' };
    } catch {
      // Fall through to execCommand fallback (essential on Android 8 WebView & Chrome < 66)
    }
  }

  // 3. Android 8 WebView / legacy DOM copy fallback
  if (copyViaExecCommandFallback(text)) {
    return { ok: true, mode: 'exec-command' };
  }

  return {
    ok: false,
    mode: 'failed',
    errorCode: 'clipboard-error',
    errorMessage: 'دسترسی به کلیپ‌بورد در این مرورگر امکان‌پذیر نشد.',
  };
}

export async function readTextFromClipboard(): Promise<ClipboardReadResult> {
  const plugins = getCapacitorPlugins();
  if (plugins?.Clipboard?.read) {
    try {
      const res = await plugins.Clipboard.read();
      return {
        ok: true,
        value: typeof res?.value === 'string' ? res.value : '',
        mode: 'capacitor',
      };
    } catch {
      // Fall through
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.readText === 'function'
  ) {
    try {
      const value = await navigator.clipboard.readText();
      return { ok: true, value, mode: 'web-clipboard' };
    } catch (err) {
      const classified = classifyDeviceError(err, 'کلیپ‌بورد');
      return {
        ok: false,
        value: '',
        mode: 'failed',
        errorCode: classified.code,
        errorMessage: classified.message,
      };
    }
  }

  return {
    ok: false,
    value: '',
    mode: 'failed',
    errorCode: 'unsupported',
    errorMessage: 'خواندن خودکار کلیپ‌بورد در این مرورگر پشتیبانی نمی‌شود.',
  };
}
