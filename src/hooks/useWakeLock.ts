import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

/**
 * Keep screen awake only while `enabled` is true (timer running / night audio).
 * Releases on disable, tab hide, and unmount to save battery.
 */
export function useWakeLock(enabled: boolean) {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    const nav =
      typeof navigator !== 'undefined' ? (navigator as unknown as NavigatorWithWakeLock) : null;
    if (!nav?.wakeLock?.request) return;

    let cancelled = false;

    const release = async () => {
      const s = sentinelRef.current;
      sentinelRef.current = null;
      if (s && !s.released) {
        try {
          await s.release();
        } catch {
          /* ignore */
        }
      }
    };

    const request = async () => {
      if (!enabled || cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        await release();
        const sentinel = await nav.wakeLock!.request('screen');
        if (cancelled || !enabled) {
          try {
            await sentinel.release();
          } catch {
            /* ignore */
          }
          return;
        }
        sentinelRef.current = sentinel;
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) sentinelRef.current = null;
        });
      } catch {
        /* unsupported / denied */
      }
    };

    if (enabled) {
      void request();
    } else {
      void release();
    }

    const onVis = () => {
      if (document.visibilityState === 'visible' && enabled) void request();
      else void release();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void release();
    };
  }, [enabled]);
}
