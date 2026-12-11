import React, { useMemo, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import {
  canSendDirectSmsInApp,
  getSmsDeliveryMode,
  setSmsDeliveryMode,
  type SmsDeliveryMode,
} from '../../utils/mobileSms';
import { triggerHaptic } from '../../utils/haptics';

type Props = {
  hapticEnabled?: boolean;
  onModeChanged?: (mode: SmsDeliveryMode, label: string) => void;
  className?: string;
};

const OPTIONS: Array<{
  id: SmsDeliveryMode;
  title: string;
  desc: string;
}> = [
  {
    id: 'auto',
    title: 'خودکار',
    desc: 'ترجیح ارسال مستقیم؛ در صورت نیاز Composer',
  },
  {
    id: 'direct-android',
    title: 'مستقیم اندروید',
    desc: 'داخل اپ، بدون ترک برنامه',
  },
  {
    id: 'composer',
    title: 'Composer',
    desc: 'سازگار با سیاست گوگل‌پلی',
  },
];

const MODE_LABELS: Record<SmsDeliveryMode, string> = {
  auto: 'خودکار (ترجیح مستقیم، در صورت نیاز Composer)',
  'direct-android': 'ارسال مستقیم اندروید (داخل اپ)',
  composer: 'Composer سیستم (سازگار با گوگل‌پلی)',
};

/**
 * Wave-1 settings panel for SMS delivery mode.
 * Drop into CustomizationModal (game tab) or any settings surface.
 */
export const SmsDeliveryModePanel: React.FC<Props> = ({
  hapticEnabled = false,
  onModeChanged,
  className = '',
}) => {
  const [mode, setMode] = useState<SmsDeliveryMode>(() => getSmsDeliveryMode());
  const supportsDirect = useMemo(() => canSendDirectSmsInApp(), []);

  const handleChange = (next: SmsDeliveryMode) => {
    setSmsDeliveryMode(next);
    setMode(next);
    triggerHaptic('tap', hapticEnabled);
    onModeChanged?.(next, MODE_LABELS[next]);
  };

  return (
    <section
      className={`rounded-xl border border-amber-500/30 bg-amber-500/8 p-2.5 space-y-2 ${className}`.trim()}
    >
      <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
        <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        <span>حالت ارسال پیامک نقش</span>
      </h3>

      <p className="text-[0.625rem] text-slate-600 dark:text-slate-400 leading-relaxed">
        برای باشگاه معمولاً «مستقیم» بهتر است. برای انتشار در گوگل‌پلی حالت Composer را انتخاب کنید.
        {!supportsDirect && (
          <span className="block mt-1 text-amber-800 dark:text-amber-300 font-bold">
            روی این دستگاه ارسال مستقیم در دسترس نیست — Composer استفاده می‌شود.
          </span>
        )}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleChange(opt.id)}
              className={`min-h-11 rounded-xl px-2.5 py-2 text-right transition-all cursor-pointer border ${
                active
                  ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-xs'
                  : 'bg-white dark:bg-[#141210] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-amber-500/45'
              }`}
            >
              <div className="text-[0.75rem] font-extrabold">{opt.title}</div>
              <div
                className={`text-[0.625rem] mt-0.5 leading-snug ${
                  active ? 'text-slate-900/80' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {opt.desc}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default SmsDeliveryModePanel;
