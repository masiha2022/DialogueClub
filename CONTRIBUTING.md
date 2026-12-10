# مشارکت در GodClub (DialogueClub)

از علاقه شما به بهبود GodClub متشکریم. این سند مسیر امن و هماهنگ برای تغییر کد، بکاپ و انتشار است.

## اصل غیرقابل‌مذاکره: پشتیبان همکاران

- **هر** خروجی پشتیبان (JSON کامل، اعضا، منو، سناریو، لینک، Sheets/Drive) باید **قابل اشتراک** باشد.
- اپ باید بتواند **پشتیبان دیگران** را از فایل، لینک `http(s)`، کلیپ‌بورد یا CSV بخواند.
- بازیابی همیشه دو حالت دارد: **ادغام** (پیش‌فرض امن) و **جایگزینی** (صریح و خطرناک‌تر).
- جزئیات قرارداد: [`docs/BACKUP-SHARING.md`](./docs/BACKUP-SHARING.md)

## قبل از Pull Request

1. `npm install --legacy-peer-deps`
2. `npm run lint` (یا `tsc --noEmit`)
3. در صورت تغییر منطق صندوق: `npx vitest run src/utils/cafeBankLogic.test.ts`
4. `npm run build` بدون خطای JSX/TS
5. اگر Android/CI را لمس کردید: توضیح دهید چرا `patch-android.mjs` یا workflow عوض شده

## محدوده تغییرات ترجیحی

| اولویت | موضوع |
|--------|--------|
| بالا | باگ SMS، مجوز، بکاپ/بازیابی، منطق ثبت/بانک ۱۲ساعته |
| متوسط | UX موبایل، تم، راهنمای داخل اپ |
| با احتیاط | شکستن فایل‌های خیلی بزرگ (`CafeMembersScreen`, `HomeScreen`) — ترجیحاً PR کوچک و مرحله‌ای |

## قرارداد پیام Commit (پیشنهادی)

- `fix:` رفع باگ
- `feat:` قابلیت جدید
- `docs:` README / راهنما / SCORECARD
- `ci:` GitHub Actions / Gradle
- `refactor:` استخراج کامپوننت بدون تغییر رفتار

## امنیت

- **هرگز** `*.keystore`، `.env` واقعی، یا کلید امضا را commit نکنید.
- برای CI از GitHub Secret `ANDROID_KEYSTORE_BASE64` استفاده شود.

## ارتباط با Issues

- برای باگ بکاپ/لینک از قالب **Backup / Share Interop** استفاده کنید.
- شماره Issue را در PR ذکر کنید (`Fixes #123`).
