# Wave B partial delivery — 2026-12-11

## انجام‌شده در این بسته

1. **ادغام VirtualList در CafeMembersScreen**  
   لیست اصلی اعضا از `map` کامل به `MembersDetailedVirtualList` منتقل شد.

2. **TransactionsVirtualList**  
   کامپوننت آماده برای تاریخچه تراکنش‌های عضو.

3. **useCafeMembersPersistence**  
   هوک اسکفولد برای hydrate/save/flush IDB بدون بازنویسی یک‌باره App.

4. **LastMoveCardRevealModal**  
   `keyboard-scroll-pad` / `pb-keyboard-safe` اضافه شد.

5. **مستند پیشرفت**  
   `docs/WAVE-B-PROGRESS.md`

## فایل‌ها

```
src/components/screens/CafeMembersScreen.tsx          (جایگزین)
src/components/members/MembersDetailedVirtualList.tsx (کپی مرجع)
src/components/members/VirtualWindow.tsx              (کپی مرجع)
src/components/members/TransactionsVirtualList.tsx    (جدید)
src/components/modals/LastMoveCardRevealModal.tsx     (جایگزین)
src/hooks/useCafeMembersPersistence.ts                (جدید)
src/utils/cafeMembersStore.ts                         (کپی مرجع — اگر در ریپو هست نیازی نیست)
docs/WAVE-B-PROGRESS.md
```

## عمداً در این wave کامل نشد

- شکستن کامل CustomizationModal به زیرتب‌ها
- جداسازی کامل state بازی از کافه در App.tsx
- استخراج JSX ردیف عضو به فایل جدا (هنوز داخل renderRow است)

این‌ها را می‌توان در موج B.2 بدون توقف محصول انجام داد.
