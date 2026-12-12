### 2026-12-12 (repo hygiene infrastructure)

- تغییرات:
  - `scripts/repo-health.mjs` — ممیزی هوشمند (lockfile دوگانه، keystore، فایل‌های غول، دارایی تکراری، VERSION drift، docs غایب)
  - `scripts/cleanup-repo.sh` — پاکسازی امن با dry-run / `--apply`
  - `scripts/version-sync.mjs` — VERSION → package.json
  - `scripts/sync-docs-index.mjs` — بازتولید `docs/DOCS-INDEX.md`
  - `docs/REPO-HYGIENE.md` + `docs/DOCS-INDEX.md`
  - گسترش `.gitignore` (keystore، android محلی، ai-packages، bun.lock)
  - اسکریپت‌های npm: `repo:health`, `repo:cleanup`, `version:sync`, `docs:index`, `repo:optimize`
- بیلد/ریسک: پاکسازی auto فقط clutter مشخص؛ keystore را حذف نمی‌کند
- اولویت بعدی: اجرای `repo:health` روی main و رفع موارد high (مثلاً App.tsx تکراری / bun.lock / دارایی‌های تکراری)
