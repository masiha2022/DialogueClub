# نصب سامانه نگهداری خودکار

```bash
# کپی فایل‌ها روی ریشه ریپو
cp -r scripts/* ./scripts/
cp -r .github/workflows/* ./.github/workflows/
cp docs/REPO-AUTO-MAINTAIN.md ./docs/
cp docs/README-MAINTAIN-SECTION.md ./docs/

# اسکریپت‌های npm
node scripts/merge-maintain-scripts.mjs

# تزریق bump به بیلد اندروید
bash scripts/inject-android-version-bump.sh

# تست محلی
npm run repo:maintain
npm run version:sync
chmod +x scripts/cleanup-repo.sh
```

بخش `docs/README-MAINTAIN-SECTION.md` را به README اصلی اضافه کنید.
ورودی CHANGELOG را از `CHANGELOG-ENTRY.md` منتقل کنید.
