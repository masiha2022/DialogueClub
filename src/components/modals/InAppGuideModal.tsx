import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Coffee,
  Gavel,
  GraduationCap,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  Timer,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../../utils/persian';
import { playTimerEndAlarm, unlockAudioContext } from '../../utils/soundEngine';
import { NativeServices } from '../../services/nativeServices';

interface InAppGuideModalProps {
  onClose: () => void;
  onDismissBanner?: () => void;
  initialStep?: number;
}

interface GuideStep {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accentClass: string;
  points: { heading: string; detail: string }[];
  proTip: string;
  hasSoundTest?: boolean;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: 'گام ۱: خانه، میز و صندوق کافه',
    subtitle: 'شروع سریع روی موبایل؛ سفارش، گزارش به باریستا و تسویه',
    icon: <Users className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'نوار بالا و ۳ میان‌بر اصلی',
        detail:
          'بالای صفحه: نام GodClub، تاریخ شمسی، «راهنما» و «تنظیمات». زیر آن سه دکمه بزرگ: «شروع» (چیدمان میز)، «تایمر» و «کلاب».',
      },
      {
        heading: 'تیک سریع و منوی هر صندلی',
        detail:
          'دو ستون اول جدول برای تیک سریع است و با منوی کافه همگام می‌ماند. روی ردیف هر بازیکن، «منو» را بزنید تا تعداد چای، آب و بقیه آیتم‌ها را دقیق ثبت کنید.',
      },
      {
        heading: '«سفارش» و «ثبت» بالای جدول',
        detail:
          '«سفارش» لیست فعلی را برای باریستا می‌فرستد؛ اگر دوباره بزنید فقط سفارش‌های جدید را گزارش می‌کند. «ثبت» ورودی، سفارش و بانک کافه را در حساب بازیکنان می‌نویسد (تسویه فقط از پروفایل عضو). تیک‌ها صفر و مسیر سفارش آزاد می‌شود.',
      },
      {
        heading: 'ورودی سطح‌بندی و بانک ۱۲ ساعته',
        detail:
          'ورودی ۱۰ / ۱۲ / ۱۵نفره جداست. بانک کافه حداقل هزینه کافه در بازه ۱۲ ساعته برای هر بازیکن است: اگر مجموع سفارش‌های همان بازه از بانک بیشتر باشد بانک صفر است؛ وگرنه تا سقف بانک تکمیل می‌شود. بانوان در صورت فعال بودن معافیت، بانک نمی‌گیرند.',
      },
    ],
    proTip:
      'اول سفارش را با باریستا هماهنگ کنید؛ در پایان دور «ثبت» بزنید. تسویه بدهی فقط از پروفایل همان بازیکن در کلاب انجام می‌شود.',
  },
  {
    title: 'گام ۲: کلاب و مدیریت اعضا',
    subtitle: 'جستجو، تماس، پیام گروهی و حساب بازیکن روی گوشی',
    icon: <Coffee className="w-6 h-6 text-emerald-400" />,
    accentClass: 'border-emerald-500/35 bg-emerald-500/12',
    points: [
      {
        heading: 'نمای مینیمال یا تخصصی',
        detail:
          'مینیمال: جستجو + فیلتر + نام‌ها برای انتخاب سریع (آخرین‌ها بالا می‌آیند). تخصصی: ابزارهای کامل، تماس دایره‌ای روی هر ردیف، و مدیریت گروهی.',
      },
      {
        heading: 'فیلتر یک‌حالته',
        detail:
          'فیلترهای نمایش با هم قاطی نمی‌شوند؛ همان حالتی که لمس می‌کنید فعال می‌ماند تا روی موبایل سردرگم نشوید.',
      },
      {
        heading: 'تماس و پیام هوشمند',
        detail:
          'از ردیف عضو می‌توانید مستقیم تماس بگیرید یا پیام گروهی بسازید. شماره‌ها از پروفایل عضو خوانده می‌شوند؛ اگر خالی بود اول در پروفایل ذخیره کنید.',
      },
      {
        heading: 'حساب، دفترتلفن و پشتیبان قابل‌اشتراک',
        detail:
          'در پروفایل: چند شماره، جنسیت، تولد، یادداشت و «حساب بازیکن» (مانده و تراکنش). دفترتلفن و حذف گروهی در نمای تخصصی است. پشتیبان‌ها (فایل، لینک، Drive/Sheets) همگی قابل اشتراک با همکاران‌اند و در «تنظیمات → سیستم/داده» بازیابی می‌شوند.',
      },
    ],
    proTip:
      'قبل از شب بازی، اعضای حاضر را در کلاب تیک بزنید تا روی میز خانه سریع‌تر بنشینند.',
  },
  {
    title: 'گام ۳: سناریو، نقش و توزیع',
    subtitle: 'ساخت سناریو، تعادل مافیا، توزیع حضوری یا پیامک',
    icon: <ShieldCheck className="w-6 h-6 text-rose-400" />,
    accentClass: 'border-rose-500/35 bg-rose-500/12',
    points: [
      {
        heading: 'سناریو و بانک نقش',
        detail:
          'از «سناریوها» یکی را انتخاب یا ویرایش کنید. نقش‌ها را در بانک نقش کم/زیاد کنید؛ تعداد و توضیح هر نقش را کوتاه و واضح نگه دارید.',
      },
      {
        heading: 'تعادل پیشنهادی',
        detail:
          'برای میز استاندارد حدود یک‌سوم نقش‌های مافیا/شرور کافی است. قبل از پخش، تعداد صندلی‌ها را با مجموع نقش‌ها یکی کنید.',
      },
      {
        heading: 'توزیع حضوری (کارت روی گوشی)',
        detail:
          'بازیکن گوشی را می‌گیرد، کارت نقش را می‌بیند و برمی‌گرداند. روی اندروید، بازگشت سیستم در این مرحله قفل می‌شود تا نقش لو نرود.',
      },
      {
        heading: 'توزیع با پیامک داخل اپ',
        detail:
          'اگر مجوز SMS فعال باشد، نقش با متن فارسی از داخل برنامه فرستاده می‌شود. سیم پیش‌فرض پیامک گوشی را روی یک سیم مشخص بگذارید (نه «هر بار بپرس»). در تنظیمات می‌توانید حالت Composer را هم انتخاب کنید.',
      },
    ],
    proTip:
      'برای باشگاه: پیامک مستقیم. برای انتشار مارکت/سیاست سخت‌گیرانه: حالت Composer در تنظیمات.',
  },
  {
    title: 'گام ۴: تایمر، شب و حرکت آخر',
    subtitle: 'زمان صحبت، زنگ هتل، موزیک شب و کارت‌های پایانی',
    icon: <Timer className="w-6 h-6 text-sky-400" />,
    accentClass: 'border-sky-500/35 bg-sky-500/12',
    points: [
      {
        heading: 'تایمر نوبت و کلام آخر',
        detail:
          'مدت صحبت را تنظیم و Start بزنید. با ورود به «کلام آخر» کادر کهربایی می‌شود و یک زنگ هتل پخش می‌شود؛ در پایان وقت دو زنگ و در صورت مجوز، اعلان ظاهر می‌شود.',
      },
      {
        heading: 'کارت حرکت آخر',
        detail:
          'کارت‌ها مثل نقش مخفی‌اند. لمس یک کارت یا «تصادفی» آن را تمام‌صفحه نشان می‌دهد. اگر بدون برگرداندن فقط «بستن» را بزنید، کارت از دسته حذف نمی‌شود.',
      },
      {
        heading: 'موزیک شب و زنگ سفارشی',
        detail:
          'در «تنظیمات → بازی و صدا» فایل آهنگ شب یا زنگ را از حافظه گوشی اضافه کنید تا آفلاین پخش شود. صدای رسانه گوشی را بی‌صدا نگذارید.',
      },
      {
        heading: 'صفحه روشن بماند',
        detail:
          'هنگام تایمر، قفل خودکار صفحه مزاحم می‌شود؛ در صورت امکان صفحه را روشن نگه دارید یا Wake قفل کوتاه بگذارید.',
      },
    ],
    proTip:
      'اگر زنگ شنیده نشد، با دکمه‌های تست همین صفحه و بلندی صدای رسانه را چک کنید.',
    hasSoundTest: true,
  },
  {
    title: 'گام ۵: تنظیمات، پشتیبان و مجوزها',
    subtitle: 'سه سربرگ کافه / بازی و صدا / سیستم روی موبایل',
    icon: <SlidersHorizontal className="w-6 h-6 text-violet-400" />,
    accentClass: 'border-violet-500/35 bg-violet-500/12',
    points: [
      {
        heading: 'سربرگ کافه',
        detail:
          'ورودی، بانک کافه، معافیت بانوان، منو، ستون‌های سفارش و روش تماس با اعضا.',
      },
      {
        heading: 'سربرگ بازی و صدا',
        detail:
          'تم روشن/تاریک، اندازه متن، کارت‌ها، آهنگ شب، زنگ تایمر، مدت پیش‌فرض صحبت و حرکت آخر.',
      },
      {
        heading: 'سربرگ داده و پشتیبان همکاران',
        detail:
          'خروجی/ورود CSV، بکاپ کامل JSON، اسنپ‌شات محلی و لینک Drive/Sheets. حالت «ادغام» موارد جدید را اضافه می‌کند؛ «جایگزینی» کل مجموعه را عوض می‌کند.',
      },
      {
        heading: 'اصل کلیدی: اشتراک دوطرفه',
        detail:
          'هر منبع پشتیبان باید قابل‌اشتراک باشد. همکار فایل یا لینک «Anyone with the link» می‌فرستد؛ شما در «دریافت از لینک» با تشخیص خودکار (کامل / اعضا / منو / سناریو) همان را می‌خوانید و برعکس.',
      },
      {
        heading: 'مجوزها و کیبورد',
        detail:
          'وضعیت SMS، مخاطبین، اعلان و حافظه را ببینید. اگر مسدود بود «رفتن به تنظیمات» (صفحه مجوزها) را بزنید. با باز شدن کیبورد، دکمه‌های پایین بالا می‌آیند.',
      },
    ],
    proTip:
      'برای شیفت مشترک، بکاپ کامل را لینک کنید تا همه با یک «دریافت از لینک» هم‌تراز شوند. هفته‌ای یک‌بار بکاپ بگیرید.',
  },
];


export const InAppGuideModal: React.FC<InAppGuideModalProps> = ({
  onClose,
  onDismissBanner,
  initialStep = 0,
}) => {
  const [stepIdx, setStepIdx] = useState(
    Math.max(0, Math.min(GUIDE_STEPS.length - 1, initialStep))
  );

  const current = GUIDE_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === GUIDE_STEPS.length - 1;

  const handleCloseDone = () => {
    onDismissBanner?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 dark:bg-black/85 backdrop-blur-sm sm:p-4">
      <div className="w-full max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/18 bg-white dark:bg-[#121620] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/12 flex items-center justify-between gap-3 shrink-0 bg-slate-50 dark:bg-[#151A26]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                راهنمای GodClub
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                گام {toPersianDigits(stepIdx + 1)} از {toPersianDigits(GUIDE_STEPS.length)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#1B2130] text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="بستن راهنما"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Quick Jump Pills */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-[#0E121B] shrink-0">
          <div className="grid grid-cols-5 gap-1.5">
            {GUIDE_STEPS.map((_, idx) => {
              const active = idx === stepIdx;
              const visited = idx < stepIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  className={`min-h-[40px] rounded-xl text-xs font-extrabold tabular-nums transition-all cursor-pointer border ${
                    active
                      ? 'bg-amber-500 border-amber-500 dark:border-amber-400 text-slate-950 shadow-sm'
                      : visited
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/25'
                      : 'bg-white dark:bg-[#171C28] border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/10'
                  }`}
                >
                  گام {toPersianDigits(idx + 1)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${current.accentClass}`}
            >
              {current.icon}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">{current.subtitle}</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {current.points.map((pt, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 dark:border-white/14 bg-slate-50 dark:bg-[#0B0E15] p-3.5 space-y-1"
              >
                <div className="text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{pt.heading}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed pr-6">
                  {pt.detail}
                </p>
              </div>
            ))}
          </div>

          {current.hasSoundTest && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-200">
                تست زنگ پذیرش هتل (کلام آخر و پایان زمان):
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudioContext();
                    void playTimerEndAlarm('bell', 1);
                  }}
                  className="min-h-[42px] px-3 rounded-xl border border-amber-500/40 bg-white dark:bg-[#151A26] hover:bg-amber-50 dark:hover:bg-[#1E2536] text-xs font-bold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>شروع کلام آخر (۱ زنگ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    unlockAudioContext();
                    void playTimerEndAlarm('bell', 2);
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>پایان زمان (۲ زنگ)</span>
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3.5 text-xs sm:text-sm text-blue-900 dark:text-blue-100 leading-relaxed flex items-start gap-2.5">
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-300 shrink-0 mt-0.5" />
            <div>
              <strong className="text-blue-800 dark:text-blue-200">نکته حرفه‌ای گاد: </strong>
              {current.proTip}
            </div>
          </div>

          {isLast && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/14 bg-slate-50 dark:bg-[#0B0E15] px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
                سازنده برنامه: <span className="text-amber-700 dark:text-amber-400">کریمی</span>
              </div>
              {/* این بخش برای Capacitor آماده شده */}
              <a
                href="tel:09128357950"
                onClick={(e) => {
                  if (NativeServices.runtime.isNative()) {
                    e.preventDefault();
                    void NativeServices.phone.call('09128357950');
                  }
                }}
                className="min-h-[44px] px-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors tabular-nums"
                dir="ltr"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>{toPersianDigits('09128357950')}</span>
              </a>
            </div>
          )}
        </div>

        {/* Footer Navigation (Thumb-friendly large buttons) */}
        <div className="px-4 sm:px-5 py-3 sm:py-4 pb-keyboard-safe border-t border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#151A26] flex items-center justify-between gap-2.5 shrink-0 sticky bottom-0 z-10">
          <button
            type="button"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-white/18 bg-white dark:bg-[#1C2232] hover:bg-slate-100 dark:hover:bg-[#242B3E] disabled:opacity-35 text-sm font-bold text-slate-800 dark:text-white flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowRight className="w-4 h-4" />
            <span>قبلی</span>
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(GUIDE_STEPS.length - 1, i + 1))}
              className="flex-1 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>گام بعدی</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCloseDone}
              className="flex-1 min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gavel className="w-4 h-4" />
              <span>بسیار خب، بریم برای بازی!</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
