# Security Policy

## Supported versions

| Version | Supported |
|---------|-----------|
| 1.3.x   | Yes       |
| < 1.3   | Best effort |

## Reporting a vulnerability

Please **do not** open a public issue for security-sensitive reports.

1. Contact the repository owner via GitHub private advisory (preferred) or a private channel listed in the profile.
2. Include: affected version, reproduction steps, impact, and any suggested fix.
3. Allow reasonable time for a patch before public disclosure.

## Secrets and signing

- Never commit keystores, `.env` files, API tokens, or device SMS credentials.
- Android signing keys must live only in GitHub Actions secrets / local secure storage.
- Backup export links may contain club member data — treat them as confidential.

## Application data

GodClub is primarily on-device. Users control export/share of backups. See in-app privacy notes.
