/**
 * Lightweight client metrics for real-device quality (item 10).
 * No network required; stored locally for support / future dashboards.
 */

const KEY = 'godclub_metrics_v1';

export type AppMetricsSnapshot = {
  appStartedAt: string;
  coldStartMs?: number;
  lastScreen?: string;
  smsSendCount: number;
  smsFailCount: number;
  wakeLockMinutes: number;
  lastError?: string;
};

function read(): AppMetricsSnapshot {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { smsSendCount: 0, smsFailCount: 0, wakeLockMinutes: 0, ...JSON.parse(raw) };
  } catch {}
  return {
    appStartedAt: new Date().toISOString(),
    smsSendCount: 0,
    smsFailCount: 0,
    wakeLockMinutes: 0,
  };
}

function write(s: AppMetricsSnapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}

let startMark = 0;

export function markAppBootStart() {
  startMark = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function markAppBootEnd() {
  const s = read();
  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (startMark) s.coldStartMs = Math.round(end - startMark);
  s.appStartedAt = s.appStartedAt || new Date().toISOString();
  write(s);
}

export function trackScreen(screen: string) {
  const s = read();
  s.lastScreen = screen;
  write(s);
}

export function trackSms(ok: boolean) {
  const s = read();
  if (ok) s.smsSendCount += 1;
  else s.smsFailCount += 1;
  write(s);
}

export function trackError(message: string) {
  const s = read();
  s.lastError = String(message).slice(0, 500);
  write(s);
}

export function getAppMetrics(): AppMetricsSnapshot {
  return read();
}
