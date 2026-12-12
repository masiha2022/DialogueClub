import React, { useState } from 'react';
import { Lock } from 'lucide-react';

type Props = {
  enabled: boolean;
  /** مقایسه ساده — در تولید از hash استفاده کنید */
  expectedPin: string;
  onUnlock: () => void;
  children: React.ReactNode;
};

export const ManagerPinGate: React.FC<Props> = ({
  enabled,
  expectedPin,
  onUnlock,
  children,
}) => {
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(!enabled || !expectedPin);
  const [err, setErr] = useState('');

  if (!enabled || !expectedPin || unlocked) return <>{children}</>;

  return (
    <div className="min-h-[40vh] flex items-center justify-center p-4">
      <div className="w-full max-w-xs rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Lock className="w-4 h-4 text-amber-500" />
          پین مدیر باشگاه
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="w-full min-h-11 rounded-xl border border-slate-300 dark:border-white/12 px-3 text-center tracking-widest"
          placeholder="••••"
        />
        {err && <p className="text-xs text-rose-600">{err}</p>}
        <button
          type="button"
          className="w-full min-h-11 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm cursor-pointer"
          onClick={() => {
            if (pin === expectedPin) {
              setUnlocked(true);
              onUnlock();
            } else setErr('پین نادرست است');
          }}
        >
          ورود
        </button>
      </div>
    </div>
  );
};

export default ManagerPinGate;
