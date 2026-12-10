import { useCallback, useState } from 'react';
import type { AppScreen } from '../types/game';

/**
 * Lightweight navigation state extracted from App.tsx (item 9 — incremental split).
 * Keep screen history shallow for back-stack UX.
 */
export function useAppNavigation(initial: AppScreen = 'home') {
  const [screen, setScreen] = useState<AppScreen>(initial);
  const [history, setHistory] = useState<AppScreen[]>([]);

  const navigate = useCallback((next: AppScreen) => {
    setHistory((h) => (screen !== next ? [...h, screen] : h));
    setScreen(next);
  }, [screen]);

  const goBack = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) {
        setScreen('home');
        return h;
      }
      const prev = h[h.length - 1];
      setScreen(prev);
      return h.slice(0, -1);
    });
  }, []);

  const resetTo = useCallback((next: AppScreen) => {
    setHistory([]);
    setScreen(next);
  }, []);

  return { screen, navigate, goBack, resetTo, historyLength: history.length };
}
