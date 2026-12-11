# GodClub Wave-3 — 2026-12-11

## خلاصه

1. **هوشمندسازی ریپو:** AGENTS.md، AI-WORKFLOW، HANDOFF-TEMPLATE، cursor rules، اسکریپت بسته‌بندی
2. **ادغام SmsDeliveryModePanel** در CustomizationModal (تب بازی و صدا)
3. **اتصال IndexedDB اعضا** (cafeMembersStore) به storage + hydrate/flush در App
4. **keyboard-safe** روی مودال‌های Import / Share / Rules / PermissionDenied
5. **گسترش docs/SMS-TEST.md** برای ماتریس تست واقعی

## نحوه اعمال

محتوای این پوشه را روی ریشه ریپو کپی کنید (ساختار `src/`، `docs/`، `scripts/` حفظ شود).

سپس:

```bash
npm install --legacy-peer-deps
npm run lint
npm test
npm run build
```

## تست دستی الزامی

- سه حالت SMS در تنظیمات → بازی و صدا
- hydrate اعضا پس از kill اپ (با لیست بزرگ)
- باز بودن کیبورد روی مودال‌های درون‌ریزی/اشتراک سناریو

## اولویت بعدی

1. ماتریس SMS واقعی + پر کردن جدول SMS-TEST.md
2. Keystore Secrets
3. ادغام MembersDetailedVirtualList در CafeMembersScreen
