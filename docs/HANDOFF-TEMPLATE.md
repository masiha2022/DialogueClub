# قالب استاندارد لاگ handoff

هر بار که AI یا انسان تغییری انجام می‌دهد، یک بند جدید در بخش ۵ فایل `GodClub-AI-HANDOFF.md` اضافه شود.

## قالب

```markdown
### YYYY-MM-DD (عنوان کوتاه موج / موضوع)

- تغییرات:
  - مورد ۱
  - مورد ۲
- فایل‌های اصلی: `path/to/file1`, `path/to/file2`
- بیلد/ریسک: توضیح کوتاه ریسک و نیاز به تست
- اولویت بعدی پیشنهادی: (۱) … (۲) … (۳) …
```

## مثال واقعی

```markdown
### 2026-12-11 (Wave-1: SMS delivery mode UI)

- تغییرات:
  - کامپوننت جدید `SmsDeliveryModePanel.tsx` برای انتخاب حالت ارسال
  - ادغام در تب «بازی و صدا»
- فایل‌های اصلی: `src/components/settings/SmsDeliveryModePanel.tsx`, `CustomizationModal.tsx`
- بیلد/ریسک: کم — فقط UI + localStorage؛ تست روی دستگاه واقعی با هر سه حالت الزامی است
- اولویت بعدی پیشنهادی: (۱) تست واقعی SMS (۲) تثبیت lazy در App.tsx (۳) keyboard-safe سراسری
```

## نکات

- تاریخ را با فرمت ISO بنویس (YYYY-MM-DD).
- اگر ساختار اپ (مسیر MainActivity، نام Bridge، سیاست SMS) عوض شد، بخش‌های ۱–۳ handoff را هم اصلاح کن — نه فقط لاگ.
- اولویت بعدی را واقعی و مرتب‌شده بنویس.
