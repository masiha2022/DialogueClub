# ارتقای عملکرد / ظاهر / هوشمندسازی — 2026-12-10

## انجام‌شده در این بسته

### عملکرد
- `src/utils/debouncedSave.ts` — ذخیره تنبل ۳۰۰–۵۰۰ms + idle + flush هنگام hide/unload
- `storage.ts` — debounce برای prefs / members / menu؛ هرس تراکنش ~۷۲ ساعت؛ سقف ۸۰ ردیف
- `runStorageMigrations()` + `STORAGE_SCHEMA_VERSION = 3` (fee tiers + prune)
- `src/utils/memberIndex.ts` — ایندکس پایدار `phone → memberId` و جستجوی O(1)
- `HomeScreen` — استفاده از ایندکس و `computeSessionCafeCharge`

### منطق صندوق + تست
- `src/utils/cafeBankLogic.ts` — منطق خالص بانک ۱۲ ساعته
- `src/utils/cafeBankLogic.test.ts` — جدول تصمیم (مثال ۶۵ در برابر ۵۰، معافیت بانوان)

### ظاهر
- توکن‌های طلایی کامل‌تر در `index.css` (`--gc-gold-*`, focus-ring, `.gc-card` / `.gc-btn-primary`)

### هوشمندسازی
- `FrequentPlayersBar` — پیشنهاد بازیکنان فعال ۷ روز اخیر
- `DuplicateMembersHint` — هشدار عضو تکراری بر اساس شماره

### پایداری بومی
- `nativeBreadcrumb.ts` + `GodClubAndroid.log` در MainActivity
- راهنمای یک‌بار SMS در `permissionUx.ts` (`shouldShowSmsRationale`)

### CI (از قبل)
- آینه Maven + retry + cache برای خطای 429

## نیمه‌کاره / مرحله بعد
- استخراج کامل جدول لابی و لیست اعضا از HomeScreen / CafeMembersScreen (فایل‌ها هنوز بزرگ‌اند؛ کامپوننت‌های کمکی اضافه شدند)
- اسپلش تمام‌صفحه با تصویر پوستر (الان assets از `app-icon` تولید می‌شود — تصویر پوستر را در `assets/splash.png` بگذارید و `cap:assets` بزنید)
- اتصال UI `FrequentPlayersBar` / `DuplicateMembersHint` به صفحه‌ها (import و جای‌گذاری یک‌خطی)
- فراخوانی `markSmsRationaleSeen` قبل از اولین درخواست SMS در مسیر ارسال

## نصب
فایل‌های این زیپ را روی ریشه ریپو کپی/overwrite کنید، سپس:
```bash
npm test   # یا npx vitest run src/utils/cafeBankLogic.test.ts
npm run build
```


## ادامه (بعدی)

- SMS rationale داخل `ensurePermission` قبل از درخواست سیستم
- `FrequentPlayersBar` روی جدول لابی HomeScreen
- `DuplicateMembersHint` زیر هدر CafeMembersScreen با ادغام واقعی
- `LobbySeatRow` استخراج‌شده (آماده جایگزینی تدریجی در map)
- breadcrumb روی درخواست مجوز


## مرکز داده هوشمند (Data Hub)

- `src/utils/dataHub.ts`: تشخیص نوع بسته، بکاپ v2 با meta، اسنپ‌شات محلی (۵ نسخه)، export هوشمند
- `parseFullCafeBackup` نرم‌تر: بکاپ فقط‌اعضا/تنظیمات بدون سناریو
- تب داده در تنظیمات: پنل اسنپ‌شات + تشخیص فایل
- `scheduleAutoSnapshot` در App با تأخیر ۸ ثانیه پس از تغییر داده
