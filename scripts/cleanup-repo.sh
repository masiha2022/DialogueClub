#!/usr/bin/env bash
# Safe clutter cleanup for GodClub. Default is dry-run unless --apply.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

APPLY=0
if [[ "${1:-}" == "--apply" ]]; then
  APPLY=1
fi

remove_list=(
  bun.lock
  bun.lockb
  firebase-applet-config.json
  metadata.json
  .DS_Store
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
else
  find . -name '.DS_Store' -not -path './node_modules/*' -not -path './.git/*' 2>/dev/null | while read -r p; do
    echo "would remove  $p"
  done || true
fi

# Warn on keystores (never auto-delete without --apply-secrets — too dangerous)
while IFS= read -r -d '' k; do
  echo "WARN keystore present (not auto-deleted): $k"
done < <(find . -type f \( -name '*.keystore' -o -name '*.jks' \) -not -path './node_modules/*' -not -path './.git/*' -print0 2>/dev/null)

echo "done. Re-scan with: npm run repo:health"
