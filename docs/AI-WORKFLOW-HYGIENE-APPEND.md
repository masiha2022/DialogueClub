## ۹. بهداشت ریپو (برای AI)

قبل از تحویل wave بزرگ یا بعد از تولید فایل‌های موقت:

```bash
npm run repo:optimize
```

یا حداقل:

```bash
npm run repo:health
npm run docs:index
```

- خروجی `high` را در handoff بنویسید اگر عمداً باز می‌ماند.
- فایل‌های `ai-packages/` و keystore را commit نکنید.
- پس از هر wave: یک بند در بخش ۵ی `GodClub-AI-HANDOFF.md` + در صورت نیاز `CHANGELOG` / `SCORECARD`.
