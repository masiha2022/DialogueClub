<div align="center">

# 🎭 GodClub — دستیار هوشمند گرداننده مافیا و مدیریت باشگاه

**اپلیکیشن تمام‌آفلاین (PWA + Android Native) ویژه گردانندگان بازی‌های نقش‌محور، کافه‌ها و باشگاه‌های مافیا**

[![Android 8+](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)](#-دریافت-و-نصب-نسخه-اندروید)
[![Capacitor 6](https://img.shields.io/badge/Capacitor-6-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

---

## 📖 معرفی

**GodClub** دستیار جامع و آفلاین برای گردانندگان (God) بازی مافیا و مدیران کافه‌بردگیم است. ابتدا به‌صورت **PWA** ساخته شده و با **Capacitor** + **GitHub Actions** به اپ بومی اندروید (۸.۰ تا ۱۵) تبدیل می‌شود.

تمرکز محصول روی سه حوزه است:

| حوزه | کاربرد |
|------|--------|
| **بازی** | سناریو، نقش، توزیع مخفی، تایمر، صدا، حرکت آخر |
| **کافه** | اعضا، صندوق، منو، سفارش باریستا، بدهکار/بستانکار |
| **سیستم** | پشتیبان‌گیری، همگام‌سازی، مجوزها، تنظیمات دستگاه |

---

## ✨ امکانات کلیدی

### 🎲 مدیریت بازی و سناریوها
- توزیع هوشمند و مخفی نقش‌ها (حضوری با قفل دکمه بازگشت، یا پیامک)
- **ارسال مستقیم پیامک درون‌برنامه‌ای** (تکی/گروهی، فارسی چندبخشی) بدون ترک اپ
- بانک سناریو و نقش، سناریوی سفارشی، کارت حرکت آخر، قوانین شب
- تایمر نوبت و کلام آخر با هشدار صوتی، Haptics، نوتیفیکیشن پس‌زمینه، آهنگ شب و زنگ سفارشی

### ☕ مدیریت باشگاه، اعضا و صندوق
- بانک اعضای کلاب با تاریخ تولد شمسی و یادآور
- ورود از دفترتلفن، Google Sheets، JSON/CSV
- ادغام پروفایل تکراری و حذف گروهی
- منوی کافه، سفارش باریستا، ورودی بازی و حساب اعضا

### ⚙️ تنظیمات (سه سربرگ متصل)
- **کافه** — صندوق، منو، ستون‌ها و پشتیبان کافه
- **بازی و صدا** — تایمر، صوت، لرزش، توزیع نقش
- **سیستم** — بکاپ کامل، همگام‌سازی، ظاهر و مجوزها

---

## 📱 دریافت نسخه اندروید (GitHub Actions)

نیازی به Android Studio روی سیستم شخصی نیست:

1. تب **Actions** همین مخزن
2. آخرین اجرای موفق ورک‌فلو **`Build GodClub Android`**
3. از **Artifacts** دانلود کنید:
   - **`GodClub-Android8plus-Release-APK`** — نصب مستقیم (اندروید ۸+)
   - **`GodClub-Android8plus-Release-AAB`** — انتشار در مارکت

### ارسال پیامک مستقیم (اندروید)
1. مجوز **SMS** و ترجیحاً **Phone** را به GodClub بدهید
2. در تنظیمات گوشی، **سیم‌کارت پیش‌فرض پیامک** را روی یک سیم مشخص بگذارید (نه «هر بار بپرس»)
3. ارسال از داخل اپ انجام می‌شود؛ در صورت شکست شبکه، نتیجه با پیام وضعیت اعلام می‌شود

> برای انتشار عمومی در **Google Play** ممکن است به‌جای `SEND_SMS` به مسیر SMS Composer نیاز باشد (سیاست گوگل).

---

## 🛠️ ساختار فنی

```text
GodClub/
├── .github/workflows/
│   └── build-android.yml          # ساخت خودکار APK / AAB
├── scripts/
│   ├── MainActivity.java          # پل نیتیو: SMS، مجوز، فایل، کلیپبورد
│   ├── patch-android.mjs          # تزریق MainActivity، مجوزها، ProGuard، minSdk 26
│   └── generate-icons.mjs
├── src/
│   ├── components/
│   │   ├── modals/                # تنظیمات، راهنما، قوانین، اشتراک
│   │   └── screens/               # لابی، اعضا، سناریو، توزیع نقش، گرداننده
│   ├── services/nativeServices.ts
│   └── utils/
│       ├── mobileSms.ts           # مسیر پیامک مستقیم / Composer
│       ├── mobilePermissions.ts
│       ├── mobileContacts.ts
│       └── googleSheetsSync.ts
└── capacitor.config.json          # appId: ir.dialogueclub.godclub
```

**پشته:** React 19 · TypeScript · Capacitor 6 · Tailwind · GitHub Actions (R8/minify)

---

## 🚀 اجرای محلی

```bash
npm install --legacy-peer-deps
npm run dev          # توسعه وب
npm run build        # خروجی dist
```

ساخت اندروید در CI با `patch-android.mjs` و `npx cap sync android` انجام می‌شود.

---

## ⚠️ مجوزها و انتشار

| مجوز | کاربرد |
|------|--------|
| `SEND_SMS` | ارسال نقش از داخل اپ |
| `READ_PHONE_STATE` | انتخاب سیم‌کارت پیامک (دو سیم‌کارته) |
| `READ_CONTACTS` | ورود اعضا از دفترتلفن |
| `POST_NOTIFICATIONS` | هشدار تایمر در پس‌زمینه |

برای آپدیت پایدار در مارکت، `keystore` را در **GitHub Secrets** (`ANDROID_KEYSTORE_BASE64`) نگه دارید تا امضا ثابت بماند.

---

## 🗺️ نقشه راه پیشنهادی (اولویت‌بندی)

1. پایداری ارسال پیامک روی OEMهای ایرانی و تست دو سیم‌کارته  
2. یکپارچگی وضعیت مجوز داخل اپ با تنظیمات واقعی سیستم  
3. بهبود UX تنظیمات (سربرگ‌های متصل، بازخورد ارسال غیرمسدود)  
4. تست خودکار بیلد و مسیر SMS در CI  
5. حالت Composer سازگار با Google Play در کنار مسیر مستقیم  
6. پشتیبان ابری اختیاری (Drive/Sheets) با تعارض‌سنجی  
7. تبلت و صفحه عریض برای گرداننده  
8. چند میز / چند رویداد همزمان  
9. آمار فصلی بازیکن و باشگاه  
10. مستند مشارکت‌کننده و نسخه معنایی (SemVer) شفاف در README و APK  

جزئیات بیشتر در Issues/Projects مخزن قابل پیگیری است.

---

<div align="center">

توسعه‌یافته با ❤️ برای جامعه مافیا و کافه‌بردگیم **DialogueClub**

</div>
