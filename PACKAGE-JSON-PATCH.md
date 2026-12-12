# وصله package.json برای نسخه ویندوز

فیلدها و اسکریپت‌های زیر را به `package.json` ریشه اضافه/ادغام کنید:

```json
{
  "main": "electron/main.cjs",
  "scripts": {
    "desktop": "npm run build && electron .",
    "desktop:dev": "electron .",
    "desktop:win": "npm run build && electron-builder --win --config electron-builder.yml"
  },
  "devDependencies": {
    "electron": "^33.2.0",
    "electron-builder": "^25.1.8"
  }
}
```

نکته‌ها:
- `"type": "module"` در package.json باقی بماند؛ entry الکترون با پسوند `.cjs` است.
- `electron` و `electron-builder` فقط devDependency هستند و در بیلد اندروید تداخل ایجاد نمی‌کنند.
- نسخه را از `VERSION` هم‌تراز نگه دارید.
