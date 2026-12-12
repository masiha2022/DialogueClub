# اتصال `useCafeMembersPersistence` در App.tsx

جایگزین effect فعلی hydrate/flush:

```tsx
import { useCafeMembersPersistence } from './hooks/useCafeMembersPersistence';

// داخل App:
useCafeMembersPersistence(cafeMembers, setCafeMembers);
```

و effect دستی `hydrateCafeMembersFromIdbForApp` / `flushCafeMembersIdb` را حذف کنید تا تکرار نشود.

## حذف خطرناک

`src/utils/App.tsx` اگر کپی مرده است حذف یا به `App.legacy.tsx` خارج از bundle منتقل شود — `repo:health` آن را high می‌داند.
