/**
 * Foundation for extracting App.tsx mega-state into a shared context.
 * Phase 1: types + empty provider scaffold.
 * Phase 2: migrate scenarios / members / preferences / screen from App.tsx.
 * Optional later: replace with Zustand/Jotai if team prefers.
 */
import React, { createContext, useContext } from 'react';
import type { AppPreferences, AppScreen, CafeMember, Scenario } from '../types/game';

export type AppStateValue = {
  screen: AppScreen;
  setScreen: (s: AppScreen) => void;
  scenarios: Scenario[];
  cafeMembers: CafeMember[];
  preferences: AppPreferences;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}

/** Scaffold provider — wire real values when splitting App.tsx */
export const AppStateProvider: React.FC<{
  value: AppStateValue;
  children: React.ReactNode;
}> = ({ value, children }) => (
  <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
);
