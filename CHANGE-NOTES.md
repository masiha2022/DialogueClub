# Scenario card assets — بررسی و زیرساخت

## وضعیت فعلی ریپو (بررسی GitHub)

| مورد | وضعیت |
|------|--------|
| مسیر آپلود شما | `assets/scenarios/interrogator-bazpors/` ❌ سرو وب نمی‌شود |
| مسیر درست | `public/assets/scenarios/interrogator-bazpors/` ✅ |
| `card-back.png` | موجود (در مسیر بدون public) |
| `roles/interrogator.png` | حجم **۱ بایت** — فایل خراب/خالی است، دوباره آپلود کنید |
| سایر نقش‌ها (hunter, nato, …) | در درخت ریپو دیده نشد |
| پوشه برای سناریوهای دیگر | وجود ندارد (باید به همان الگو ساخته شود) |
| انتخاب در اپ | ویرایشگر هنوز کامل به فیلدها وصل نشده بود |

## کار این بسته

1. قرارداد مسیر + سند `docs/SCENARIO-CARD-ASSETS.md`
2. `scenarioCardAssets.ts` — path و slug نقش‌ها
3. UI انتخاب پشت کارت + روی کارت هر نقش
4. `applyBazporsCardPaths` برای اتصال خودکار سناریوی بازپرس
5. راهنمای wire در ویرایشگر و رندر بدون متن روی کارت

## اقدام فوری شما

```bash
# انتقال به public
mkdir -p public/assets/scenarios/interrogator-bazpors/roles
# کپی card-back و roles/*.png به public/...
```

فایل‌های لازم برای بازپرس را کامل کنید (لیست در سند).
