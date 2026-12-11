# Wave: SMS mode UI + Keystore Secrets + VERSION sync — 2026-12-11

## ۱) UI فلگ `smsDeliveryMode` (تنظیمات → سیستم)

فایل: `src/components/modals/CustomizationModal.tsx`

- بخش «نحوه ارسال پیامک نقش» با سه دکمه: **خودکار / مستقیم / Composer**
- توضیح یک‌خطی زیر عنوان
- ذخیره با `setSmsDeliveryMode` (همان مسیر موجود در `mobileSms.ts`)
- بازخورد کوتاه در نوار وضعیت تنظیمات

## ۲) Keystore فقط از GitHub Secrets

فایل: `.github/workflows/build-android.yml`

- رمز و alias دیگر hardcode نیستند (`godclub2026` حذف شد)
- Secrets لازم:
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
- اگر secret نباشد بیلد fail می‌شود (دیگر keystore یک‌بارمصرف ساخته نمی‌شود)
- keystore بعد از بیلد از workspace پاک می‌شود

## ۳) نسخه یکپارچه `VERSION` ↔ Android ↔ package.json

فایل‌ها:
- `scripts/patch-android.mjs` — همگام‌سازی `package.json.version` با `VERSION`
- workflow — قدم «Sync version from VERSION file» قبل از بیلد

منبع حقیقت: فایل ریشه `VERSION`  
`versionCode = major*10000 + minor*100 + patch`

## مستندات

`docs/ANDROID-SIGNING.md` — راهنمای secrets و version

## نصب در ریپو

مسیرها را حفظ کنید و فایل‌ها را جایگزین کنید. سپس Secrets را در GitHub تنظیم کنید و یک `workflow_dispatch` بزنید.
