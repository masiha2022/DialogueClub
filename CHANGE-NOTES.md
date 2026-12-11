# 2026-12-11 priority batch

## Constraints honored
- Direct in-app SMS: not modified (permission flow only labels/settings)
- Offline identity: removed "you are offline" framing; internet only when needed for share/restore
- Auto snapshot: **once per calendar day**
- Player account: café order lines in charge note + ledger breakdown

## Changes
1. Permissions: granted → button **مجاز** (disabled); blocked → **تنظیمات**; else **تایید/مجاز کردن**
2. Daily auto-backup only
3. Register banner: ورودی + سفارش کافه + بانک breakdown
4. `cafeOrderDetail` on charges/transactions (e.g. چای ×۲)
5. CI: `npm test` step + existing anti-429 hardening
