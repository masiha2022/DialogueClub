# راهنمای ادغام

## پیش‌نیاز

- ریپوی [DialogueClub](https://github.com/masiha2022/DialogueClub)
- Node.js مطابق پروژه

## مراحل

1. **بکاپ**
   ```bash
   cp src/data/defaultScenarios.ts src/data/defaultScenarios.ts.bak
   ```

2. **جایگزینی**
   فایل `src/data/defaultScenarios.ts` این بسته را روی مسیر هم‌نام در ریپو کپی کنید.

3. **بررسی تایپ**
   `src/types/game.ts` معمولاً نیازی به تغییر ندارد. اگر آیکون جدیدی اضافه کرده باشید که در `BuiltInRoleIconName` نیست، یا آیکون را عوض کنید یا به یونین تایپ اضافه کنید.

4. **تست UI**
   - صفحه سناریوها باید ۳۴ کارت نشان دهد.
   - برای هر سناریو سه سطح basic / advanced / expert را باز کنید.
   - توزیع نقش و قوانین را یک‌بار در حالت moderator چک کنید.

## سفارشی‌سازی بعدی

- برای سناریوهای ۱۳–۳۴ می‌توانید `rules.nightOrder` و `keyMechanics` را با قانون دقیق کلاب خودتان جایگزین کنید.
- تصاویر کارت: فیلدهای `roleCardFaceImage` / `cardFaceImage` را در ادیتور اپ پر کنید.
