/**
 * Wave-2: IndexedDB-first persistence for cafe members.
 *
 * - Synchronous loadCafeMembers() stays compatible with existing App state init
 *   (reads localStorage mirror first).
 * - saveCafeMembers() dual-writes: debounced localStorage + IndexedDB (source of truth for large data).
 * - hydrateCafeMembersFromIdb() should be called once at app boot to prefer IDB when newer/larger.
 */

import { DEFAULT_CAFE_MEMBERS } from '../data/defaultCafeMembers';
import type { CafeMember } from '../types/game';
import { debouncedSave } from './debouncedSave';
import { idbGet, idbSet } from './idbKV';

export const CAFE_MEMBERS_KEY = 'dialogue_cafe_members_v2';
export const LEGACY_CAFE_MEMBERS_KEY = 'dialogue_cafe_members_v1';
/** IDB uses the same key string as localStorage for simplicity. */
const IDB_MEMBERS_KEY = CAFE_MEMBERS_KEY;

export type NormalizeMembersFn = (list: CafeMember[]) => CafeMember[];

function safeParseMembers(raw: string | null): CafeMember[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CafeMember[]) : null;
  } catch {
    return null;
  }
}

/**
 * Sync read path (boot / existing callers).
 * Prefers localStorage mirror; does not block on IDB.
 */
export function loadCafeMembersSync(
  normalize: NormalizeMembersFn
): CafeMember[] {
  try {
    const raw = window.localStorage.getItem(CAFE_MEMBERS_KEY);
    if (!raw) {
      const legacyRaw = window.localStorage.getItem(LEGACY_CAFE_MEMBERS_KEY);
      if (legacyRaw) {
        const legacy = safeParseMembers(legacyRaw);
        try {
          window.localStorage.removeItem(LEGACY_CAFE_MEMBERS_KEY);
        } catch {
          /* ignore */
        }
        if (legacy && legacy.length > 0) {
          const normalized = normalize(legacy);
          // fire-and-forget dual write
          void persistCafeMembers(normalized);
          return normalized;
        }
      }
      void persistCafeMembers(DEFAULT_CAFE_MEMBERS);
      return DEFAULT_CAFE_MEMBERS;
    }
    const parsed = safeParseMembers(raw);
    return parsed ? normalize(parsed) : DEFAULT_CAFE_MEMBERS;
  } catch {
    return DEFAULT_CAFE_MEMBERS;
  }
}

/**
 * Dual-write members: localStorage (fast sync readers) + IndexedDB (durable large payload).
 */
export function persistCafeMembers(members: CafeMember[]): void {
  const json = JSON.stringify(members);

  debouncedSave('cafeMembers', () => {
    try {
      window.localStorage.setItem(CAFE_MEMBERS_KEY, json);
    } catch {
      /* quota — IDB may still hold data */
    }
  });

  // IDB write is async; debounced lightly via microtask batching of last value
  scheduleIdbWrite(json);
}

let pendingIdbJson: string | null = null;
let idbTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleIdbWrite(json: string): void {
  pendingIdbJson = json;
  if (idbTimer !== null) return;
  idbTimer = setTimeout(() => {
    const payload = pendingIdbJson;
    pendingIdbJson = null;
    idbTimer = null;
    if (payload == null) return;
    void idbSet(IDB_MEMBERS_KEY, payload).catch(() => {
      /* ignore */
    });
  }, 400);
}

/**
 * Call once after first paint. If IDB has a valid list and differs from localStorage
 * (or localStorage failed), returns the IDB list so App can setState.
 */
export async function hydrateCafeMembersFromIdb(
  normalize: NormalizeMembersFn
): Promise<CafeMember[] | null> {
  try {
    const idbRaw = await idbGet(IDB_MEMBERS_KEY);
    const idbList = safeParseMembers(idbRaw);
    if (!idbList || idbList.length === 0) {
      // Seed IDB from current localStorage if present
      const lsRaw = window.localStorage.getItem(CAFE_MEMBERS_KEY);
      if (lsRaw && lsRaw.length > 2) {
        await idbSet(IDB_MEMBERS_KEY, lsRaw);
      }
      return null;
    }

    const normalized = normalize(idbList);
    const lsRaw = window.localStorage.getItem(CAFE_MEMBERS_KEY);
    const lsList = safeParseMembers(lsRaw);

    // Prefer IDB when localStorage missing, empty, or clearly smaller (partial write / quota)
    const shouldPreferIdb =
      !lsList ||
      lsList.length === 0 ||
      idbList.length > lsList.length ||
      (idbRaw != null && lsRaw != null && idbRaw.length > lsRaw.length + 64);

    if (shouldPreferIdb) {
      try {
        window.localStorage.setItem(CAFE_MEMBERS_KEY, JSON.stringify(normalized));
      } catch {
        /* ignore quota */
      }
      return normalized;
    }

    // Keep IDB in sync with LS when LS is authoritative
    if (lsRaw && lsRaw !== idbRaw) {
      await idbSet(IDB_MEMBERS_KEY, lsRaw);
    }
    return null;
  } catch {
    return null;
  }
}

/** Flush pending IDB write (call on visibility hide / unload if desired). */
export function flushCafeMembersIdb(): void {
  if (idbTimer !== null) {
    clearTimeout(idbTimer);
    idbTimer = null;
  }
  if (pendingIdbJson != null) {
    const payload = pendingIdbJson;
    pendingIdbJson = null;
    void idbSet(IDB_MEMBERS_KEY, payload).catch(() => {});
  }
}
