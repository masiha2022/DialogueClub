import React from 'react';
import { ArrowRight, Shield } from 'lucide-react';

type Props = { onBack: () => void };

export const DataPrivacyScreen: React.FC<Props> = ({ onBack }) => {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-20 pt-safe min-h-14 px-3 flex items-center gap-2 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#090B10]/90">
        <button type="button" onClick={onBack} className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl border cursor-pointer" aria-label="بازگشت">
          <ArrowRight className="w-5 h-5" />
        </button>
        <h1 className="text-sm font-extrabold flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-amber-500" />
          داده و حریم خصوصی
        </h1>
      </header>
      <main className="p-4 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300 max-w-lg mx-auto">
        <p>GodClub به‌صورت پیش‌فرض روی دستگاه شما کار می‌کند. اعضای کافه، سناریوها و تنظیمات در حافظه محلی ذخیره می‌شوند.</p>
        <p>بکاپ JSON/CSV در صورت اشتراک‌گذاری توسط شما قابل مشاهده است؛ لینک بکاپ را عمومی نکنید.</p>
        <p>مجوزهای دفترتلفن، پیامک و حافظه فقط برای همان قابلیت درخواست می‌شوند.</p>
        <p>می‌توانید با پاک کردن داده‌های برنامه در تنظیمات گوشی، همه اطلاعات محلی را حذف کنید.</p>
      </main>
    </div>
  );
};

export default DataPrivacyScreen;
