/**
 * Lightweight crash / error reporting for GodClub (PWA + Capacitor Native).
 * - Captures window errors and unhandled rejections
 * - Stores last N events in localStorage for support
 * - Optionally forwards to webhook (VITE_CRASH_WEBHOOK or window.__GODCLUB_CRASH_ENDPOINT__)
 */

const STORAGE_KEY = 'godclub_crash_log_v1';
const MAX_EVENTS = 40;

export type CrashEvent = {
  at: string;
  type: 'error' | 'unhandledrejection' | 'manual' | 'native';
  message: string;
  stack?: string;
  source?: string;
};

function readLog(): CrashEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLog(events: CrashEvent[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events.slice(-MAX_EVENTS)));
  } catch {
    // quota
  }
}

export function recordCrashEvent(event: Omit<CrashEvent, 'at'> & { at?: string }) {
  const full: CrashEvent = {
    at: event.at ?? new Date().toISOString(),
    type: event.type,
    message: String(event.message ?? '').slice(0, 2000),
    stack: event.stack ? String(event.stack).slice(0, 4000) : undefined,
    source: event.source,
  };
  const log = readLog();
  log.push(full);
  writeLog(log);

  const webhook =
    ((import.meta as any)?.env?.VITE_CRASH_WEBHOOK as string | undefined) ||
    (typeof window !== 'undefined'
      ? (window as unknown as { __GODCLUB_CRASH_ENDPOINT__?: string }).__GODCLUB_CRASH_ENDPOINT__
      : undefined);

  if (webhook && typeof fetch === 'function') {
    try {
      void fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ app: 'godclub', version: '1.2.0', ...full }),
      });
    } catch {
      // offline
    }
  }

  if (typeof console !== 'undefined') {
    console.error('[GodClub crash]', full.type, full.message, full.stack);
  }
}

export function getCrashLog(): CrashEvent[] {
  return readLog();
}

/** Alias used by newer call sites */
export function getRecentCrashEvents(): CrashEvent[] {
  return readLog();
}

export function clearCrashLog() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    //
  }
}

/** Persist a raw event map into the same ring buffer */
export function persistCrashEvent(event: Record<string, unknown>): void {
  recordCrashEvent({
    type: (event.type as CrashEvent['type']) || 'manual',
    message: String(event.message ?? ''),
    stack: event.stack ? String(event.stack) : undefined,
    source: event.source ? String(event.source) : undefined,
  });
}

let installed = false;

export function installCrashReporter() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  window.addEventListener('error', (ev) => {
    recordCrashEvent({
      type: 'error',
      message: ev.message || String(ev.error ?? 'error'),
      stack: ev.error?.stack,
      source: ev.filename ? `${ev.filename}:${ev.lineno}:${ev.colno}` : undefined,
    });
  });

  window.addEventListener('unhandledrejection', (ev) => {
    const reason = (ev as PromiseRejectionEvent).reason;
    recordCrashEvent({
      type: 'unhandledrejection',
      message: reason?.message ? String(reason.message) : String(reason),
      stack: reason?.stack ? String(reason.stack) : undefined,
    });
  });

  (window as any).__onSmsStatus = (status: string, phone: string, error: string) => {
    if (status === 'failed' || status === 'crash') {
      recordCrashEvent({
        type: status === 'crash' ? 'native' : 'manual',
        message: `SMS ${status}: ${error || ''} (${phone || ''})`,
        source: 'GodClubAndroid',
      });
    }
  };
}

/** Alias — same as installCrashReporter */
export function installGlobalErrorHandlers(): void {
  installCrashReporter();
}
