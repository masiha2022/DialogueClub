# GodClub Auto Patch — Windows EXE + Cleanup

این پکیج دو کار انجام می‌دهد:

1. اضافه کردن پشتیبانی ساخت خودکار **Windows EXE** در کنار اندروید
2. پاکسازی فایل‌ها و پوشه‌های موقت/تکراری ریپو

## ساختار

```
godclub-auto-patch/
├── electron/
│   ├── main.cjs
│   └── preload.cjs
├── .github/workflows/
│   └── build-android-and-windows.yml
├── scripts/
│   ├── apply-windows-patch.mjs   ← اسکریپت اصلی (همه‌چیز)
│   └── cleanup-temp-files.mjs    ← فقط پاکسازی
├── docs/
│   └── ROLE-CARDS.md
└── README-PATCH.md
```

## روش استفاده (پیشنهادی)

### روش ۱ — کاملاً خودکار

1. محتویات این پوشه را در **ریشه** ریپو کپی/استخراج کنید.
2. اجرا کنید:

```bash
node scripts/apply-windows-patch.mjs
# یا
npx tsx scripts/apply-windows-patch.mjs
```

3. سپس:

```bash
npm install --legacy-peer-deps
git add .
git commit -m "feat: add Windows EXE build + cleanup temp files"
git push
```

### روش ۲ — فقط پاکسازی فایل‌های اضافی

```bash
node scripts/cleanup-temp-files.mjs
```

## بعد از push چه اتفاقی می‌افتد؟

- ورک‌فلو `Build GodClub Android + Windows` اجرا می‌شود.
- دو جاب موازی:
  - **build-android** → APK و AAB
  - **build-windows** → Setup.exe و Portable.exe
- آرتیفکت‌ها در تب **Actions** قابل دانلود هستند.

## تصاویر کارت نقش

راهنمای کامل در `docs/ROLE-CARDS.md` است.

مسیر خلاصه:
```
public/assets/scenarios/<scenarioId>/card-back.png
public/assets/scenarios/<scenarioId>/roles/<slug>.png
```
