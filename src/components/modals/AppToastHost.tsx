import React, { useEffect, useState } from 'react';
import { subscribeToast, type AppToast } from '../../utils/appToast';

export const AppToastHost: React.FC = () => {
  const [toast, setToast] = useState<AppToast | null>(null);
  useEffect(() => subscribeToast(setToast), []);
  if (!toast) return null;
  const color =
    toast.kind === 'ok'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-900 dark:text-emerald-100'
      : toast.kind === 'err'
      ? 'border-rose-500/40 bg-rose-500/15 text-rose-900 dark:text-rose-100'
      : 'border-amber-500/40 bg-amber-500/15 text-amber-950 dark:text-amber-100';
  return (
    <div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[90] w-[min(92vw,24rem)] pointer-events-none">
      <div className={`rounded-xl border px-3 py-2.5 text-xs font-bold shadow-lg ${color}`}>{toast.text}</div>
    </div>
  );
};

export default AppToastHost;
