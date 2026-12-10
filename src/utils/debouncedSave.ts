type Timer = ReturnType<typeof setTimeout>;

const timers = new Map<string, Timer>();
const pending = new Map<string, () => void>();

/**
 * Debounce a named save. Coalesces rapid preference/member writes.
 * Uses requestIdleCallback when available after the debounce delay.
 */
export function debouncedSave(key: string, write: () => void, ms = 400): void {
  pending.set(key, write);
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  const t = setTimeout(() => {
    timers.delete(key);
    const fn = pending.get(key);
    pending.delete(key);
    if (!fn) return;
    const ric = (globalThis as unknown as { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (typeof ric === 'function') {
      ric(() => {
        try {
          fn();
        } catch {
          /* ignore quota */
        }
      });
    } else {
      try {
        fn();
      } catch {
        /* ignore */
      }
    }
  }, ms);
  timers.set(key, t);
}

/** Flush one or all pending saves immediately (e.g. before unload). */
export function flushDebouncedSaves(key?: string): void {
  const keys = key ? [key] : [...pending.keys()];
  for (const k of keys) {
    const t = timers.get(k);
    if (t) clearTimeout(t);
    timers.delete(k);
    const fn = pending.get(k);
    pending.delete(k);
    if (fn) {
      try {
        fn();
      } catch {
        /* ignore */
      }
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => flushDebouncedSaves());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushDebouncedSaves();
  });
}
