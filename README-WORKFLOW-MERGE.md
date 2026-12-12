# ادغام ورک‌فلوهای ساخت اندروید و ویندوز

## فایل جدید
`.github/workflows/build.yml`

این فایل دو جاب موازی دارد:
- `build-android` → APK + AAB (Ubuntu)
- `build-windows` → NSIS + Portable (Windows)

هر دو با `push` روی `main`/`master` و همچنین `workflow_dispatch` اجرا می‌شوند.

## نحوه استفاده
1. فایل‌های قدیمی را می‌توانید نگه دارید یا حذف کنید:
   - `.github/workflows/build-android.yml`
   - `.github/workflows/build-windows.yml`
2. فایل جدید `build.yml` را در همان مسیر قرار دهید.
3. بعد از پوش، هر دو بیلد همزمان شروع می‌شوند و آرتیفکت‌ها جداگانه آپلود می‌شوند.

## نکات
- concurrency برای جلوگیری از اجرای همزمان روی یک برنچ اضافه شده.
- ایمیل گیت‌بات اصلاح شده به `users.noreply.github.com`.
- بقیه منطق اندروید و ویندوز دقیقاً از ورک‌فلوهای قبلی کپی و ادغام شده است.
