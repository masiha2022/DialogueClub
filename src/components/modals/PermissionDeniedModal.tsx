import React from 'react';
import { Settings, ShieldAlert, X } from 'lucide-react';

export type PermissionDeniedInfo = {
  title: string;
  reason: string;
  settingsHint: string;
  permanent?: boolean;
};

type Props = {
  info: PermissionDeniedInfo | null;
  onClose: () => void;
  onOpenSettings: () => void;
};

/**
 * Shown when SMS / contacts / phone permission is denied (especially permanently).
 */
export const PermissionDeniedModal: React.FC<Props> = ({ info, onClose, onOpenSettings }) => {
  if (!info) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-rose-500/30 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-5 h-5" />
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{info.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 min-w-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
          <p className="leading-relaxed">{info.reason}</p>
          {info.permanent && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-bold">
              مجوز به‌صورت دائمی رد شده است. باید از تنظیمات سیستم فعال شود.
            </p>
          )}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D1119] p-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {info.settingsHint}
          </div>
        </div>

        <div className="px-4 py-3 pb-keyboard-safe border-t border-slate-200 dark:border-white/8 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 px-4 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
          >
            بعداً
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="min-h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            رفتن به تنظیمات
          </button>
        </div>
      </div>
    </div>
  );
};
