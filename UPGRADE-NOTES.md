# GodClub Upgrade Pack — موارد ۱، ۲، ۳، ۵، ۶، ۷

## محتویات و محل جایگزینی

| فایل | مورد |
|------|------|
| `scripts/MainActivity.java` | ۱ — SMS پایدار، بدون فریز UI |
| `src/utils/mobileSms.ts` | ۱ + ۳ — صف ارسال + `onProgress` |
| `src/utils/mobilePermissions.ts` | ۲ — حذف grant جعلی Storage/Camera |
| `src/components/screens/ModeratorReadyScreen.tsx` | ۳ — «در حال ارسال…» بدون قفل |
| `src/utils/fullCafeBackup.ts` | ۶ — `mergeFullCafeBackupWithReport` |
| `src/components/modals/CustomizationModal.tsx` | ۶ + سربرگ‌های متصل تنظیمات |
| `src/components/screens/ModeratorToolsScreen.tsx` | ۷ — عرض تبلت `lg:max-w-7xl` |
| `src/utils/__tests__/*.test.ts` | ۵ — تست normalize و merge |
| `vitest.config.ts` + `package.json` | ۵ — `npm test` |
| `.github/workflows/build-android.yml` | ۵ — اجرای تست در CI |

## بعد از کپی
```bash
npm install --legacy-peer-deps
npm test
git add -A && git commit -m "feat: SMS stability, real permissions, progress UX, backup merge, tablet layout, CI tests"
git push
```

سپس از Actions APK را بگیرید.
