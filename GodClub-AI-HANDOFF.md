# GodClub / DialogueClub — راهنمای ادامهٔ توسعه (AI & Human Handoff)

> **هدف این فایل:** هر هوش مصنوعی یا توسعه‌دهنده در چت/شاخهٔ جدید بتواند بدون از دست رفتن زمینه، با **همان کیفیت و اصول** اپ را ویرایش و ارتقا دهد و در پایان **همین فایل را به‌روز کند**.

**مخزن:** https://github.com/masiha2022/DialogueClub  
**اپ:** GodClub — دستیار گرداننده مافیا + مدیریت کافه/باشگاه  
**پشته:** React 19 · TypeScript · Vite · Capacitor 6 · Android 8+ (API 26) · Tailwind · GitHub Actions  

**سازنده (در راهنمای درون‌برنامه‌ای حفظ شود):** کریمی — `09128357950`

---

## ۱) اصول محصول (غیرقابل نقض بدون تصمیم صریح مالک)

1. **آفلاین‌اول برای کار روزانه:** میز، تایمر، صندوق، توزیع نقش، کلاب باید بدون اینترنت کامل کار کنند.
2. **Google Sheets / Drive فقط پشتیبان و اشتراک با همکاران است** — نه موتور اصلی و نه وابستگی روزمره. هدف: امنیت داده اگر موبایل آسیب ببیند/گم شود.
3. **ارسال پیامک درون‌برنامه‌ای** مزیت اصلی برای باشگاه است (بدون خروج از اپ). مسیر Composer برای سازگاری با سیاست فروشگاه باید به‌صورت **فلگ** قابل انتخاب بماند.
4. **موبایل‌اول:** دکمه‌های انگشت‌خور، کیبورد روی دکمه‌های تأیید نیفتد، بدون فریز UI هنگام SMS.
5. **بدون موفق جعلی SMS:** اگر شبکه/مودم تأیید نکرد، به کاربر موفقیت نشان نده.
6. **مجوز جعلی ممنوع:** مثلاً Storage را روی native همیشه `granted` نشان نده.

---

## ۲) معماری خلاصه

```
GodClub/
├── src/
│   ├── App.tsx                 # orchestration بزرگ — ترجیحاً lazy صفحات
│   ├── components/screens/     # صفحات اصلی
│   ├── components/modals/      # تنظیمات، راهنما، مجوز، …
│   ├── utils/
│   │   ├── mobileSms.ts        # مسیر SMS JS
│   │   ├── mobilePermissions.ts
│   │   ├── mobileViewport.ts   # zoom lock + keyboard inset
│   │   ├── storage.ts          # localStorage (+ لایه IDB)
│   │   ├── fullCafeBackup.ts   # بکاپ کامل + merge گزارش‌دار
│   │   ├── googleSheetsSync.ts # اختیاری — فقط بکاپ/اشتراک
│   │   ├── offlineFirst.ts     # سیاست آفلاین
│   │   ├── appMetrics.ts       # متریک سبک محلی
│   │   └── crashReporter.ts
│   └── services/nativeServices.ts
├── scripts/
│   ├── patch-android.mjs       # تزریق MainActivity، proguard، version
│   ├── MainActivity.java       # یا native/android/MainActivity.java
│   └── proguard-rules.pro
├── native/android/MainActivity.java  # منبع ترجیحی نیتیو (اگر وجود دارد)
├── VERSION                     # نسخه معنایی (هم‌تراز Android)
├── .github/workflows/build-android.yml
└── docs/                       # SMS-TEST، handoff، ارزیابی Cap7
```

**پل نیتیو Android:** `JavascriptInterface` نام `GodClubAndroid` در `MainActivity` (متدهایی مثل `sendSms`, `sendSmsAsync`, `hasSmsPermission`, `openAppSettings`, …).

**بیلد اندروید:**  
`npm run build` → `patch-android.mjs` → `npx cap sync android` → `gradlew assembleRelease` در Actions.

---

## ۳) وضعیت کار تا این تاریخ (خلاصه تصمیم‌ها)

### انجام‌شده / نزدیک به انجام
- SMS مستقیم با صف پس‌زمینه (کاهش فریز UI)، انتخاب subscription دو سیم‌کارته، تأیید رادیو در worker
- فلگ حالت SMS: `direct-android` | `composer` | `auto` در `mobileSms.ts` (`get/setSmsDeliveryMode`)
- حذف grant جعلی Storage/Camera در مسیر مجوز
- کیبورد: `--app-keyboard-inset` از `visualViewport` + کلاس‌های `bottom-keyboard-safe` / `pb-keyboard-safe`
- تنظیمات ۳ سربرگ (کافه / بازی و صدا / سیستم) با استایل متصل‌تر به پنل
- راهنمای درون‌برنامه‌ای بازنویسی موبایل‌محور (نام/شماره کریمی حفظ)
- بکاپ: `mergeFullCafeBackupWithReport`
- CI: lint/test در workflow (بسته به نسخهٔ آپلودشده در ریپو)
- `App.tsx`: تلاش برای `React.lazy` + `Suspense` (قبلاً یک‌بار تگ `</Suspense>` جابه‌جا شده بود و بیلد شکست؛ هنگام ویرایش JSX را با دقت بالانس کنید)
- Wake Lock ترجیحاً فقط وقتی تایمر/موزیک شب فعال است
- لایه IndexedDB (`idbKV`) برای دادهٔ حجیم
- متریک محلی cold start / screen / SMS

### درس‌های تلخ بیلد (حتماً تکرار نکنید)
| خطا | علت | پیشگیری |
|-----|------|---------|
| `serializeFullCafeBackup,,` | ویرگول تکراری در import | بعد از ویرایش import، بیلد/tsc |
| `STORAGE_KEY` redeclare در `crashReporter` | append بدون ادغام | یک منبع حقیقت برای ثابت‌ها |
| `</Suspense>` وسط شرط مودال | درج خام JSX | Suspense فقط دور درخت صفحات؛ مودال‌ها بیرون |
| `Bridge cannot be converted to Context` | `this` داخل inner class | `MainActivity.this` |
| SMS «موفق» بدون ارسال | `send*TextMessage` با PendingIntent=null | صف + ACK یا حداقل عدم ادعای تحویل |
| فریز UI هنگام SMS | await طولانی روی thread پل JS | کار روی Executor؛ برگشت فوری از Bridge |

---

## ۴) قوانین کار برای AI بعدی

> **فایل‌های هوشمندسازی (از ۲۰۲۶-۱۲-۱۱):**
> - `AGENTS.md` — دستورالعمل اصلی AI (همیشه اول بخوان)
> - `docs/AI-WORKFLOW.md` — گردش‌کار کامل جلسه AI
> - `docs/HANDOFF-TEMPLATE.md` — قالب استاندارد لاگ
> - `.cursor/rules/godclub.mdc` — قوانین Cursor / agents
> - `scripts/ai-package-changes.mjs` — بسته‌بندی تغییرات به فولدر + zip

### قبل از هر تغییر
1. `AGENTS.md` + این فایل + `README.md` + در صورت وجود `docs/MOBILE-10.md` / `docs/SMS-TEST.md` / `BATCH-NOTES.md` را بخوان.
2. فایل هدف را از **همان ریپو** (raw GitHub یا workspace فعلی) بخوان؛ حدس نزن.
3. برای Android SMS/مجوز، `MainActivity` و `mobileSms.ts` و `patch-android.mjs` را با هم ببین.

### حین تغییر
- **فایل کامل** برای بخش‌های حساس (MainActivity، importهای شلوغ) بهتر از پچهای پراکنده است اگر کاربر روی GitHub دستی آپلود می‌کند.
- خروجی فارسی برای کاربر محصول؛ کد و کامنت فنی انگلیسی/فارسی مخلوط موجود را حفظ کن.
- ProGuard: `@JavascriptInterface` و کلاس `MainActivity$Bridge` باید keep شوند.
- `versionName` / `package.json` / `VERSION` را هم‌تراز نگه دار.
- Sheets را به مسیر حیاتی بازی وصل نکن.

### بعد از تغییر
1. اگر ممکن است `npm run lint` / `npm test` / فکر کردن به مسیر بیلد CI.
2. **همین فایل `docs/AI-HANDOFF.md` (یا مسیر توافق‌شده) را به‌روز کن:**  
   - چه چیزی عوض شد  
   - چه باگی باز است  
   - اولویت بعدی  
3. اگر فایل zip به کاربر می‌دهی، مسیر جایگزین در ریپو را صریح بنویس.

### نحوهٔ به‌روزرسانی این راهنما (اجباری برای AI بعدی)
در انتهای بخش «۵) لاگ تغییرات handoff» یک بند جدید با تاریخ اضافه کن:

```markdown
### YYYY-MM-DD
- تغییرات: …
- فایل‌های اصلی: …
- بیلد/ریسک: …
- اولویت بعدی پیشنهادی: …
```

اگر ساختار اپ عوض شد (مسیر MainActivity، نام Bridge، سیاست SMS)، بخش‌های ۱–۳ را هم اصلاح کن — نه فقط لاگ.

---

## ۵) لاگ تغییرات handoff

### 2026-12-10
- ایجاد این راهنما برای انتقال کار بین چت‌ها/مدل‌ها.
- زمینهٔ انباشته: پایداری SMS، کیبورد، مجوز واقعی، lazy App، آفلاین‌اول، Sheets فقط بکاپ، راهنمای موبایل، merge بکاپ، متریک و IDB لایه اولیه.
- ریسک باز: تأیید کامل بیلد پس از آخرین `App.tsx` (Suspense)، تست دستگاه واقعی SMS، Keystore فقط Secrets، مهاجرت کامل storage به IDB.
- اولویت بعدی پیشنهادی: (۱) تست واقعی SMS (۲) Secrets/version (۳) فلگ UI برای Composer/Direct (۴) تکمیل lazy و شکستن state (۵) کیبورد سراسری مودال‌ها.

---


### 2026-12-10 (batch UX/cashier fixes)
- تغییرات:
  - بانک کافه: اعتبار ۱۲ ساعته — فقط یک‌بار در هر بازه ۱۲ ساعته برای هر عضو محاسبه می‌شود (بر اساس آخرین تراکنش با cafeBankFee > 0).
  - مبلغ ورودی بازی: سطح‌بندی بر اساس تعداد بازیکن (پایه ≤۱۰، ۱۲ نفره ≈۱٫۲×، ۱۵+ ≈۱٫۵× واحد پایه).
  - لیست نمایش نقش‌ها: توضیحات اضافی (مقابل / توانایی ویژه / نام‌های دیگر) حذف شد؛ فقط در بانک نقش باقی ماند.
  - حذف گروهی اعضا: نوار تأیید و دکمه حذف داخل کادر موبایل (لیست) قرار گرفت و از داخل دکمه فیلتر خارج شد.
  - کارت حرکت آخر: باز کردن ویرایشگر، سربرگ «بازی و صدا» را فعال می‌کند؛ prop اولیه `initialTab` اضافه شد.
- فایل‌های اصلی: HomeScreen.tsx, CafeMembersScreen.tsx, ModeratorReadyScreen.tsx, CustomizationModal.tsx
- بیلد/ریسک: نیاز به تست واقعی صندوق و حذف گروهی روی موبایل؛ ضرایب سطح ورودی فعلاً ثابت (۱ / ۱٫۲ / ۱٫۵) — در صورت نیاز به مبالغ کاملاً جداگانه، فیلدهای جدید به preferences اضافه شود.
- اولویت بعدی پیشنهادی: (۱) UI انتخاب ضرایب/مبالغ سطح‌بندی ورودی (۲) فلگ UI برای smsDeliveryMode (۳) تست واقعی SMS (۴) کیبورد-safe سراسری مودال‌ها

### 2026-12-10 (theme + seats)
- تم شب نزدیک به اسپلش طلایی/مشکی (پس‌زمینه #0A0908، پنل‌های گرم، توکن طلایی، اسکرول‌بار طلایی)
- DEFAULT_SEAT_COUNT = 10 (میز آماده به بازی پیش‌فرض ۱۰ نفره؛ قابل افزایش)
- فایل‌ها: index.css, storage.ts, App.tsx, HomeScreen, CafeMembersScreen, CustomizationModal, BrandLogo

### 2026-12-11 (هوشمندسازی ریپو / AI Infrastructure)

- تغییرات:
  - ایجاد `AGENTS.md` به‌عنوان منبع حقیقت دستورالعمل AI
  - ایجاد `docs/AI-WORKFLOW.md` برای گردش‌کار استاندارد جلسات AI
  - ایجاد `docs/HANDOFF-TEMPLATE.md` قالب لاگ
  - ایجاد `.cursor/rules/godclub.mdc` برای Cursor و agents مشابه
  - ایجاد `scripts/ai-package-changes.mjs` برای بسته‌بندی تمیز تغییرات (فولدر + zip)
  - به‌روزرسانی بخش ۴ این فایل برای ارجاع به سازوکارهای جدید
- فایل‌های اصلی: `AGENTS.md`, `docs/AI-WORKFLOW.md`, `docs/HANDOFF-TEMPLATE.md`, `.cursor/rules/godclub.mdc`, `scripts/ai-package-changes.mjs`, `GodClub-AI-HANDOFF.md`
- بیلد/ریسک: صفر — فقط مستندات و ابزار کمکی؛ هیچ منطق runtime تغییر نکرده
- اولویت بعدی پیشنهادی: (۱) تست واقعی SMS و تکمیل `docs/SMS-TEST.md` (۲) تثبیت lazy/Suspense در App.tsx (۳) keyboard-safe سراسری مودال‌ها (۴) Keystore فقط Secrets

### 2026-12-11 (Free-pick role distribution)

- تغییرات:
  - حالت جدید توزیع حضوری: **انتخاب کارت توسط بازیکن** (`dealMode: 'free-pick'`)
  - صفحه `RoleFreePickScreen`: کارت‌های رو به پایین روی میز؛ هر بازیکن (به ترتیب صندلی) یک کارت انتخاب می‌کند، نقش را خصوصی می‌بیند (tap/hold)، سپس پنهان و تحویل نفر بعد
  - دکمه «انتخاب کارت توسط بازیکن» در صفحه آماده توزیع (`ModeratorReadyScreen`)
  - مسیر `AppScreen = 'free-pick'` + قفل دکمه بازگشت هنگام توزیع
  - پس از اتمام، `deck` نهایی با نقش واقعی هر صندلی به پنل گرداننده می‌رود
- فایل‌های اصلی:
  - `src/components/screens/RoleFreePickScreen.tsx` (جدید)
  - `src/components/screens/ModeratorReadyScreen.tsx`
  - `src/App.tsx`
  - `src/types/game.ts` (`RoleDealMode`, `dealMode`, `free-pick`)
- بیلد/ریسک: تست روی موبایل برای لمس نگه‌داشتن (hold) و چیدمان ۱۰–۱۵ کارت؛ لغو با نگه‌داشتن دکمه X
- اولویت بعدی پیشنهادی: (۱) تست واقعی free-pick روی میز (۲) ماتریس SMS (۳) VirtualList اعضا

### 2026-12-11 (Wave-3: integrations + keyboard + SMS docs)

- تغییرات:
  - ادغام واقعی `SmsDeliveryModePanel` در تب «بازی و صدا»ی `CustomizationModal` (import + JSX)
  - اتصال Wave-2 `cafeMembersStore`: `loadCafeMembers` / `saveCafeMembers` از طریق store؛ `hydrateCafeMembersFromIdbForApp` + flush روی hide در `App.tsx`
  - تعمیم `pb-keyboard-safe` به مودال‌های فرم‌دار: ImportScenario، ShareScenario، ScenarioRules، PermissionDenied
  - گسترش `docs/SMS-TEST.md` (سناریوهای auto/composer، OEM ایرانی، جدول ثبت نتیجه)
  - تأیید: `App.tsx` از قبل `React.lazy` + `Suspense` دارد؛ مرز Suspense دور صفحات حفظ شد
- فایل‌های اصلی:
  - `src/components/modals/CustomizationModal.tsx`
  - `src/utils/storage.ts`
  - `src/App.tsx`
  - `src/components/modals/ImportScenarioModal.tsx`
  - `src/components/modals/ShareScenarioModal.tsx`
  - `src/components/modals/ScenarioRulesModal.tsx`
  - `src/components/modals/PermissionDeniedModal.tsx`
  - `docs/SMS-TEST.md`
  - `GodClub-AI-HANDOFF.md`
- بیلد/ریسک:
  - نیاز به `npm run lint` و تست واقعی SMS روی دستگاه
  - hydrate IDB را یک‌بار روی دستگاه با اعضای زیاد تست کنید
  - ادغام `MembersDetailedVirtualList` در `CafeMembersScreen` هنوز مرحله‌ای است
- اولویت بعدی پیشنهادی:
  (۱) اجرای ماتریس SMS واقعی و پر کردن جدول `docs/SMS-TEST.md`
  (۲) Keystore فقط Secrets
  (۳) ادغام VirtualList در CafeMembersScreen
  (۴) UI ضرایب سطح‌بندی ورودی بازی
  (۵) تاریخچه جلسات بازی

## ۶) اولویت پیشنهادی ادامه (کوتاه)

1. اجرای ماتریس تست SMS روی دستگاه واقعی و ثبت در `docs/SMS-TEST.md`
2. Keystore و رمز فقط از GitHub Secrets
3. ادغام `MembersDetailedVirtualList` در `CafeMembersScreen` (Wave-2 باقی‌مانده)
4. UI انتخاب ضرایب/مبالغ سطح‌بندی ورودی بازی
5. انتقال بیشتر توابع خالص از صفحات بزرگ به `utils/`
6. تاریخچه جلسات بازی (بعد از پایداری)
7. چیدمان تبلت گرداننده
8. نسخه Play بدون `SEND_SMS` مستقیم (مسیر Composer)
9. ارزیابی Capacitor 7 فقط روی شاخه جدا پس از پایداری SMS

---

## ۷) دستورهای مفید

```bash
npm install --legacy-peer-deps
npm run lint          # معمولاً tsc --noEmit
npm test              # vitest اگر پیکربندی شده
npm run build
# اندروید در CI؛ محلی:
npx tsx scripts/patch-android.mjs
npx cap sync android
```

**Artifacts بیلد:** APK/AAB از workflow `Build GodClub Android`.

**Secrets پیشنهادی:**  
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

---

## ۸) تماس و مالکیت محتوا

- نام و شمارهٔ درج‌شده در راهنمای اپ (**کریمی / 09128357950**) را بدون درخواست کاربر تغییر نده یا حذف نکن.
- مجوز اسپوشی (آیکون، سناریوهای پیش‌فرض) را بی‌دلیل عوض نکن.

---

در پاسخ لینک دانلود فایل های اصلاحی کامل بصورت فولدر بندی و زیپ شده ارائه گردد

*پایان راهنمای handoff. AI بعدی: قبل از اتمام کار، بخش ۵ را به‌روز کن.*
