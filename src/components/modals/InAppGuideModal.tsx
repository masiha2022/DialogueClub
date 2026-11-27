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
    title: 'گام ۱: صفحه اصلی و لیست کافه',
    subtitle: 'دکمه‌های دسترسی سریع و مدیریت ۱۲ صندلی میز',
    icon: <Users className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: '۴ دکمه سریع در بالای لیست',
        detail:
          'در بالای صفحه، دکمه‌های «شروع» (انتخاب سناریو)، «تایمر»، «کافه» (بانک اعضا) و «دیالوگ» (معرفی کافه) همیشه آماده هستند تا با یک لمس وارد بخش مورد نظر شوید.',
      },
      {
        heading: 'لیست مینیمال ۱۲ صندلی (سیت ۱ تا ۱۲)',
        detail:
          'با زدن روی نام هر سیت، می‌توانید از اعضای کافه انتخاب کنید یا نام بازیکن جدید و شماره موبایل او را ثبت نمایید. با دکمه + ردیف جدید اضافه می‌شود.',
      },
      {
        heading: 'آیکون سفارشات کافه و جمع کل',
        detail:
          'در ستون‌های سمت چپ لیست، آیکون ۴ مورد کافه همراه با جمع تیک‌های هر ستون دقیقاً کنار آیکون همان ستون به‌صورت لحظه‌ای نمایش داده می‌شود.',
      },
    ],
    proTip:
      'تمامی ۱۲ سیت و سفارشات میز در صفحه موبایل بدون نیاز به اسکرول دیده می‌شوند تا وسط بازی سرعت عمل بالایی داشته باشید.',
  },
  {
    title: 'گام ۲: کافه، اعضا و پیام گروهی',
    subtitle: 'مدیریت کامل بانک اطلاعات بازیکنان',
    icon: <Coffee className="w-6 h-6 text-emerald-400" />,
    accentClass: 'border-emerald-500/35 bg-emerald-500/12',
    points: [
      {
        heading: 'انتخاب آماده بازی، دبل‌تیک و بازیکنان دور قبل',
        detail:
          'با زدن روی نام هر عضو، نام او هایلایت شده و به لیست آماده بازی اضافه می‌شود (زدن دوباره، او را حذف می‌کند). دکمه دبل‌تیک بالا همه اعضا را انتخاب یا لغو می‌کند و بازیکنان دور قبل خودکار به بالای لیست می‌آیند.',
      },
      {
        heading: 'پروفایل، تماس مستقیم و یادداشت محرمانه',
        detail:
          'هر ردیف شامل عکس پروفایل، دکمه تماس مستقیم و دکمه ویرایش است. درون ویرایش، امکان افزودن عکس، توضیحات شخصی (مخفی در لیست) و حذف عضو قرار دارد.',
      },
      {
        heading: 'پیام گروهی و اکسپورت / ایمپورت و مرج',
        detail:
          'با دکمه «پیام گروهی» می‌توانید پیامک دعوت همگانی برای همه یا اعضای آماده بازی بفرستید. آیکون‌های اکسپورت و ایمپورت در نوار بالا هم امکان پشتیبان‌گیری و مرج بانک اعضا بین گوشی‌ها را می‌دهند.',
      },
    ],
    proTip:
      'برای نگهداری لیست مشتریان کافه بین چند دستگاه، از اکسپورت JSON خروجی بگیرید و در گوشی جدید با حالت «مرج» ادغام کنید تا اطلاعات قبلی پاک نشود.',
  },
  {
    title: 'گام ۳: سناریو، توزیع نقش حضوری و پیامکی',
    subtitle: 'آماده‌سازی میز با هر تعداد بازیکن',
    icon: <ShieldCheck className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'انتخاب سناریو مستقل از تعداد لیست',
        detail:
          'تعداد بازیکنان سناریو محدود به نفرات لیست آماده بازی نیست. بازیکنانی که نام دارند با «شماره صندلی و نام» و سایر صندلی‌ها با «شماره صندلی» نقش می‌گیرند.',
      },
      {
        heading: 'تنظیم یک‌سوم مافیا، ویرایش متنی و توزیع حضوری',
        detail:
          'با کم یا زیاد کردن بازیکنان، ترکیب نقش‌ها با قانون یک‌سوم مافیا متعادل می‌شود و سناریو را می‌توانید به‌صورت فایل متنی (.txt) ویرایش یا به اشتراک بگذارید. پس از «توزیع نقش»، کارت هر بازیکن با قفل یک‌طرفه نمایش داده می‌شود.',
      },
      {
        heading: 'توزیع نقش با پیامک (SMS)',
        detail:
          'در صفحه «توزیع نقش»، اگر تمام بازیکنان حاضر در بازی دارای شماره تماس معتبر باشند، دکمه «توزیع نقش با پیامک» زیر دکمه توزیع نقش فعال می‌شود تا نقش هر صندلی را مستقیم پیامک کنید.',
      },
    ],
    proTip:
      'پیش از شروع توزیع، با دکمه «بُر زدن مجدد» می‌توانید بارها چیدمان تصادفی تازه‌ای بسازید.',
  },
  {
    title: 'گام ۴: تایمر، کلام آخر و موزیک شب',
    subtitle: 'کنترل ریتم صحبت‌ها با زنگ پذیرش هتل و آهنگ شب',
    icon: <Timer className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'زنگ پذیرش هتل در کلام آخر و پایان وقت',
        detail:
          'هنگام ورود به زمان «کلام آخر» (قابل تنظیم در شخصی‌سازی)، رنگ تایمر کهربایی شده و زنگ پذیرش هتل یک بار نواخته می‌شود؛ در پایان وقت نیز زنگ دو بار به صدا درمی‌آید.',
      },
      {
        heading: 'زمان‌های آماده و کلید بی‌صدا',
        detail:
          'میان‌برهای تایمر (پیش‌فرض ۱۵، ۳۰ و ۶۰ ثانیه)، کلید کلام آخر و آیکون بلندگو برای بی‌صدا کردن فوری زیر کادر تایمر در دسترس هستند.',
      },
      {
        heading: 'پخش آهنگ شب آفلاین یا دلخواه از گوشی',
        detail:
          'موسیقی شب داخلی به‌صورت کاملاً آفلاین آماده پخش است و علاوه بر آن می‌توانید آهنگ‌های دلخواه خود را از حافظه گوشی اضافه کنید.',
      },
    ],
    proTip:
      'اگر صدای زنگ پخش نشد، دکمه بلندگو روبه‌روی «کلام آخر» و کلید بی‌صدا نکردن صدای گوشی را بررسی کنید.',
    hasSoundTest: true,
  },
  {
    title: 'گام ۵: شخصی‌سازی و اجرای ۱۰۰٪ آفلاین',
    subtitle: 'تنظیمات ستون‌های کافه، ظاهر، صدا و منابع داخلی',
    icon: <SlidersHorizontal className="w-6 h-6 text-violet-400" />,
    accentClass: 'border-violet-500/35 bg-violet-500/12',
    points: [
      {
        heading: 'تغییر آیکون ستون‌های کافه، ظاهر و تایمر',
        detail:
          'در بخش تنظیمات (آیکون بالای صفحه اصلی) می‌توانید بین حالت «روز» و «شب» جابه‌جا شوید، آیکون ۴ ستون کافه را انتخاب کنید، پس‌زمینه دلخواه بگذارید و مقادیر تایمر و صدا را شخصی‌سازی کنید.',
      },
      {
        heading: 'بدون نیاز به اینترنت (منابع داخل پوشه assets)',
        detail:
          'تمام فونت‌ها، تصاویر، زنگ‌ها و فایل‌های صوتی پیش‌فرض به‌صورت یکپارچه درون پوشه assets برنامه قرار گرفته‌اند تا دیالوگ در کافه و بدون اتصال به اینترنت هم ۱۰۰٪ روان و کامل اجرا شود.',
      },
    ],
    proTip:
      'برنامه را با گزینه Add to Home Screen روی گوشی نصب کنید تا مانند یک اپلیکیشن بومی تمام‌صفحه و کاملاً آفلاین کار کند.',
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
                راهنمای دیالوگ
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
              <a
                href="tel:09128357950"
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
        <div className="px-5 py-4 pb-safe border-t border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#151A26] flex items-center justify-between gap-2.5 shrink-0">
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
