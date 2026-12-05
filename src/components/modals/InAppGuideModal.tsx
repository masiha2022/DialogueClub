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
    title: 'گام ۱: صفحه اصلی، لیست آماده بازی و ثبت سفارش کافه',
    subtitle: 'تاریخ هجری شمسی، دسترسی سریع، منوی کامل کافه و گزارش باریستا',
    icon: <Users className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'تاریخ شمسی ایران، لوگوی دیالوگ و ۳ دکمه دسترسی سریع',
        detail:
          'در نوار بالای صفحه اصلی، لوگوی «Dialogue» (برای مشاهده معرفی و اطلاعات کافه دیالوگ)، تاریخ رسمی هجری شمسی ایران و دکمه‌های «راهنما» و «تنظیمات» قرار دارند و زیر آن ۳ دکمه «شروع»، «تایمر» و «کلاب» برای ورود فوری در دسترس هستند.',
      },
      {
        heading: 'چای، آب و افزایش تعداد در «منو»',
        detail:
          'دو ستون اول از سمت راست جدول برای سفارش سریع «چای» و «آب» است و با بخش منو همگام است تا در صورت نیاز بتوانید تعداد آن‌ها را در منو افزایش دهید یا از منوی کامل کافه (نوشیدنی گرم و سرد، بستنی، قلیان و غذا) سایر سفارش‌ها را با تعداد و قیمت انتخاب کنید.',
      },
      {
        heading: 'دکمه «ثبت» و گزارش آماده برای باریستا',
        detail:
          'در بالای ستون دکمه «منو»، دکمه «ثبت» قرار دارد که گزارش کافه (تاریخ و ساعت، خلاصه سفارشات جهت آماده‌سازی سریع و لیست کامل بازیکنان با سفارش‌هایشان بدون قیمت) را از طریق پیامک، بله، تلگرام یا واتساپ برای باریستا ارسال می‌کند.',
      },
    ],
    proTip:
      'تمامی صندلی‌ها و سفارشات میز بدون شلوغی در موبایل دیده می‌شوند و بازیکنانی که شماره تماس ندارند در کنار نامشان با آیکون خط‌خورده گوشی مشخص می‌شوند.',
  },
  {
    title: 'گام ۲: کلاب، پیام‌رسان بله، فیلترها و تولدها',
    subtitle: 'مدیریت بانک اعضا، لیست‌های آماده و ارسال پیام',
    icon: <Coffee className="w-6 h-6 text-emerald-400" />,
    accentClass: 'border-emerald-500/35 bg-emerald-500/12',
    points: [
      {
        heading: 'فیلتر چندانتخابی و پیگیری تولدها (هجری شمسی)',
        detail:
          'از دکمه فیلتر کنار دکمه افزودن (+) می‌توانید چند شرط را هم‌زمان ترکیب کنید: آماده بازی، آقایان/خانم‌ها، بدون شماره/دارای شماره، بدون تولد/دارای تولد و فیلترهای «تولد امروز»، «تولد این هفته»، «تولد این ماه» یا تاریخ دلخواه شمسی.',
      },
      {
        heading: 'ذخیره لیست‌ها، چند شماره تماس و افراد هم‌نام',
        detail:
          'در پروفایل هر عضو می‌توانید چند شماره تماس ثبت کنید و اعضای هم‌نام به‌صورت خودکار با شناسه مستقل تفکیک می‌شوند. با زدن نام هر عضو به لیست آماده بازی اضافه می‌شود و از «لیست‌ها» ترکیب‌های آماده را ذخیره کنید.',
      },
      {
        heading: 'تماس، پیام گروهی و پشتیبانی از «بله»',
        detail:
          'در کنار هر عضو و در دکمه «پیام گروهی»، علاوه بر تماس/پیامک، تلگرام و واتساپ، پیام‌رسان «بله» (با لینک مستقیم ble.ir و کپی خودکار متن پیام) نیز در دسترس است.',
      },
    ],
    proTip:
      'تنظیمات لینک گوگل‌شیت، اکسپورت/ایمپورت و ادغام بانک اعضا، و انتخاب روش پیش‌فرض تماس با اعضا و باریستا در بخش «تنظیمات» (آیکون بالای صفحه اصلی) قرار دارند.',
  },
  {
    title: 'گام ۳: سناریو، توزیع نقش حضوری و پیامی',
    subtitle: 'آماده‌سازی سریع میز و ارسال نقش در پیامک، بله، تلگرام یا واتساپ',
    icon: <ShieldCheck className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'چیدمان دکمه‌های سناریو و هماهنگی با لیست آماده بازی',
        detail:
          'در بخش سناریو، دکمه شروع هر سناریو بین دکمه راهنما (قوانین) و دکمه ویرایش قرار دارد. پس از انتخاب سناریو، دکمه «توزیع نقش‌ها و شروع بازی» بالای ترکیب نقش‌هاست و با تعداد بازیکنان آماده هماهنگ می‌شود.',
      },
      {
        heading: 'تنظیم یک‌سوم مافیا و توزیع حضوری امن',
        detail:
          'با تغییر تعداد بازیکنان، دکمه «تنظیم خودکار» نقش‌ها را بر پایه نسبت استاندارد یک‌سوم مافیا متعادل می‌کند. بازیکنانی که نام دارند با «شماره صندلی · نام» و بقیه با «شماره صندلی» کارت یک‌طرفه می‌گیرند.',
      },
      {
        heading: 'توزیع پیامکی همزمان و تکمیل شماره در لحظه',
        detail:
          'در صفحه «آماده توزیع نقش»، می‌توانید نقش هر صندلی را از طریق پیامک، بله، تلگرام یا واتساپ ارسال کنید و در روش پیامک با دکمه «ارسال همزمان همه» پیام‌ها را پشت‌سرهم و خودکار برای کل میز بفرستید. اگر بازیکنی شماره نداشته باشد با زدن نامش در همین بخش شماره او مستقیماً در بانک اطلاعات ثبت می‌شود.',
      },
    ],
    proTip:
      'پیش از شروع توزیع، با دکمه «بُر زدن» می‌توانید بارها چیدمان تصادفی تازه‌ای بسازید یا قوانین شب همان سناریو را مرور کنید.',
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
        heading: 'زمان‌های آماده، زنگ دستی و کلید بی‌صدا',
        detail:
          'زمان‌های آماده تایمر، کلید کلام آخر، دکمه «زنگ دستی» برای اخطار فوری گرداننده و کلید بی‌صدا کردن زیر کادر تایمر در دسترس هستند.',
      },
      {
        heading: 'پخش آهنگ شب دلخواه از حافظه گوشی',
        detail:
          'می‌توانید چند آهنگ شب و فایل صدای زنگ دلخواه خود را از حافظه گوشی در تنظیمات اضافه کنید تا بدون نیاز به اینترنت پخش شوند.',
      },
    ],
    proTip:
      'اگر صدای زنگ پخش نشد، کلید بی‌صدا در کادر تایمر و دکمه بی‌صدا نبودن صدای گوشی را بررسی کنید.',
    hasSoundTest: true,
  },
  {
    title: 'گام ۵: تنظیمات، ویرایش منوی کافه و بکاپ کامل',
    subtitle: 'مقیاس نمایش، مدیریت منو، گوگل‌شیت و پشتیبان‌گیری یکپارچه',
    icon: <SlidersHorizontal className="w-6 h-6 text-violet-400" />,
    accentClass: 'border-violet-500/35 bg-violet-500/12',
    points: [
      {
        heading: 'ظاهر برنامه، بزرگنمایی و منوی کامل کافه',
        detail:
          'در تنظیمات می‌توانید تم «روز» و «شب»، بزرگنمایی (۷۵٪ تا ۱۲۵٪)، شماره باریستا و نحوه ارسال را تنظیم کنید و تمامی آیتم‌های منوی کافه را ویرایش، حذف، اضافه یا با فایل ساده اکسپورت و ایمپورت نمایید.',
      },
      {
        heading: 'گوگل‌شیت، اکسپورت/مرج اعضا و بکاپ کامل',
        detail:
          'لینک گوگل‌شیت قابل ذخیره و ویرایش در تنظیمات قرار دارد؛ همچنین ابزار اکسپورت/ایمپورت و ادغام اعضا و «بکاپ کامل کافه» (شامل سناریوها، اعضا، منوی کافه، لیست‌ها، میز و تنظیمات) در دسترس است.',
      },
      {
        heading: 'اجرای ۱۰۰٪ آفلاین بدون نیاز به اینترنت',
        detail:
          'تمام فونت‌ها، تصاویر، زنگ‌ها و منطق تقویم شمسی به‌صورت داخلی در برنامه تعبیه شده‌اند تا در فضای کلاب و بدون اینترنت کاملاً روان کار کند.',
      },
    ],
    proTip:
      'برنامه را با گزینه Add to Home Screen روی گوشی نصب کنید تا مانند یک اپلیکیشن بومی تمام‌صفحه و کاملاً آفلاین اجرا شود.',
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
