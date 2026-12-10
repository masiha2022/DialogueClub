# Changelog

All notable changes to GodClub are documented here.

## Unreleased

### Added
- SMS delivery mode flag (`direct-android` | `composer` | `auto`) for Play-safe builds
- Keyboard-safe bottom actions via `visualViewport` inset
- Backup merge with conflict report
- Unit tests (Vitest) for phone normalize and backup merge
- CI typecheck + unit tests before Android build
- `native/android/MainActivity.java` as preferred native source path

### Fixed
- Fake "granted" storage/camera permission on native
- UI freeze while sending SMS (background queue)
- Silent SMS success without radio ACK (confirmed send path)
- Settings tab visual attachment after 3-tab merge
- CustomizationModal import syntax

### Changed
- Version single source: root `VERSION` file → Android versionName/versionCode

## 1.2.0

- Baseline club moderator + cafe toolkit release line
