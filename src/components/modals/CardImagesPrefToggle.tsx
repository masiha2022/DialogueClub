import React from 'react';
import { ImageIcon } from 'lucide-react';

type Props = {
  enabled: boolean;
  onChange: (next: boolean) => void;
  /** توضیح کوتاه محل استفاده */
  compact?: boolean;
};

/**
 * فعال‌سازی نمایش تصویر کارت نقش (در صورت وجود فایل/مسیر)
 * — تنظیمات سیستم/صدا و سربرگ بازی
 */
export const CardImagesPrefToggle: React.FC<Props> = ({ enabled, onChange, compact }) => {
  return (
    <div
      className={
        compact
          ? 'inline-flex items-center gap-1.5'
          : 'rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141210] px-3 py-2.5 flex items-center justify-between gap-3'
      }
    >
      {!compact && (
        <div className="min-w-0 flex items-start gap-2">
          <ImageIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-slate-100">تصویر کارت نقش</p>
            <p className="text-[0.65rem] text-slate-600 dark:text-slate-300 leading-relaxed">
              اگر برای سناریو پشت کارت و برای هر نقش روی کارت در مسیر استاندارد باشد، به‌جای کارت متنی نشان داده می‌شود (بدون نوشته روی تصویر).
            </p>
          </div>
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="فعال‌سازی تصویر کارت نقش"
        title="تصویر کارت نقش"
        onClick={() => onChange(!enabled)}
        className={
          compact
            ? `min-h-9 min-w-9 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors ${
                enabled
                  ? 'border-amber-500 bg-amber-500 text-slate-950'
                  : 'border-slate-300 dark:border-white/15 text-slate-500 dark:text-slate-400'
              }`
            : `relative w-11 h-6 rounded-full shrink-0 cursor-pointer transition-colors ${
                enabled ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
              }`
        }
      >
        {compact ? (
          <ImageIcon className="w-4 h-4" />
        ) : (
          <span
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              enabled ? 'right-0.5' : 'right-5'
            }`}
          />
        )}
      </button>
    </div>
  );
};

export default CardImagesPrefToggle;
