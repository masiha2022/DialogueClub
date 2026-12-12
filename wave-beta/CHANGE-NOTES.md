# موج β — سرعت + بکاپ سه‌ضربه + معماری (آیتم‌های ۳، ۵، ۷)

## پوشش
3. اعضا: VirtualList از قبل؛ نوار ابزار ستاره؛ ادامه شکستن فایل‌های بزرگ در PRهای بعدی
5. `BackupQuickStrip` — سه دکمه اشتراک / لینک / QR برای بالای تب سیستم
7. `useCafeMembersPersistence` + راهنمای اتصال در App؛ هشدار حذف `src/utils/App.tsx` تکراری

## اتصال BackupQuickStrip

در `CustomizationModal` تب data، بالای «مرکز داده»:

```tsx
import { BackupQuickStrip } from './settings/BackupQuickStrip';

<BackupQuickStrip
  onShareFullBackup={() => { /* همان handler بکاپ کامل */ }}
  onReceiveFromLink={() => { /* فوکوس فیلد لینک / اسکرول به بخش لینک */ }}
  onShowQr={() => { /* همان تولید QR */ }}
/>
```

handlers موجود را پاس دهید — منطق جدید لازم نیست.
