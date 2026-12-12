### 2026-12-12 (Windows desktop shell)
- تغییرات:
  - اسکلت Electron برای ویندوز: `electron/main.cjs` + `preload.cjs`
  - `electron-builder.yml` — خروجی NSIS نصب‌کننده + Portable x64
  - workflow `.github/workflows/build-windows.yml`
  - مستند `docs/WINDOWS.md` (PWA + Electron + محدودیت SMS)
  - اسکریپت‌های پیشنهادی: `desktop`, `desktop:win`
- فایل‌های اصلی: electron/*, electron-builder.yml, docs/WINDOWS.md, .github/workflows/build-windows.yml
- بیلد/ریسک: نیاز به `electron` و `electron-builder` به‌عنوان devDependency؛ روی CI ویندوز؛ SMS مستقیم ندارد
- اولویت بعدی پیشنهادی: (۱) ادغام package.json و اجرای اول CI (۲) آیکون .ico اختصاصی (۳) ماتریس SMS اندروید
