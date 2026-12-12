#!/usr/bin/env bash
# Safe clutter cleanup for GodClub. Default dry-run; use --apply to delete/move.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

APPLY=0
ARCHIVE=0
if [[ "${1:-}" == "--apply" ]]; then APPLY=1; fi
if [[ "${1:-}" == "--apply-archive" || "${2:-}" == "--archive" ]]; then APPLY=1; ARCHIVE=1; fi

remove_list=(
  bun.lock
  bun.lockb
  firebase-applet-config.json
  metadata.json
  .DS_Store
  server.js
)

echo "══ repo cleanup ($([[ $APPLY -eq 1 ]] && echo APPLY || echo DRY-RUN)) ══"

for f in "${remove_list[@]}"; do
  if [[ -f "$f" ]]; then
    if [[ $APPLY -eq 1 ]]; then
      rm -f "$f"
      echo "removed  $f"
    else
      echo "would remove  $f"
    fi
  fi
done

# Nested OS junk
if [[ $APPLY -eq 1 ]]; then
  find . -name '.DS_Store' -not -path './node_modules/*' -not -path './.git/*' -delete 2>/dev/null || true
  find . -name 'Thumbs.db' -not -path './node_modules/*' -not -path './.git/*' -delete 2>/dev/null || true
else
  find . \( -name '.DS_Store' -o -name 'Thumbs.db' \) -not -path './node_modules/*' -not -path './.git/*' 2>/dev/null | while read -r p; do
    echo "would remove  $p"
  done || true
fi

# Temp / patch leftovers
temp_globs=(
  'scripts/apply-*.mjs'
  'src/**/*.bak'
  'src/**/*~'
  '*.log'
)
for g in "${temp_globs[@]}"; do
  # shellcheck disable=SC2086
  for f in $g; do
    [[ -e "$f" ]] || continue
    if [[ $APPLY -eq 1 ]]; then
      rm -f "$f"
      echo "removed  $f"
    else
      echo "would remove  $f"
    fi
  done
done 2>/dev/null || true

# Optional: archive noisy root docs
if [[ $ARCHIVE -eq 1 ]]; then
  mkdir -p docs/archive
  for f in README-WAVE*.md CHANGE-NOTES.md CHANGES.md BATCH-NOTES.md TOP7-*.md UPGRADE-NOTES*.md; do
    [[ -f "$f" ]] || continue
    if [[ $APPLY -eq 1 ]]; then
      mv -f "$f" "docs/archive/$f"
      echo "archived  $f -> docs/archive/"
    else
      echo "would archive  $f"
    fi
  done
fi

# Warn on keystores (never auto-delete)
while IFS= read -r -d '' k; do
  echo "WARN keystore present (not auto-deleted): $k"
done < <(find . -type f \( -name '*.keystore' -o -name '*.jks' \) -not -path './node_modules/*' -not -path './.git/*' -print0 2>/dev/null || true)

echo "done. Re-scan: npm run repo:health"
