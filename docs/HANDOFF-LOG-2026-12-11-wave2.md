### 2026-12-11 (Wave-2: IDB members + virtual list)

* تغییرات:
  * `src/utils/cafeMembersStore.ts` — ذخیره دوگانه اعضا (localStorage debounce + IndexedDB)، hydrate یک‌باره از IDB، flush هنگام hide.
  * `src/components/members/MembersDetailedVirtualList.tsx` — لیست تفصیلی مجازی برای >۲۴ عضو با `VirtualWindow` موجود.
  * راهنمای ادغام در `storage.ts` / `App.tsx` / `CafeMembersScreen.tsx` (بدون overwrite کل فایل‌های ۳–۴ هزار خطی).
  * تأیید: `App.tsx` از قبل `React.lazy` + `Suspense` برای صفحات دارد؛ `LobbySeatRow` موجود است ولی هنوز در HomeScreen JSX تکراری دارد (ادغام کامل UI به موج بعد).
* فایل‌های اصلی: `cafeMembersStore.ts`, `MembersDetailedVirtualList.tsx`, ادغام دستی storage/App/CafeMembersScreen
* بیلد/ریسک: مسیر sync load حفظ شده؛ تست import اعضای زیاد و بقا پس از kill اپ لازم است.
* اولویت بعدی پیشنهادی: (۱) ادغام واقعی `LobbySeatRow` در HomeScreen (۲) شکستن فرم‌های بزرگ CafeMembersScreen (۳) UI ضرایب ورودی (۴) ماتریس تست SMS واقعی
