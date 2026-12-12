# نسخه ویندوز GodClub

## گزینه‌ها

| روش | توضیح | SMS مستقیم |
|-----|--------|------------|
| **PWA (Edge / Chrome)** | از قبل آماده است — `npm run build` سپس سرو کردن `dist` یا هاست وب | خیر (Composer / کپی) |
| **Electron (.exe)** | نصب‌کننده NSIS + نسخه Portable | خیر |

SMS مستقیم (`SEND_SMS`) فقط روی اندروید بومی در دسترس است. روی ویندوز حالت **Composer** یا کپی متن نقش استفاده شود.

## ساخت سریع (روی ماشین ویندوز یا CI با Windows runner)

```bash
npm install --legacy-peer-deps
npm install -D electron electron-builder --legacy-peer-deps

# بیلد وب
npm run build

# اجرای دسکتاپ محلی (بدون نصب‌کننده)
npm run desktop

# خروجی .exe نصب‌کننده + Portable
npm run desktop:win
```

خروجی در پوشه `release-windows/`:

- `GodClub-x.y.z-Windows-x64.exe` — نصب‌کننده NSIS
- `GodClub-x.y.z-Windows-Portable.exe` — بدون نصب

## اسکریپت‌های npm (بعد از ادغام)

```json
{
  "main": "electron/main.cjs",
  "scripts": {
    "desktop": "npm run build && electron .",
    "desktop:dev": "electron .",
    "desktop:win": "npm run build && electron-builder --win --config electron-builder.yml"
  }
}
```

`package.json` باید فیلد `"main": "electron/main.cjs"` داشته باشد (برای electron-builder).

## محدودیت‌ها

1. **پیامک مستقیم** در دسترس نیست — فلگ `smsDeliveryMode` را روی `composer` بگذارید.
2. مجوزهای اندروید (Phone, Contacts بومی) روی دسکتاپ اعمال نمی‌شوند؛ ورود اعضا از فایل/Sheets/کلیپ‌بورد.
3. برای تجربه لمسی باشگاه همچنان اندروید اولویت دارد؛ ویندوز برای میز گرداننده / دفتر مناسب است.

## PWA روی ویندوز (بدون Electron)

1. `npm run build && npm run preview` یا سرو `dist` با هر وب‌سرور استاتیک
2. در Edge یا Chrome → منو → **Apps → Install GodClub**
3. میانبر دسکتاپ/استارت ساخته می‌شود و آفلاین کار می‌کند

## CI پیشنهادی (GitHub Actions)

Workflow نمونه: `.github/workflows/build-windows.yml`  
روی `windows-latest` اجرا می‌شود و artifactهای exe را آپلود می‌کند.
