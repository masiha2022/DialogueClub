## بهداشت ریپو (الزامی قبل از PR بزرگ)

```bash
npm run repo:health
npm run repo:cleanup          # dry-run
npm run version:sync
npm run docs:index
npm run check
```

- اگر `repo:health` مورد **high** گزارش کرد، قبل از merge برطرف کنید.
- جزئیات: [`docs/REPO-HYGIENE.md`](./REPO-HYGIENE.md) و فهرست اسناد [`docs/DOCS-INDEX.md`](./DOCS-INDEX.md)
- lockfile: فقط `package-lock.json` — `bun.lock*` را commit نکنید.
