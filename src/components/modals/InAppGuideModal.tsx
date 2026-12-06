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
    title: 'گام ۱: صفحه اصلی، میز بازی و ثبت سفارش کافه',
    subtitle: 'تاریخ هجری شمسی، دسترسی سریع، منوی کافه و گزارش باریستا',
    icon: <Users className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'برند ClubMan، تاریخ شمسی ایران و ۳ دکمه دسترسی سریع',
        detail:
          'در نوار بالای صفحه اصلی، نام و لوگوی «ClubMan»، تاریخ رسمی هجری شمسی ایران و دکمه‌های «راهنما» و «تنظیمات» قرار دارند و زیر آن ۳ دکمه «شروع»، «تایمر» و «کلاب» برای ورود فوری در دسترس هستند.',
      },
      {
        heading: 'چای، آب و سفارش‌های منو روی میز',
        detail:
          'دو ستون اول جدول برای تیک سریع «چای» و «آب» است و با بخش «منو» همگام می‌شود؛ با زدن دکمه منو برای هر بازیکن می‌توانید تعداد چای و آب یا سایر سفارش‌های کافه را دقیق انتخاب و ثبت کنید.',
      },
      {
        heading: 'دکمه «ثبت» بالای ستون منو و گزارش باریستا',
        detail:
          'در بالای ستون «منو»، دکمه «ثبت» قرار دارد که گزارش کامل کافه (تاریخ و ساعت، جمع‌بندی آیتم‌ها و سفارش هر بازیکن بدون نمایش قیمت) را از طریق پیامک، بله، تلگرام یا واتساپ برای باریستا آماده و ارسال می‌کند.',
      },
    ],
    proTip:
      'تمامی صندلی‌ها و سفارش‌های میز بدون شلوغی روی موبایل دیده می‌شوند و بازیکنانی که شماره تماس ندارند کنار نامشان با آیکون خط‌خورده گوشی مشخص می‌شوند.',
  },
  {
    title: 'گام ۲: کلاب، اشتراک/اکسپورت/ایمپورت/ادغام و پیام گروهی',
    subtitle: 'مدیریت بانک اعضا، لیست‌های آماده، تولدها و ارتباط سریع',
    icon: <Coffee className="w-6 h-6 text-emerald-400" />,
    accentClass: 'border-emerald-500/35 bg-emerald-500/12',
    points: [
      {
        heading: 'نوار ۴دکمه‌ای اشتراک، اکسپورت، ایمپورت و ادغام اعضا',
        detail:
          'در صفحه کلاب، نوار سریع «اشتراک» (ارسال لیست متنی یا فایل JSON در پیام‌رسان‌ها و کپی)، «اکسپورت» (خروجی فایل JSON کامل یا CSV اکسل فارسی)، «ایمپورت» (فایل JSON/CSV، پیست متن یا انتخاب از دفترتلفن با امکان ادغام یا جایگزینی) و «ادغام» (پروفایل‌های تکراری هم‌نام یا هم‌شماره) همیشه در دسترس است.',
      },
      {
        heading: 'فیلتر چندانتخابی، تولدهای شمسی و ذخیره لیست‌ها',
        detail:
          'از آیکون فیلتر می‌توانید هم‌زمان بر اساس آماده بازی، جنسیت، وضعیت شماره و تولد هجری شمسی (تولد امروز، این هفته، این ماه یا تاریخ دلخواه) فیلتر کنید و با «لیست‌ها» ترکیب‌های پرکاربرد را ذخیره نمایید.',
      },
      {
        heading: 'چند شماره تماس، دفترتلفن و پیام گروهی با پیش‌شماره ۹۸',
        detail:
          'در پروفایل هر عضو امکان ثبت چند شماره تماس و ورود مستقیم از دفترتلفن گوشی وجود دارد. در تماس فردی و «پیام گروهی» نیز پیامک مستقیم، تماس، بله، تلگرام و واتساپ (با استاندارد بین‌المللی ۹۸) پشتیبانی می‌شوند.',
      },
    ],
    proTip:
      'اگر مخاطبان هم‌نام در کلاب دارید یا از چند منبع فایل وارد کرده‌اید، عدد بنفش روی دکمه «ادغام» گروه‌های مشابه را نشان می‌دهد تا شماره‌ها و تولدها در یک پروفایل تجمیع شوند.',
  },
  {
    title: 'گام ۳: سناریو، بانک نقش و توزیع حضوری یا پیامی',
    subtitle: 'تعادل یک‌سوم مافیا، توانایی‌های سناریویی و ارسال سریع نقش‌ها',
    icon: <ShieldCheck className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'تنوع نقش‌ها و نقش مقابل در بانک نقش',
        detail:
          'در بانک نقش، کارت هر نقش علاوه بر توضیح اصلی، نام‌های متفاوت همان نقش در سناریوهای مختلف، توانایی ویژه هر سناریو و نقش مقابل مرتبط را نمایش می‌دهد تا بازیکنان و راوی درک دقیقی از تعامل نقش‌ها داشته باشند.',
      },
      {
        heading: 'هماهنگی خودکار با تعداد بازیکنان و نسبت یک‌سوم مافیا',
        detail:
          'با انتخاب سناریو، چیدمان نقش‌ها با تعداد بازیکنان آماده میز هماهنگ می‌شود و دکمه «تنظیم خودکار» تیم مافیا و شهروند را بر پایه نسبت استاندارد یک‌سوم مافیا بالانس می‌کند.',
      },
      {
        heading: 'توزیع حضوری امن و ارسال پیامکی همزمان',
        detail:
          'در توزیع حضوری، کارت یک‌طرفه هر بازیکن با نام یا شماره صندلی نمایش داده می‌شود. در حالت پیامی نیز می‌توانید نقش‌ها را با بله، تلگرام، واتساپ یا پیامک (از جمله ارسال متمرکز و همزمان پیامک در اندروید) بفرستید.',
      },
    ],
    proTip:
      'اگر هنگام توزیع نقش متوجه شدید بازیکنی شماره تماس ندارد، با لمس نام او در صفحه توزیع می‌توانید شماره‌اش را همان لحظه در بانک کلاب ثبت کنید.',
  },
  {
    title: 'گام ۴: تایمر، کارت حرکت آخر، اعلان و موزیک شب',
    subtitle: 'مدیریت صحبت‌ها، کلام آخر، زنگ هتل و کارت‌های حرکت آخر',
    icon: <Timer className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'زنگ پذیرش هتل در کلام آخر و پایان زمان + اعلان موبایل',
        detail:
          'با ورود تایمر به بازه «کلام آخر»، پس‌زمینه کهربایی شده و ۱ زنگ پذیرش هتل نواخته می‌شود؛ در پایان وقت ۲ زنگ به صدا درمی‌آید و در صورت فعال بودن مجوز اعلان، نوتیفیکیشن پایان زمان هم نمایش داده می‌شود.',
      },
      {
        heading: 'انتخاب تصادفی کارت حرکت آخر (شهروند مافیا)',
        detail:
          'در صفحه تایمر و زیر پخش‌کننده شب، کارت‌های حرکت آخر برای انتخاب تصادفی یا لمس کارت‌های مخفی توسط بازیکن خروجی قرار دارند و با یک لمس می‌توان دسته کارت‌ها را ریست کرد.',
      },
      {
        heading: 'پخش موزیک شب و صدای زنگ دلخواه از حافظه دستگاه',
        detail:
          'می‌توانید چند آهنگ شب و فایل صدای زنگ دلخواه خود را از حافظه گوشی در تنظیمات اضافه کنید تا کاملاً آفلاین در فاز شب پخش شوند.',
      },
    ],
    proTip:
      'اگر زنگ پایان وقت پخش نشد، وضعیت بی‌صدا نبودن کادر تایمر و صدای رسانه گوشی را بررسی کنید.',
    hasSoundTest: true,
  },
  {
    title: 'گام ۵: تنظیمات، مجوزهای اندروید و اجرای آفلاین',
    subtitle: 'شخصی‌سازی کامل، ویرایش منو و کارت‌ها، همگام‌سازی و بکاپ کلاب',
    icon: <SlidersHorizontal className="w-6 h-6 text-violet-400" />,
    accentClass: 'border-violet-500/35 bg-violet-500/12',
    points: [
      {
        heading: 'ظاهر برنامه، منوی کافه و ویرایش کارت‌های حرکت آخر',
        detail:
          'در «تنظیمات» می‌توانید تم روز و شب، بزرگنمایی صفحه (۷۵٪ تا ۱۲۵٪)، شماره باریستا و روش پیش‌فرض ارتباط، آیتم‌های منوی کافه و متن/وضعیت کارت‌های حرکت آخر را ویرایش و مدیریت کنید.',
      },
      {
        heading: 'مدیریت مجوزهای گوشی، لینک همگام‌سازی و بکاپ کامل',
        detail:
          'بخش مجوزها دسترسی دفترتلفن، تماس، پیامک، اعلان و حافظه را بررسی و درخواست می‌کند؛ همچنین لینک گوگل‌شیت / آدرس همگام‌سازی و ابزار «بکاپ کامل ClubMan» (شامل سناریوها، اعضا، منو، کارت‌ها، لیست‌ها و تنظیمات) در دسترس است.',
      },
      {
        heading: 'اجرای ۱۰۰٪ آفلاین و آماده برای اندروید ۸+',
        detail:
          'تمام داده‌ها به‌صورت محلی روی دستگاه ذخیره می‌شوند و تمامی آیکون‌ها، فونت‌ها، زنگ‌ها و منطق تقویم شمسی برای اجرای آفلاین و تبدیل به اپلیکیشن اندروید (Capacitor) تعبیه شده‌اند.',
      },
    ],
    proTip:
      'برای اجرای تمام‌صفحه و آفلاین روی مرورگر موبایل، از گزینه Add to Home Screen استفاده کنید یا نسخه اپ اندروید را نصب نمایید.',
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
                راهنمای ClubMan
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
