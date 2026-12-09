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
    title: 'گام ۱: میز بازی، ثبت سفارش کافه و صندوق',
    subtitle: 'دسترسی سریع، دکمه سفارش مرحله‌ای، صندوق فوری و بانک کافه',
    icon: <Users className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'نوار بالای خانه، تاریخ شمسی و ۳ دکمه اصلی',
        detail:
          'در بالای صفحه اصلی، نام «GodClub»، تاریخ رسمی هجری شمسی ایران و دکمه‌های «راهنما» و «تنظیمات» قرار دارند و زیر آن ۳ دکمه «شروع»، «تایمر» و «کلاب» برای ورود سریع دیده می‌شوند.',
      },
      {
        heading: 'ثبت تیک‌های سریع و منوی کامل کافه روی میز',
        detail:
          'دو ستون اول جدول میز برای تیک سریع است و با بخش «منو» همگام می‌شود؛ با لمس دکمه منو در ردیف هر بازیکن می‌توانید تعداد چای، آب یا هر آیتم دلخواه را دقیق ثبت کنید.',
      },
      {
        heading: '«سفارش» مرحله‌ای و دکمه فوری «صندوق» بالای جدول',
        detail:
          'دکمه «سفارش» لیست سفارش‌ها را به باریستا گزارش می‌دهد و اگر قبل از «صفر کردن تیک‌ها» یا «صندوق» دوباره زده شود، فقط سفارش‌های جدید را گزارش می‌کند. با زدن دکمه «صندوق» در وسط نوار بالای جدول، بدون تایید اضافه هزینه بازی (ورودی × تعداد بازیکنان)، سفارش‌ها و بانک کافه به حساب بازیکنان ثبت شده، تمام تیک‌ها صفر و دکمه سفارش آزاد می‌شود.',
      },
      {
        heading: 'بانک کافه و وضعیت مستقل بانوان',
        detail:
          'در «تنظیمات ← کافه ← تنظیمات صندوق» یا داخل «منو» می‌توانید مبلغ «ورودی هر بازیکن»، «حداقل بانک کافه»، فعال/غیرفعال بودن آن و معافیت مستقل «بانوان» را تنظیم کنید؛ در صورت کمتر بودن سفارش از مبلغ بانک کافه تا هنگام تسویه، مابه‌التفاوت به فیش اضافه می‌شود.',
      },
    ],
    proTip:
      'تمامی صندلی‌ها، تیک‌های کافه و ابزارهای چیدمان بدون شلوغی روی موبایل جا می‌گیرند و بازیکنان بدون شماره تماس کنار نامشان با آیکون خط‌خورده گوشی مشخص می‌شوند.',
  },
  {
    title: 'گام ۲: کلاب، نمای مینیمال/تخصصی، فیلتر تک‌حالته و پیام هوشمند',
    subtitle: 'مدیریت اعضا، فیلترهای غیرمتضاد، تماس مستقیم و پیام گروهی هوشمند',
    icon: <Coffee className="w-6 h-6 text-emerald-400" />,
    accentClass: 'border-emerald-500/35 bg-emerald-500/12',
    points: [
      {
        heading: 'نمای «مینیمال» و «تخصصی» + انتقال انتخاب‌شده‌ها به بالا',
        detail:
          'در نمای «مینیمال» فقط جستجو، فیلتر نمایش و دکمه‌های نام اعضا به‌صورت خط‌به‌خط برای انتخاب سریع نمایش داده می‌شوند و آخرین بازیکنان انتخاب‌شده به ابتدای لیست می‌آیند. در نمای «تخصصی» ابزارهای کامل مدیریت و دکمه تماس تلفنی دایره‌ای روی هر ردیف فعال است.',
      },
      {
        heading: 'فیلتر نمایش تک‌حالته در هر بخش و فیلتر تولد شمسی',
        detail:
          'در پنجره «فیلتر نمایش»، گزینه‌های متضاد (آماده/غایب، بدهکار/بستانکار/تسویه، آقا/خانم، شماره‌دار/چندشماره/بی‌شماره و دارای تولد/بی‌تولد) به‌صورت کلید تک‌حالته هستند تا همزمان انتخاب نشوند. فیلترهای تولد شمسی (امروز، این هفته، این ماه یا تاریخ دقیق) نیز در هر دو نمای مینیمال و تخصصی اعمال می‌شوند.',
      },
      {
        heading: 'پیام گروهی برای اعضای انتخاب‌شده با کلمات هوشمند',
        detail:
          'ارسال پیام گروهی محدود به اعضای انتخاب‌شده (یا فیلترشده) است و با برچسب‌های هوشمند {نام}، {نام_خانوادگی}، {نام_کامل}، {عنوان}، {مانده_حساب} و {شماره} متن برای هر بازیکن شخصی‌سازی می‌شود (پیامک، بله، تلگرام و واتساپ).',
      },
      {
        heading: 'حساب بازیکن در پروفایل، دفترتلفن و ابزارهای مدیریت',
        detail:
          'در پروفایل هر عضو علاوه بر چند شماره تماس، جنسیت، تولد و یادداشت، بخش «حساب بازیکن» برای مشاهده مانده، ثبت پرداخت/بدهی و تاریخچه صندوق وجود دارد. دکمه‌های دفترتلفن، لیست‌ها و «حذف گروهی» هم در نمای تخصصی در دسترس‌اند و پشتیبان‌گیری ابری در سربرگ «سیستم» تنظیمات انجام می‌شود.',
      },
    ],
    proTip:
      'عدد بنفش روی دکمه «ادغام» در نمای تخصصی، پروفایل‌های هم‌نام یا تکراری را برای تجمیع شماره‌ها و جلوگیری از دوگانگی حساب نشان می‌دهد.',
  },
  {
    title: 'گام ۳: سناریو، بانک نقش و توزیع حضوری یا پیامی',
    subtitle: 'مدیریت مینیمال نقش‌ها، تعادل یک‌سوم مافیا و ارسال سریع',
    icon: <ShieldCheck className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'کارت‌های بانک نقش با نوار ابزار مینیمال یک‌ردیفه',
        detail:
          'در بانک نقش، هر کارت علاوه بر توضیح اصلی، نام‌های متفاوت در سناریوها، توانایی ویژه و نقش مقابل را نشان می‌دهد و دکمه‌های «افزودن نکته»، «ویرایش سناریو» و «افزودن به سناریو» به‌صورت مینیمال در یک ردیف پایین کارت قرار دارند.',
      },
      {
        heading: 'هماهنگی با تعداد بازیکنان و نسبت یک‌سوم مافیا',
        detail:
          'با انتخاب سناریو، چیدمان نقش‌ها با بازیکنان آماده میز هماهنگ می‌شود و دکمه «تنظیم خودکار» ترکیب مافیا و شهروند را بر پایه نسبت استاندارد یک‌سوم مافیا بالانس می‌کند.',
      },
      {
        heading: 'توزیع حضوری امن و ارسال پیامی',
        detail:
          'در توزیع حضوری، کارت یک‌طرفه هر بازیکن با نام یا شماره صندلی نمایش داده می‌شود. در حالت پیامی می‌توان نقش‌ها را همراه با «نام سناریو» مستقیماً از داخل برنامه با پیامک (تکی یا گروهی بدون باز شدن پیام‌رسان گوشی) یا از طریق بله، تلگرام و واتساپ ارسال کرد.',
      },
    ],
    proTip:
      'اگر هنگام توزیع پیامی بازیکنی شماره نداشته باشد، با لمس نام او در همان صفحه می‌توانید شماره تماسش را مستقیماً در بانک کلاب ذخیره کنید.',
  },
  {
    title: 'گام ۴: تایمر، کارت حرکت آخر، اعلان و موزیک شب',
    subtitle: 'کلام آخر، زنگ هتل، انتخاب کارت حرکت آخر مشابه کارت نقش و فاز شب',
    icon: <Timer className="w-6 h-6 text-amber-400" />,
    accentClass: 'border-amber-500/35 bg-amber-500/12',
    points: [
      {
        heading: 'زنگ پذیرش هتل در کلام آخر و پایان زمان + اعلان',
        detail:
          'با ورود تایمر به بازه «کلام آخر»، کادر تایمر کهربایی شده و ۱ زنگ پذیرش هتل نواخته می‌شود؛ در پایان وقت ۲ زنگ به صدا درمی‌آید و در صورت فعال بودن مجوز اعلان، نوتیفیکیشن پایان زمان هم نمایش داده می‌شود.',
      },
      {
        heading: 'انتخاب و نمایش کارت حرکت آخر مشابه کارت نقش',
        detail:
          'کارت‌های حرکت آخر زیر پخش‌کننده شب به شکل کارت‌های مخفی چیده شده‌اند و با لمس هر کارت یا «انتخاب تصادفی»، کارت تمام‌صفحه مشابه کارت نقش باز می‌شود. اگر کارت برگردانده نشود و دکمه «بستن» زده شود، از مجموعه حذف نخواهد شد.',
      },
      {
        heading: 'پخش موزیک شب و صدای زنگ دلخواه از حافظه دستگاه',
        detail:
          'می‌توانید چند فایل موزیک شب و صدای زنگ سفارشی را از حافظه دستگاه در تنظیمات اضافه کنید تا در فاز شب و تایمر کاملاً آفلاین پخش شوند.',
      },
    ],
    proTip:
      'اگر زنگ پایان وقت پخش نشد، بی‌صدا نبودن تایمر و بلندی صدای رسانه گوشی را با دکمه‌های تست زیر بررسی کنید.',
    hasSoundTest: true,
  },
  {
    title: 'گام ۵: تنظیمات ۳گانه، پشتیبان‌گیری در Google Drive و اشتراک با همکاران',
    subtitle: 'سربرگ‌های کافه، بازی و صدا، سیستم و حالت ادغام اطلاعات',
    icon: <SlidersHorizontal className="w-6 h-6 text-violet-400" />,
    accentClass: 'border-violet-500/35 bg-violet-500/12',
    points: [
      {
        heading: 'تنظیمات منظم در ۳ سربرگ: کافه، بازی و صدا، سیستم',
        detail:
          'در تب «کافه» تنظیمات صندوق (ورودی، بانک کافه، معافیت بانوان)، نحوه تماس اعضا، منوی کافه و سفارش باریستا قرار دارند. تب «بازی و صدا» شامل تم نمایش، مقیاس، تم کارت‌ها، آهنگ شب، زنگ‌ها، تایمر و کارت‌های حرکت آخر است.',
      },
      {
        heading: 'پشتیبان‌گیری CSV در Google Drive و اشتراک با همکاران (تب سیستم)',
        detail:
          'در سربرگ «سیستم» می‌توانید از ۳ بخش اصلی (بانک اعضا و تراکنش‌ها، منوی کافه، سناریوها و نقش‌ها) فایل CSV قابل ویرایش در Google Drive ذخیره کنید یا با دکمه‌های «کپی» و «پیست» اطلاعات را مستقیم با همکاران ردوبدل نمایید.',
      },
      {
        heading: 'بازیابی از لینک اشتراک‌گذاری و حالت «ادغام (فقط جدید)»',
        detail:
          'با وارد کردن لینک اشتراک‌گذاری Google Drive یا Google Sheets در کادر بالای تب «سیستم»، اطلاعات مستقیماً دریافت می‌شوند. با انتخاب حالت «ادغام (فقط جدید)» فقط رکوردهای جدید اضافه می‌شوند و داده‌های فعلی حفظ می‌گردند.',
      },
    ],
    proTip:
      'در انتهای سربرگ «سیستم» وضعیت مجوزهای دستگاه نمایش داده می‌شود که پس از تایید، با برچسب سبز «مجاز» مشخص می‌گردند.',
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
