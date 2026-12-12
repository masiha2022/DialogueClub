# معماری GodClub

## لایه‌ها
- `src/components/screens` — صفحات
- `src/components/modals` — مودال‌ها
- `src/utils` — منطق خالص (SMS، مجوز، بکاپ، فارسی)
- `src/data` — سناریو/کارت پیش‌فرض
- `src/types` — قرارداد داده‌ها
- `public` — دارایی‌های استاتیک (آیکون، تصاویر کارت سناریو)
- `native` / Capacitor — پل اندروید

## وضعیت (State)
- `App.tsx` مالک سناریو، اعضا، ترجیحات، جلسه فعال
- persist از طریق `storage.ts` + اختیاری IDB

## پلتفرم
- Web/PWA (Vite)
- Android 8+ (Capacitor 6 + GitHub Actions APK)

## اصول
- آفلاین‌اول
- بدون اجبار حساب ابری
- داده باشگاه روی دستگاه کاربر
