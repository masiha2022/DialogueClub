### 2026-12-11 (Wave-1: SMS delivery mode UI)

* تغییرات:
  * کامپوننت جدید `src/components/settings/SmsDeliveryModePanel.tsx` برای انتخاب `smsDeliveryMode` (auto / direct-android / composer).
  * ادغام پیشنهادی در تب «بازی و صدا» داخل `CustomizationModal` (import + یک بلوک JSX).
  * بدون تغییر اجباری در منطق native SMS؛ از `getSmsDeliveryMode` / `setSmsDeliveryMode` موجود در `mobileSms.ts` استفاده می‌کند.
  * تأیید شد: FrequentPlayersBar و DuplicateMembersHint از قبل در صفحات وصل بودند؛ rationale SMS در permissionUx موجود است.
* فایل‌های اصلی: `src/components/settings/SmsDeliveryModePanel.tsx`، `CustomizationModal.tsx` (ادغام دستی طبق INTEGRATION.md)
* بیلد/ریسک: کم — فقط UI + localStorage؛ مسیر ارسال واقعی را روی دستگاه اندروید با هر سه حالت تست کنید.
* اولویت بعدی پیشنهادی: (۱) تست واقعی SMS روی OEM ایرانی (۲) تثبیت lazy/Suspense در App.tsx (۳) شکستن CafeMembersScreen / HomeScreen (۴) UI ضرایب سطح‌بندی ورودی
