## scripts در package.json

```json
{
  "version:sync": "node scripts/version-sync.mjs",
  "version:bump": "node scripts/version-bump.mjs --patch",
  "version:bump:minor": "node scripts/version-bump.mjs --minor",
  "repo:cleanup": "bash scripts/cleanup-repo.sh",
  "repo:cleanup:apply": "bash scripts/cleanup-repo.sh --apply",
  "repo:maintain": "node scripts/auto-maintain.mjs",
  "repo:maintain:apply": "node scripts/auto-maintain.mjs --apply",
  "repo:health": "node scripts/repo-health.mjs",
  "repo:hygiene": "node scripts/repo-hygiene.mjs",
  "prebuild": "node scripts/version-sync.mjs"
}
```

`prebuild` تضمین می‌کند قبل از هر `vite build` نسخه `package.json` با `VERSION` یکی باشد.
