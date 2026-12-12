# نگهداری خودکار ریپوزیتوری GodClub

## هدف
1. **پاکسازی خودکار** فایل‌های اضافی و زباله
2. **افزایش نسخه خروجی** اپ (VERSION → package.json → Android versionName/versionCode)
3. **همگام‌سازی مستندات** (sync-docs-index در صورت وجود)

## منبع حقیقت نسخه
فایل ریشه **`VERSION`** (مثلاً `1.3.1`)

- `versionCode` اندروید = `major*10000 + minor*100 + patch`
- `scripts/patch-android.mjs` هنگام بیلد اندروید از VERSION می‌خواند
- `npm run prebuild` / `version:sync` مقدار `package.json` را هم‌تراز می‌کند

## دستورات محلی

```bash
# گزارش بدون تغییر
npm run repo:maintain
npm run repo:health

# پاکسازی امن
npm run repo:cleanup          # dry-run
npm run repo:cleanup:apply    # حذف واقعی

# نگهداری کامل
npm run repo:maintain:apply

# افزایش نسخه
npm run version:bump          # patch 1.3.0 → 1.3.1
npm run version:bump:minor    # 1.3.1 → 1.4.0
```

## CI

### ۱) `repo-maintain.yml` (زمان‌بندی روزانه + دستی)
- پاکسازی `--apply`
- آرشیو اسناد موج قدیمی به `docs/archive/`
- اختیاری: bump از workflow_dispatch
- commit با `[skip ci]`

### ۲) `build-android.yml` (خروجی انتشار)
- قبل از build: `version-bump --patch` روی `main`
- `patch-android.mjs` نسخه را روی Gradle می‌نویسد
- بعد از موفقیت: commit نسخه با `[skip ci]` تا حلقه بیلد ساخته نشود

## چه چیزهایی پاک می‌شوند؟
- `bun.lock*`، `.DS_Store`، `Thumbs.db`
- `firebase-applet-config.json`، `metadata.json` زائد
- `scripts/apply-*.mjs` یک‌بارمصرف
- `*.bak` / `*~`
- با `--archive`: `README-WAVE*`، `CHANGE-NOTES.md`، … → `docs/archive/`

## چه چیزهایی هرگز خودکار حذف نمی‌شوند؟
- keystore / `.jks`
- `src/` منطق برنامه
- `public/assets/scenarios/**` تصاویر کارت

## راهنمای داخل اپ
پس از ارتقای نسخه، در تنظیمات/درباره (در صورت وجود) یا CHANGELOG نسخه جدید را نشان دهید.
رشته نسخه را از `import.meta.env` یا ثابت همگام با VERSION بخوانید.
