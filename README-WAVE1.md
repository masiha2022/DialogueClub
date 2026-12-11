# GodClub Wave-1 Patch (2026-12-11)

## هدف

تکمیل اصلی‌ترین بخش ناقص موج ۱:

- UI تنظیم `smsDeliveryMode` (`auto` | `direct-android` | `composer`)
- جداسازی در کامپوننت اختصاصی برای جلوگیری از بزرگ‌تر شدن بیشتر `CustomizationModal`
- راهنمای ادغام یک‌خطی + لاگ handoff

## وضعیت بررسی کد فعلی

| مورد | وضعیت |
|------|--------|
| FrequentPlayersBar در HomeScreen | از قبل وصل |
| DuplicateMembersHint در CafeMembersScreen | از قبل وصل |
| SMS rationale در permissionUx | از قبل موجود |
| CSS keyboard-safe | از قبل موجود |
| UI smsDeliveryMode در تنظیمات | **ناقص → این بسته** |

## نصب

1. محتویات این زیپ را روی ریشه ریپو کپی کنید (مسیر `src/...` حفظ شود).
2. طبق `INTEGRATION.md` یک import و یک JSX در `CustomizationModal.tsx` اضافه کنید.
3. `npm run check` (یا `npm run lint && npm test`).

## فایل‌ها

- `src/components/settings/SmsDeliveryModePanel.tsx`
- `INTEGRATION.md`
- `docs/HANDOFF-LOG-2026-12-11.md`
