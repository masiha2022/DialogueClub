# GodClub Wave-2 — معماری / عملکرد

## هدف موج

1. IndexedDB به‌عنوان منبع پایدار برای بانک اعضا (با آینه localStorage)
2. مجازی‌سازی لیست تفصیلی اعضا (`VirtualWindow`)
3. آماده‌سازی استفاده از `LobbySeatRow` در HomeScreen (کامپوننت از قبل موجود است)
4. `App.tsx` از قبل `lazy` + `Suspense` دارد — فقط hydrate اعضا اضافه می‌شود

## ساختار بسته

```
godclub-wave2/
├── INTEGRATION.md
├── README-WAVE2.md
├── docs/HANDOFF-LOG-2026-12-11-wave2.md
└── src/
    ├── utils/cafeMembersStore.ts
    └── components/members/MembersDetailedVirtualList.tsx
```

---

## ۱) کپی فایل‌های جدید

```
src/utils/cafeMembersStore.ts
src/components/members/MembersDetailedVirtualList.tsx
```

---

## ۲) اتصال ذخیره اعضا در `storage.ts`

### ۲-۱) Import

```tsx
import {
  loadCafeMembersSync,
  persistCafeMembers,
  hydrateCafeMembersFromIdb,
  flushCafeMembersIdb,
} from './cafeMembersStore';
```

### ۲-۲) جایگزینی بدنه `loadCafeMembers` / `saveCafeMembers`

`normalizeLoadedCafeMembers` را همان تابع داخلی فعلی نگه دارید.

```tsx
export function loadCafeMembers(): CafeMember[] {
  return loadCafeMembersSync(normalizeLoadedCafeMembers);
}

export function saveCafeMembers(members: CafeMember[]): void {
  persistCafeMembers(members);
}

export { hydrateCafeMembersFromIdb, flushCafeMembersIdb };
```

---

## ۳) Hydrate در `App.tsx` (یک‌بار بعد از mount)

جایی که state اولیه اعضا از `loadCafeMembers()` ست می‌شود، یک `useEffect` اضافه کنید:

```tsx
useEffect(() => {
  let alive = true;
  void hydrateCafeMembersFromIdb(normalizeLoadedCafeMembers /* یا تابع export شده */).then(
    (fromIdb) => {
      if (!alive || !fromIdb) return;
      setCafeMembers(fromIdb); // نام state را با پروژه هماهنگ کنید
    }
  );
  const onHide = () => flushCafeMembersIdb();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') onHide();
  });
  window.addEventListener('pagehide', onHide);
  return () => {
    alive = false;
    window.removeEventListener('pagehide', onHide);
  };
}, []);
```

> اگر `normalizeLoadedCafeMembers` در `storage.ts` export نیست، آن را `export` کنید یا hydrate را داخل `storage.ts` با یک تابع `export async function hydrateCafeMembers(): Promise<CafeMember[] | null>` بپیچید.

پیشنهاد تمیزتر — در `storage.ts`:

```tsx
export async function hydrateCafeMembers(): Promise<CafeMember[] | null> {
  return hydrateCafeMembersFromIdb(normalizeLoadedCafeMembers);
}
```

و در App فقط:

```tsx
import { hydrateCafeMembers, flushCafeMembersIdb, loadCafeMembers } from './utils/storage';
```

---

## ۴) مجازی‌سازی لیست در `CafeMembersScreen.tsx`

### ۴-۱) Import

```tsx
import { MembersDetailedVirtualList } from '../members/MembersDetailedVirtualList';
```

### ۴-۲) جایگزینی container لیست تفصیلی

به‌جای:

```tsx
<div className="divide-y ... max-h-[min(70dvh,560px)] overflow-y-auto ...">
  {visibleMembers.map((member, idx) => {
    ...
    return ( <div key={member.id} className="py-2.5 ..."> ... </div> );
  })}
</div>
```

از این الگو استفاده کنید (محتوای داخل ردیف را دست نزنید):

```tsx
<MembersDetailedVirtualList
  members={visibleMembers}
  rowHeight={76}
  renderRow={(member, idx) => {
    const isInLobby = lobbyMemberIds.has(member.id);
    const hasValidBirthDate = Boolean(parseBirthDate(member.birthDate));
    const memberPhones = getMemberPhones(member);
    const balance = member.accountBalance ?? 0;

    return (
      <div className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2">
        {/* همان JSX قبلی ردیف — بدون key روی wrapper بیرونی VirtualWindow */}
        ...
      </div>
    );
  }}
/>
```

نمای minimal (چیپ‌ها) را عوض نکنید.

---

## ۵) HomeScreen + LobbySeatRow (اختیاری این موج)

`LobbySeatRow` از قبل در `src/components/lobby/LobbySeatRow.tsx` هست ولی در `HomeScreen` هنوز JSX تکراری دارد.

ادغام کامل ردیف به‌خاطر ستون‌های سفارش/چک و drag-and-drop نیاز به `children` دارد و بهتر است در PR جدا با تست دستی انجام شود. این موج فقط زیرساخت لیست اعضا + IDB را قطعی می‌کند.

---

## ۶) تست

```bash
npm run check
```

دستی:

1. اپ را با چند صد عضو فرضی (import JSON) باز کنید — اسکرول لیست باید روان باشد.
2. عضو اضافه/ویرایش کنید، اپ را ببندید و باز کنید — داده بماند.
3. در DevTools → Application → IndexedDB کلید `dialogue_cafe_members_v2` را ببینید.

## ۷) Handoff

محتوای `docs/HANDOFF-LOG-2026-12-11-wave2.md` را به بخش ۵ در `GodClub-AI-HANDOFF.md` اضافه کنید.
