# GodClub Wave-1 — راهنمای ادغام

بسته: UI حالت ارسال پیامک (`smsDeliveryMode`) + اتصال پنل به تنظیمات

## فایل‌های این بسته

```
godclub-wave1/
├── INTEGRATION.md                          ← این فایل
├── README-WAVE1.md
├── src/
│   └── components/
│       └── settings/
│           └── SmsDeliveryModePanel.tsx    ← کامپوننت جدید
└── docs/
    └── HANDOFF-LOG-2026-12-11.md           ← بند لاگ برای GodClub-AI-HANDOFF.md
```

## ۱) کپی فایل جدید

فایل زیر را در ریپو کپی کنید (مسیر دقیق):

```
src/components/settings/SmsDeliveryModePanel.tsx
```

اگر پوشه `settings` وجود ندارد، بسازید.

## ۲) ادغام در CustomizationModal.tsx

### ۲-۱) Import

نزدیک importهای دیگر components اضافه کنید:

```tsx
import { SmsDeliveryModePanel } from '../settings/SmsDeliveryModePanel';
```

### ۲-۲) قرار دادن پنل در تب «بازی و صدا»

در JSX، جایی که:

```tsx
{activeTab === 'game' && (
  <>
```

بلافاصله بعد از `<>` این را بگذارید:

```tsx
<SmsDeliveryModePanel
  hapticEnabled={preferences.hapticFeedbackEnabled}
  onModeChanged={(_mode, label) => {
    setAudioStatusMsg(`حالت پیامک: ${label}`);
  }}
  className="mb-1 pb-3"
/>
```

### ۲-۳) کیبورد-safe (اختیاری ولی توصیه‌شده)

روی container اسکرول محتوای مودال (عنصری که `overflow-y-auto` دارد) کلاس‌ها را اضافه کنید:

```
keyboard-scroll-pad pb-keyboard-safe
```

روی فوتر ثابت/چسبان پایین مودال اگر `fixed bottom-0` یا `sticky bottom-0` است، یکی از این‌ها کافی است (در `index.css` از قبل تعریف شده):

```
bottom-keyboard-safe
```

## ۳) موارد از قبل انجام‌شده (نیازی به تغییر نیست)

- `FrequentPlayersBar` در `HomeScreen` وصل است
- `DuplicateMembersHint` در `CafeMembersScreen` وصل است
- `ensurePermission` + rationale یک‌باره SMS در `permissionUx.ts` موجود است
- توابع `getSmsDeliveryMode` / `setSmsDeliveryMode` در `mobileSms.ts` موجود است

## ۴) تست دستی سریع

1. `npm run lint` و `npm test`
2. اپ را باز کنید → تنظیمات → تب «بازی و صدا»
3. سه حالت (خودکار / مستقیم / Composer) را عوض کنید و پیام وضعیت را ببینید
4. یک بار ارسال نقش را با هر حالت امتحان کنید (روی دستگاه واقعی اندروید برای مسیر مستقیم)

## ۵) به‌روزرسانی handoff

محتوای `docs/HANDOFF-LOG-2026-12-11.md` را به انتهای بخش «۵) لاگ تغییرات handoff» در `GodClub-AI-HANDOFF.md` اضافه کنید.
