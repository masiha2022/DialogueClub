# بسته نسخه ویندوز GodClub

این پوشه را در ریشه ریپو کپی/ادغام کنید:

```
electron/main.cjs
electron/preload.cjs
electron-builder.yml
docs/WINDOWS.md
.github/workflows/build-windows.yml
```

سپس طبق `PACKAGE-JSON-PATCH.md` اسکریپت‌ها و devDependencyها را به `package.json` اضافه کنید.

## ساخت روی ویندوز

```bat
npm install --legacy-peer-deps
npm install -D electron electron-builder --legacy-peer-deps
npm run desktop:win
```

خروجی: پوشه `release-windows\`

## ساخت با GitHub Actions

پس از merge، workflow **Build GodClub Windows** را از تب Actions به‌صورت manual اجرا کنید (یا push به main). Artifact به نام `GodClub-Windows` دانلود شود.

## بدون Electron (فقط PWA)

```bat
npm run build
npm run preview
```

در Edge: منو → Apps → Install this site as an app
