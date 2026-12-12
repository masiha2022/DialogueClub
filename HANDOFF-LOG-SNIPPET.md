### 2026-12-12 (SMS dedupe + role card images)
- تغییرات:
  - حذف UI تکراری حالت SMS از سربرگ سیستم؛ فقط سربرگ بازی و صدا
  - اتصال تصاویر پشت/روی کارت نقش در RoleReveal و RoleFreePick با fallback
  - پاس roleCardBackImage از App
  - یادآوری: cafeOrderDetail از قبل در ثبت صندوق ذخیره می‌شود
- فایل‌های اصلی: CustomizationModal.tsx, RoleRevealScreen.tsx, RoleFreePickScreen.tsx, App.tsx
- بیلد/ریسک: تست بصری سناریوی interrogator-bazpors با فایل‌های public/assets؛ lint
- اولویت بعدی پیشنهادی: (۱) SMS matrix واقعی (۲) ادغام VirtualList اعضا (۳) پاکسازی فیش پس از تسویه پروفایل با callback
