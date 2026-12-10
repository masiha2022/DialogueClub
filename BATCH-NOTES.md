# Batch upgrade (items 2,4,5,6,7,8,9,11,12,13,21,22,23,27)

| # | Item | Deliverable |
|---|------|-------------|
| 2 | Versioning | `VERSION`, `package.json` 1.2.0, patch reads VERSION |
| 4 | Play SMS flag | `get/setSmsDeliveryMode`, `dispatchSmsWithFallback` respects composer/direct |
| 5 | Permission UX | `permissionUx.ts` + existing PermissionDeniedModal |
| 6 | CI lint | workflow runs `npm run lint` + `npm test` |
| 7 | Crash reporting | ring buffer + optional `__GODCLUB_CRASH_ENDPOINT__` |
| 8 | SMS device matrix | `docs/SMS-TEST.md` |
| 9 | Split App | `hooks/useAppNavigation.ts` (incremental) |
| 11 | CHANGELOG/Release | `CHANGELOG.md` + `release.yml` |
| 12 | Format tools | `.editorconfig` `.prettierrc.json` `eslint.config.js` |
| 13 | State layer | expanded `AppStateContext` + SMS mode |
| 21 | MainActivity source | `native/android/MainActivity.java` preferred by patch |
| 22 | Cleanup | `scripts/cleanup-repo.sh` |
| 23 | Motion | `src/styles/motion.css` |
| 27 | Cap 7 | `docs/CAPACITOR7-EVAL.md` (no forced upgrade) |

## Apply
1. Merge files into repo (do not skip VERSION + native/android/MainActivity.java)
2. Run `bash scripts/cleanup-repo.sh`
3. `npm install --legacy-peer-deps && npm run check`
4. Wire `AppStateProvider` in main/App when ready; use `useAppNavigation` gradually
5. In settings UI, call `setSmsDeliveryMode('composer')` for Play builds
6. Push and run Actions

## Secrets recommended
- ANDROID_KEYSTORE_BASE64
- ANDROID_KEYSTORE_PASSWORD
- ANDROID_KEY_ALIAS
- ANDROID_KEY_PASSWORD
