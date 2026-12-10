# Mobile-10 — اجرای ۱۰ پیشنهاد سوپراپ

| # | موضوع | فایل‌ها / رفتار |
|---|--------|------------------|
| 1 | رم و استارت | `App.tsx` — React.lazy + Suspense برای صفحات سنگین |
| 2 | باتری | `useWakeLock` فقط وقتی تایمر یا موزیک شب فعال است |
| 3 | لمس بومی | کلاس‌های `gc-tap` / `gc-cta` / `gc-tap-scale` در CSS |
| 4 | کیبورد | `mobileViewport` + `--app-keyboard-inset` |
| 5 | آفلاین | `offlineFirst.ts` — Sheets فقط بکاپ/اشتراک؛ منبع حقیقت محلی |
| 6 | SMS | `mobileSms.ts` (حالت direct/composer + صف غیرمسدود) |
| 7 | حافظه | `idbKV.ts` + `persistLargeJson` در storage |
| 8 | UI سبک | `styles/motion.css` + انیمیشن کوتاه ورود |
| 9 | شست‌محور | حداقل اندازه لمس ۴۴–۴۸px در CSS |
| 10 | متریک | `appMetrics.ts` — cold start و screen/SMS شمار |

Google Sheets برای استفاده روزانه لازم نیست و فقط پشتیبان/همکار است.
