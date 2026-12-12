# چرخه تصاویر کارت + سوئیچ فعال‌سازی

## رفتار

| رویداد | عمل روی داده سناریو |
|--------|---------------------|
| ساخت | `onScenarioCreated` — بدون اجبار مسیر 404 |
| کپی | `onScenarioDuplicated` — remap مسیرهای `/assets/scenarios/<oldId>/` به `<newId>` + کپی `cardFaceImage` نقش‌ها |
| حذف | `onScenarioDeleted` — پاک کردن ارجاعات تصویر از آبجکت |

فایل داخل `public/` از داخل اپ **حذف/ساخته نمی‌شود** (محدودیت وب). برای ریپو باید اسکریپت/دستی همگام شود.

## تنظیمات

- `preferences.scenarioCardImagesEnabled`
- کامپوننت `CardImagesPrefToggle` برای **تنظیمات سیستم/صدا** و **حالت فشرده سربرگ بازی**

## فایل‌ها

```
src/utils/scenarioCardAssets.ts
src/components/modals/CardImagesPrefToggle.tsx
docs/WIRE-APP.md
```
