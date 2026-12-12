# تغییرات 2026-12-12

## ۱) حذف تکرار «حالت ارسال پیامک نقش»
- پنل تکراری از سربرگ **سیستم** حذف شد.
- منبع واحد: سربرگ **بازی و صدا** → `SmsDeliveryModePanel`.

## ۲) تصاویر کارت نقش در توزیع
- `RoleRevealScreen` و `RoleFreePickScreen` اکنون از `resolveCardFaceSrc` / `resolveCardBackSrc` استفاده می‌کنند.
- پشت کارت: `roleCardBackImage` سناریو یا مسیر استاندارد `/assets/scenarios/<id>/card-back.png`.
- روی کارت: `cardFaceImage` نقش یا مسیر `/assets/scenarios/<id>/roles/<slug>.png`.
- در صورت 404 به آیکون/الگوی قبلی fallback می‌شود.
- `App.tsx` prop `roleCardBackImage` را از سناریوی فعال پاس می‌دهد.

## ۳) صورت‌حساب چای/آب و تسویه
- از قبل هنگام «ثبت» صندوق، `cafeOrderDetail` (مثلاً «چای ×۲، آب ×۱») در تراکنش عضو ذخیره و در پروفایل نمایش داده می‌شود.
- با `clearTableOrders` پس از ثبت، snapshot گزارش باریستا پاک می‌شود.
- برای پاک‌سازی صریح‌تر گزارش میز پس از تسویه پروفایل، در wave بعدی callback اختصاصی پیشنهاد می‌شود.

## مسیر جایگزین در ریپو
- `src/components/modals/CustomizationModal.tsx`
- `src/components/screens/RoleRevealScreen.tsx`
- `src/components/screens/RoleFreePickScreen.tsx`
- `src/App.tsx`
