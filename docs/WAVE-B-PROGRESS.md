# Wave B — سرعت و نفس کشیدن UI (پیشرفت 2026-12-11)

## وضعیت نسبت به اهداف

| هدف | وضعیت | توضیح |
|-----|--------|--------|
| Virtual list اعضا | **ادغام شد** | `MembersDetailedVirtualList` جایگزین `map` اصلی در `CafeMembersScreen` |
| Virtual list تراکنش‌ها | **کامپوننت آماده** | `TransactionsVirtualList` — در پروفایل عضو/تاریخچه صندوق `renderRow` بدهید |
| IDB پیش‌فرض اعضا | **از قبل موجود** | `cafeMembersStore` dual-write + hydrate در `App` |
| keyboard-safe مودال‌ها | **تقریباً کامل** | اکثر مودال‌ها `pb-keyboard-safe` دارند؛ `LastMoveCardRevealModal` در این wave وصله شد |
| شکستن CustomizationModal | **مرحله بعد** | فایل هنوز بزرگ است؛ استخراج تب‌ها (cafe/game/data) اولویت بعدی |
| جداسازی state میز/کافه در App | **اسکفولد** | `useCafeMembersPersistence` برای انتقال تدریجی بدون big-bang |

## نحوه استفاده VirtualList اعضا

در `CafeMembersScreen` دیگر همه ردیف‌ها یکجا DOM نمی‌شوند (≥۲۴ عضو).

```tsx
<MembersDetailedVirtualList
  members={visibleMembers}
  rowHeight={isMinimalView ? 64 : 92}
  renderRow={(member, idx) => ( /* همان JSX ردیف */ )}
/>
```

> ارتفاع ردیف ثابت است. اگر ردیف‌های خیلی بلند/متغیر دارید، `rowHeight` را کمی بالاتر بگذارید یا حالت minimal را پیش‌فرض موبایل کنید.

## تراکنش‌ها

```tsx
import { TransactionsVirtualList } from '../members/TransactionsVirtualList';

<TransactionsVirtualList
  transactions={member.accountTransactions ?? []}
  rowHeight={60}
  renderRow={(tx) => <div>...</div>}
/>
```

تراکنش‌ها روی خود `CafeMember` ذخیره می‌شوند؛ با `persistCafeMembers` به IDB می‌روند. نیاز به store جدا نیست مگر لاگ سراسری صندوق بسازید.

## انتقال تدریجی App

1. state `cafeMembers` را نگه دارید
2. effectهای hydrate/save/flush را با `useCafeMembersPersistence(cafeMembers, setCafeMembers)` عوض کنید
3. بعداً session بازی را به `useGameSession` جدا کنید

## باقی‌مانده موج B

1. استخراج تب‌های `CustomizationModal` به `SettingsCafeTab` / `SettingsGameTab` / `SettingsDataTab`
2. استخراج ردیف عضو به `MemberListRow.tsx` (الان هنوز inline داخل renderRow است)
3. virtual کردن لیست تراکنش داخل UI پروفایل عضو
4. اندازه‌گیری واقعی rowHeight روی دستگاه
5. شکستن `HomeScreen` در صورت سنگینی مشابه
