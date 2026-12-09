import fs from 'node:fs';
import { transformSync } from 'esbuild';

// ۱. اصلاح قطعی پل پیامک اندروید در mobilePermissions.ts, mobileSms.ts و ModeratorReadyScreen.tsx
for (const f of ['src/utils/mobilePermissions.ts', 'src/utils/mobileSms.ts', 'src/services/nativeServices.ts']) {
  if (fs.existsSync(f)) {
    let txt = fs.readFileSync(f, 'utf8');
    txt = txt.replaceAll('ClubManAndroid', 'GodClubAndroid');
    fs.writeFileSync(f, txt);
  }
}

const smsPath = 'src/utils/mobileSms.ts';
if (fs.existsSync(smsPath)) {
  let sms = fs.readFileSync(smsPath, 'utf8');
  if (!sms.includes('__directGodClubBridge')) {
    sms = sms.replace(
      'const bridge = getNativeAndroidBridge();',
      `// __directGodClubBridge
  const bridge = getNativeAndroidBridge() || (typeof window !== 'undefined' ? (window as any).GodClubAndroid : null);`
    );
    fs.writeFileSync(smsPath, sms);
  }
}

const modScreenPath = 'src/components/screens/ModeratorReadyScreen.tsx';
if (fs.existsSync(modScreenPath)) {
  let ms = fs.readFileSync(modScreenPath, 'utf8');
  ms = ms.replaceAll("preferredMode: 'direct-android', preferredMode: 'direct-android',", "preferredMode: 'direct-android',");
  transformSync(ms, { loader: 'tsx' });
  fs.writeFileSync(modScreenPath, ms);
}
// ۲. اتصال دقیق ۳ سربرگ تنظیمات در CustomizationModal.tsx (کافه | بازی و صدا | سیستم)
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // تنظیم تب پیش‌فرض روی 'cafe' و تبدیل نوار تب‌ها به ۳ ستونه (grid-cols-3)
  cm = cm.replace("const [activeTab, setActiveTab] = useState<any>('game');", "const [activeTab, setActiveTab] = useState<SettingsTab>('cafe');");
  cm = cm.replace(
    '<div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#151A26]">',
    '<div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/60 dark:bg-[#151A26]">'
  );

  // انتقال بلوک «آهنگ شب، زنگ تایمر، تایمر و کارت حرکت آخر» از تب data به انتهای تب game
  const nightStart = cm.indexOf('{/* Night Cover Music Track Selection */}');
  const systemStart = cm.indexOf('{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}');
  if (nightStart !== -1 && systemStart !== -1 && systemStart > nightStart) {
    // پیدا کردن مرز بسته شدن بلوک قبلی (</> ) قبل از systemStart
    const splitMarker = cm.lastIndexOf("{activeTab === 'data' && (", systemStart);
    if (splitMarker !== -1 && splitMarker > nightStart) {
      const audioAndTimerBlock = cm.slice(nightStart, splitMarker);
      // حذف بلوک صدا و تایمر از تب data
      cm = cm.slice(0, nightStart) + cm.slice(splitMarker);

      // درج بلوک صدا و تایمر در انتهای تب game (دقیقاً قبل از بسته شدن activeTab === 'game')
      const cafeTabMarker = cm.indexOf("{activeTab === 'cafe' && (");
      if (cafeTabMarker !== -1) {
        const endOfGameBlock = cm.lastIndexOf('</>', cafeTabMarker);
        if (endOfGameBlock !== -1) {
          cm = cm.slice(0, endOfGameBlock) + '\n' + audioAndTimerBlock + '\n            ' + cm.slice(endOfGameBlock);
        }
      }
    }
  }

  // اصلاح آدرس دانلود مستقیم گوگل درایو / شیت در runSharedLinkRestore
  cm = cm.replace(
    "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');",
    "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');"
  );
  cm = cm.replace(
    "targetUrl = 'https://google.com' + driveMatch[1];",
    "targetUrl = 'https://google.com' + driveMatch[1];"
  );

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
// ۳. به‌روزرسانی کامل محتوای راهنمای برنامه (InAppGuideModal.tsx) متناسب با تغییرات جدید
const guidePath = 'src/components/modals/InAppGuideModal.tsx';
if (fs.existsSync(guidePath)) {
  let gd = fs.readFileSync(guidePath, 'utf8');

  // به‌روزرسانی گام ۱ (اشاره به تب کافه به جای عمومی)
  gd = gd.replace(
    'در «تنظیمات ← عمومی ← تنظیمات صندوق»',
    'در «تنظیمات ← کافه ← تنظیمات صندوق»'
  );

  // به‌روزرسانی گام ۲ (اشاره به حذف گروهی و پشتیبان‌گیری یکپارچه در تب سیستم)
  gd = gd.replace(
    'دکمه‌های دفترتلفن، لیست‌ها، اشتراک، اکسپورت، ایمپورت و ادغام هم در نمای تخصصی در دسترس‌اند.',
    'دکمه‌های دفترتلفن، لیست‌ها و «حذف گروهی» هم در نمای تخصصی در دسترس‌اند و پشتیبان‌گیری ابری در سربرگ «سیستم» تنظیمات انجام می‌شود.'
  );

  // به‌روزرسانی گام ۳ (اشاره به ارسال مستقیم پیامک همراه با نام سناریو)
  gd = gd.replace(
    'در حالت پیامی می‌توان نقش‌ها را با پیامک (تکی یا همزمان در اندروید)، بله، تلگرام یا واتساپ ارسال کرد و برای افراد بی‌شماره همان لحظه شماره ثبت نمود.',
    'در حالت پیامی می‌توان نقش‌ها را همراه با «نام سناریو» مستقیماً از داخل برنامه با پیامک (تکی یا گروهی بدون باز شدن پیام‌رسان گوشی) یا از طریق بله، تلگرام و واتساپ ارسال کرد.'
  );

  // به‌روزرسانی کامل گام ۵ (معرفی ۳ سربرگ جدید: کافه، بازی و صدا، سیستم + Google Drive + ادغام/جایگزینی)
  const step5Start = gd.indexOf("title: 'گام ۵:");
  const step5End = gd.indexOf('];\n\nexport const InAppGuideModal');
  if (step5Start !== -1 && step5End !== -1 && step5End > step5Start) {
    const newStep5 = `title: 'گام ۵: تنظیمات ۳گانه، پشتیبان‌گیری در Google Drive و اشتراک با همکاران',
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
`;
    gd = gd.slice(0, step5Start) + newStep5 + gd.slice(step5End);
  }

  transformSync(gd, { loader: 'tsx' });
  fs.writeFileSync(guidePath, gd);
}
