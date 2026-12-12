import { useCallback, useEffect, useRef } from 'react';
import type { CafeMember } from '../types/game';
import {
  flushCafeMembersIdb,
  hydrateCafeMembersFromIdbForApp,
  loadCafeMembers,
  saveCafeMembers,
} from '../utils/storage';

/**
 * Wave-B helper: centralize members load / IDB hydrate / save / flush.
 * App.tsx can gradually move cafeMembers state effects here without a big-bang rewrite.
 */
export function useCafeMembersPersistence(
  cafeMembers: CafeMember[],
  setCafeMembers: (next: CafeMember[] | ((prev: CafeMember[]) => CafeMember[])) => void
) {
  const hydratedRef = useRef(false);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const fromIdb = await hydrateCafeMembersFromIdbForApp();
        if (!cancelled && fromIdb && fromIdb.length > 0) {
          setCafeMembers(fromIdb);
        }
      } catch {
        /* keep sync-loaded state */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setCafeMembers]);

  useEffect(() => {
    saveCafeMembers(cafeMembers);
  }, [cafeMembers]);

  useEffect(() => {
    const onHide = () => flushCafeMembersIdb();
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushCafeMembersIdb();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVis);
      flushCafeMembersIdb();
    };
  }, []);

  const reloadSync = useCallback(() => {
    setCafeMembers(loadCafeMembers());
  }, [setCafeMembers]);

  return { reloadSync, flush: flushCafeMembersIdb };
}
