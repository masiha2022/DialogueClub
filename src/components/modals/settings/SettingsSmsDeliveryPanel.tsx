import React from 'react';
import { MessageCircle } from 'lucide-react';
import type { SmsDeliveryMode } from '../../../utils/mobileSms';

type Props = {
  mode: SmsDeliveryMode;
  onChange: (mode: SmsDeliveryMode) => void;
};

const OPTIONS: { id: SmsDeliveryMode; label: string }[] = [
  { id: 'auto', label: 'خودکار' },
  { id: 'direct-android', label: 'مستقیم' },
  { id: 'composer', label: 'Composer' },
];

/**
 * Extracted from CustomizationModal (system tab) — Wave B.2
 */
export const SettingsSmsDeliveryPanel: React.FC<Props> = ({ mode, onChange }) => {
  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#0A0908] p-3 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <MessageCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
          نحوه ارسال پیامک نقش
        </h3>
      </div>
      <p className="text-[0.65rem] text-slate-500 dark:text-slate-400 leading-relaxed">
        مستقیم = از داخل اپ بدون ترک برنامه · Composer = باز شدن برنامه پیامک گوشی (سازگار با
        سیاست فروشگاه) · خودکار = مستقیم در صورت امکان
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {OPTIONS.map((opt) => {
          const selected = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`min-h-10 rounded-lg text-[0.7rem] font-extrabold transition-colors cursor-pointer ${
                selected
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'border border-slate-300 dark:border-white/12 bg-white/80 dark:bg-[#12100E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SettingsSmsDeliveryPanel;
