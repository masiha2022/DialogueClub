# GodClub — پچ ساخت همزمان Android + Windows EXE

این پکیج شامل تمام فایل‌های لازم برای اضافه کردن بیلد خودکار **ویندوز (.exe)** در کنار بیلد اندروید موجود است.

## ساختار فایل‌ها (مطابق ریشه ریپو)

```
.
├── electron/
│   ├── main.cjs          ← فرآیند اصلی Electron
│   └── preload.cjs       ← bridge ساده
├── .github/
│   └── workflows/
│       └── build-android-and-windows.yml   ← ورک‌فلو جدید (Android + Windows)
├── package.json.patch    ← راهنمای تغییرات package.json
└── README-WINDOWS-PATCH.md
```

## مراحل نصب در ریپو

### ۱. کپی فایل‌ها
محتویات این زیپ را در **ریشه** مخزن `DialogueClub` کپی کنید (پوشه‌ها را ادغام کنید).

### ۲. ویرایش `package.json`
تغییرات زیر را اعمال کنید:

```json
"main": "electron/main.cjs",
```

اسکریپت‌های زیر را به بخش `scripts` اضافه کنید:

```json
"electron:dev": "npm run build && electron .",
"electron:build": "npm run build && electron-builder --win",
"electron:build:dir": "npm run build && electron-builder --win --dir"
```

کل آبجکت `build` را (از فایل `package.json.patch`) به ریشه `package.json` اضافه کنید.

در `devDependencies` این دو پکیج را اضافه کنید:

```json
"electron": "^33.2.0",
"electron-builder": "^25.1.8"
```

سپس اجرا کنید:

```bash
npm install --legacy-peer-deps
```

### ۳. کامیت و پوش

```bash
git add electron/ .github/workflows/build-android-and-windows.yml package.json
git commit -m "feat: add Windows EXE build alongside Android (Electron + electron-builder)"
git push origin main
```

### ۴. نتیجه
بعد از push، ورک‌فلو جدید اجرا می‌شود و در تب **Actions** این آرتیفکت‌ها ساخته می‌شوند:

- `GodClub-Android-APK`
- `GodClub-Android-AAB`
- `GodClub-Windows-Installer`  ← شامل Setup.exe و Portable.exe

## نکته
ورک‌فلو قدیمی `build-android.yml` را می‌توانید نگه دارید یا حذف کنید. ورک‌فلو جدید هر دو پلتفرم را همزمان می‌سازد.

---
GodClub / DialogueClub — 2026
