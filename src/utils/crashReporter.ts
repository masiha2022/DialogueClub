/**
 * Lightweight crash / error reporting for GodClub (PWA + Capacitor Native).
 * - Captures window errors and unhandled rejections
 * - Stores last N events in localStorage for support
 * - Optionally forwards to a webhook / Sentry DSN if configured via env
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

  // Optional remote: set VITE_CRASH_WEBHOOK in .env
  const webhook = (import.meta as any)?.env?.VITE_CRASH_WEBHOOK as string | undefined;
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

export function clearCrashLog() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    //
  }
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

  // Native SMS / crash bridge callback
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


const MAX_EVENTS = 50;
const STORAGE_KEY = "godclub_crash_ring";

export function getRecentCrashEvents(): unknown[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function persistCrashEvent(event: Record<string, unknown>): void {
  try {
    const list = getRecentCrashEvents();
    list.unshift({ ...event, at: new Date().toISOString() });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_EVENTS)));
  } catch {
    /* ignore quota */
  }
}

/** Optional: set window.__GODCLUB_CRASH_ENDPOINT__ to a POST URL for remote ingest */
export function installGlobalErrorHandlers(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (ev) => {
    const payload = {
      type: "window.onerror",
      message: String(ev.message || ""),
      source: String(ev.filename || ""),
      line: ev.lineno,
      col: ev.colno,
    };
    persistCrashEvent(payload);
    const endpoint = (window as unknown as { __GODCLUB_CRASH_ENDPOINT__?: string }).__GODCLUB_CRASH_ENDPOINT__;
    if (endpoint) {
      try {
        void fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        /* ignore */
      }
    }
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const payload = {
      type: "unhandledrejection",
      message: String((ev.reason && (ev.reason as Error).message) || ev.reason || ""),
    };
    persistCrashEvent(payload);
  });
}
