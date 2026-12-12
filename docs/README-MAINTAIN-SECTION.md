## 🔧 نگهداری خودکار ریپو و نسخه

| دستور | کار |
|--------|-----|
| `npm run repo:maintain` | گزارش پاکسازی و سلامت |
| `npm run repo:maintain:apply` | اعمال پاکسازی امن |
| `npm run version:bump` | افزایش patch در `VERSION` |
| `npm run build` | قبلش `version:sync` (prebuild) |

- **منبع نسخه:** فایل `VERSION`
- **اندروید:** `versionName` / `versionCode` از همان فایل در `patch-android.mjs`
- **CI روزانه:** `.github/workflows/repo-maintain.yml`
- جزئیات: [`docs/REPO-AUTO-MAINTAIN.md`](docs/REPO-AUTO-MAINTAIN.md)
