# GodClub Wave-2 Patch (2026-12-11)

## محورها

| محور | اقدام |
|------|--------|
| معماری / داده | IDB-first برای بانک اعضا + آینه localStorage |
| عملکرد لیست | `MembersDetailedVirtualList` روی `VirtualWindow` |
| App.tsx lazy | از قبل موجود — فقط hydrate پیشنهاد شده |
| LobbySeatRow | کامپوننت آماده؛ ادغام کامل UI به موج بعد |

## نصب سریع

1. فایل‌های `src/` این زیپ را روی ریشه ریپو کپی کنید.
2. طبق `INTEGRATION.md` توابع `loadCafeMembers` / `saveCafeMembers` را وصل کنید.
3. hydrate را در `App.tsx` صدا بزنید.
4. لیست تفصیلی `CafeMembersScreen` را با `MembersDetailedVirtualList` بپیچید.
5. `npm run check`

## ریسک

کم تا متوسط. مسیر sync خواندن localStorage حفظ شده؛ IDB فقط پایدارسازی و hydrate است.
