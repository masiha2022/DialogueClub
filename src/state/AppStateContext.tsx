import React, { createContext, useContext, useMemo, useState, useCallback } from 'react';
import type { AppPreferences } from '../types/game';
import { DEFAULT_APP_PREFERENCES } from '../utils/storage';
import {
  getSmsDeliveryMode,
  setSmsDeliveryMode,
  type SmsDeliveryMode,
} from '../utils/mobileSms';

type AppStateValue = {
  preferences: AppPreferences;
  setPreferences: (next: AppPreferences | ((p: AppPreferences) => AppPreferences)) => void;
  smsDeliveryMode: SmsDeliveryMode;
  setSmsMode: (mode: SmsDeliveryMode) => void;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({
  children,
  initialPreferences,
}: {
  children: React.ReactNode;
  initialPreferences?: AppPreferences;
}) {
  const [preferences, setPreferences] = useState<AppPreferences>(
    initialPreferences ?? DEFAULT_APP_PREFERENCES
  );
  const [smsDeliveryMode, setSmsModeState] = useState<SmsDeliveryMode>(() => getSmsDeliveryMode());

  const setSmsMode = useCallback((mode: SmsDeliveryMode) => {
    setSmsDeliveryMode(mode);
    setSmsModeState(mode);
  }, []);

  const value = useMemo(
    () => ({ preferences, setPreferences, smsDeliveryMode, setSmsMode }),
    [preferences, smsDeliveryMode, setSmsMode]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}

/** Optional safe access when provider is not mounted yet */
export function useAppStateOptional(): AppStateValue | null {
  return useContext(AppStateContext);
}
