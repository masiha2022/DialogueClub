#!/usr/bin/env bash
# Injects version bump steps into .github/workflows/build-android.yml if missing
set -euo pipefail
WF=".github/workflows/build-android.yml"
[[ -f "$WF" ]] || { echo "missing $WF"; exit 1; }
if grep -q 'version-bump.mjs' "$WF"; then
  echo "version-bump already wired in $WF"
  exit 0
fi
python3 - <<'PY'
from pathlib import Path
p = Path('.github/workflows/build-android.yml')
t = p.read_text()
needle = "      - name: Install Dependencies & Run Pending Scripts"
bump = '''      - name: Bump patch version for release output
        if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master'
        run: |
          node scripts/version-bump.mjs --patch
          node scripts/version-sync.mjs || true
          echo "APP_VERSION=$(cat VERSION)" >> $GITHUB_ENV

'''
if needle in t and 'version-bump.mjs' not in t:
    t = t.replace(needle, bump + needle, 1)
    # after last step-ish: append commit before end of job is hard; insert before Upload if present
    upload = "      - name: Upload"
    commit = '''      - name: Commit version bump
        if: (github.ref == 'refs/heads/main' || github.ref == 'refs/heads/master') && success()
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add VERSION package.json || true
          if ! git diff --cached --quiet; then
            git commit -m "chore(release): bump VERSION to $(cat VERSION) [skip ci]"
            git push
          fi

'''
    # find first Upload step
    idx = t.find('      - name: Upload')
    if idx > 0 and 'Commit version bump' not in t:
        t = t[:idx] + commit + t[idx:]
    p.write_text(t)
    print('patched', p)
else:
    print('pattern not found or already patched')
PY
