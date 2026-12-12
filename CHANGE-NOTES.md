# Repo hygiene infrastructure — 2026-12-12

## هدف

ساز و کار **هوشمند** برای ممیزی، پاکسازی امن، همگام‌سازی نسخه و به‌روز نگه‌داشتن فهرست مستندات.

## فایل‌های جدید

```
scripts/repo-health.mjs
scripts/cleanup-repo.sh          (جایگزین نسخه قبلی)
scripts/version-sync.mjs
scripts/sync-docs-index.mjs
scripts/merge-package-scripts.mjs
docs/REPO-HYGIENE.md
docs/DOCS-INDEX.md
docs/CONTRIBUTING-HYGIENE-SECTION.md   → در CONTRIBUTING.md ادغام کنید
docs/HANDOFF-APPEND-2026-12-12-hygiene.md → به بخش ۵ی GodClub-AI-HANDOFF.md بچسبانید
docs/AI-WORKFLOW-HYGIENE-APPEND.md → به docs/AI-WORKFLOW.md بچسبانید
.github/workflows/repo-health.yml
.gitignore                         (جایگزین/ادغام با فعلی)
```

## نصب در ریپو

1. کپی فایل‌ها با حفظ مسیر
2. از ریشه:

```bash
node scripts/merge-package-scripts.mjs
# یا دستی اسکریپت‌های package.scripts.patch.json را به package.json اضافه کنید
chmod +x scripts/cleanup-repo.sh
npm run repo:health
npm run docs:index
```

3. بخش hygiene را به `CONTRIBUTING.md` و بند handoff را به `GodClub-AI-HANDOFF.md` اضافه کنید.

## دستور یک‌خطی

```bash
npm run repo:optimize
```

health → cleanup dry-run → version sync → docs index
