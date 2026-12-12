# پاکسازی و بهینه‌سازی ریپو — GodClub

هدف: ریپو **قابل نگهداری، سبک، و هم‌تراز با مستندات** بماند تا AI و انسان بدون بدهی انباشته کار کنند.

## چرخه پیشنهادی (هفتگی یا قبل از هر wave بزرگ)

```bash
npm run repo:health          # ممیزی هوشمند
npm run repo:cleanup         # dry-run پاکسازی امن
npm run repo:cleanup -- --apply   # اعمال پاکسازی امن
npm run version:sync         # VERSION → package.json
npm run docs:index           # بازتولید docs/DOCS-INDEX.md
npm run check                # lint + test
```

در CI می‌توانید `npm run repo:health -- --fail-on high` را قبل از بیلد اندروید بگذارید.

## چه چیزی «پاکسازی امن» است؟

| مورد | عمل |
|------|-----|
| `bun.lock` / `bun.lockb` وقتی `package-lock.json` هست | حذف |
| `firebase-applet-config.json`, `metadata.json` | حذف (باقی AI Studio) |
| `.DS_Store` | حذف |
| `*.keystore` / `*.jks` داخل ریپو | **هرگز auto-delete** — فقط هشدار؛ دستی خارج کنید |
| دارایی PNG تکراری در `public/` و `assets/` | دستی یکی را نگه دارید |

## بهینه‌سازی کد (نه فقط فایل)

گزارش `repo:health` فایل‌های `src/**` بزرگ‌تر از ~۸۰KB / ۱۵۰KB را علامت می‌زند:

1. `CafeMembersScreen` / `CustomizationModal` / `HomeScreen` / `App.tsx` را **مرحله‌ای** بشکنید
2. منطق خالص → `src/utils/`
3. لیست‌های بلند → VirtualWindow (موج B)

## مستندات همزمان

| سند | باید بعد از تغییر… |
|-----|---------------------|
| `GodClub-AI-HANDOFF.md` | هر wave / تصمیم معماری — بخش ۵ لاگ |
| `CHANGELOG.md` | قابلیت یا breaking visible |
| `SCORECARD.md` | وقتی امتیاز محور عوض شد |
| `docs/DOCS-INDEX.md` | با `npm run docs:index` |
| `docs/SMS-TEST.md` | بعد از تست دستگاه |
| `VERSION` | قبل از بیلد انتشار |

اگر سندی موج‌محور (`README-WAVE*`, `HANDOFF-LOG-*`) فقط تاریخچه است، خلاصه را به handoff اصلی ببرید و فایل را به `docs/archive/` منتقل کنید.

## سیاست lockfile

- **منبع حقیقت نصب:** `package-lock.json` + `npm install --legacy-peer-deps`
- `bun.lock*` نباید همزمان در ریپو بماند

## سیاست دارایی‌ها

- آیکون/اسپلش نهایی ترجیحاً زیر `public/` (یا مسیر واحد که `generate-icons` می‌خواند)
- از کپی چندباره همان PNG در `assets/` و `public/assets/` پرهیز کنید

## امضا و Secrets

جزئیات: [`ANDROID-SIGNING.md`](./ANDROID-SIGNING.md)  
هرگز keystore را commit نکنید.

## خروجی مورد انتظار برای AI

پس از پاکسازی یا refactor:

1. `npm run repo:health` بدون `high`
2. به‌روزرسانی handoff بخش ۵
3. `npm run docs:index`
4. در صورت تغییر اسکریپت‌ها: همین سند و `CONTRIBUTING.md`
