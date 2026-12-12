import React, { useState } from 'react';
import { X, Moon, Users, Timer, CheckCircle2 } from 'lucide-react';

const STEPS = [
  {
    icon: Users,
    title: 'صندلی‌ها را بچینید',
    body: 'از صفحه اصلی بازیکن‌ها را روی میز بنشانید یا از پرتکرار پایین جدول انتخاب کنید.',
  },
  {
    icon: Moon,
    title: 'نقش‌ها را توزیع کنید',
    body: 'سناریو را انتخاب کنید، کارت‌ها را پخش کنید. در صورت فعال بودن تصویر کارت، فقط تصویر نشان داده می‌شود.',
  },
  {
    icon: Timer,
    title: 'تایمر و شب',
    body: 'از ابزار گرداننده تایمر را اجرا کنید؛ در تب شب نتیجه شات و سیوها را ثبت کنید.',
  },
  {
    icon: CheckCircle2,
    title: 'ثبت میز و تسویه',
    body: 'دکمه ثبت هزینه را بزنید؛ بعد از دریافت وجه، در پروفایل عضو «تسویه و پاک‌سازی فیش» را بزنید.',
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
};

export const FirstNightGuide: React.FC<Props> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const S = STEPS[step];
  const Icon = S.icon;
  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-slate-950/70 p-3">
      <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-white dark:bg-[#141210] p-4 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">راهنمای اولین شب</h2>
          <button type="button" onClick={onClose} className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-lg cursor-pointer" aria-label="بستن">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-3 items-start">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{S.title}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">{S.body}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span key={i} className={`h-1.5 w-6 rounded-full ${i === step ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'}`} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" className="min-h-10 px-3 rounded-xl text-xs font-bold cursor-pointer" onClick={() => setStep((s) => s - 1)}>
                قبلی
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="button" className="min-h-10 px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer" onClick={() => setStep((s) => s + 1)}>
                بعدی
              </button>
            ) : (
              <button type="button" className="min-h-10 px-4 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer" onClick={onClose}>
                شروع
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FirstNightGuide;
