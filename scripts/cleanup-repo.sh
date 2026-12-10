#!/usr/bin/env bash
# Removes known leftover AI Studio / dual lockfile clutter (item 22)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
for f in bun.lock firebase-applet-config.json metadata.json; do
  if [ -f "$f" ]; then
    echo "remove $f"
    rm -f "$f"
  fi
done
echo "cleanup done"
