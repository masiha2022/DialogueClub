# AGENTS.md — دستورالعمل کار AI روی GodClub (DialogueClub)

> این فایل منبع حقیقت برای هر AI Coding Agent (Cursor, Claude, Grok, Aider, Continue, Windsurf و …) است.
> قبل از هر تغییری این فایل + `GodClub-AI-HANDOFF.md` را بخوان.

## هویت پروژه

- **نام:** GodClub
- **هدف:** دستیار گرداننده مافیا + مدیریت کافه/باشگاه (آفلاین‌اول)
- **پشته:** React 19 · TypeScript · Vite · Capacitor 6 · Android 8+ (API 26) · Tailwind
- **مخزن:** https://github.com/masiha2022/DialogueClub
- **سازنده (حفظ شود):** کریمی — `09128357950`

## اصول غیرقابل‌نقض (Product Invariants)

1. **آفلاین‌اول:** میز، تایمر، صندوق، توزیع نقش، کلاب باید بدون اینترنت کامل کار کنند.
2. **Sheets/Drive فقط بکاپ و اشتراک** — نه موتور اصلی.
3. **SMS درون‌برنامه‌ای** مزیت اصلی است. فلگ `smsDeliveryMode`: `auto` | `direct-android` | `composer` باید قابل انتخاب بماند.
4. **موبایل‌اول:** دکمه‌های انگشت‌خور، کیبورد روی دکمه‌های تأیید نیفتد، بدون فریز UI هنگام SMS.
5. **بدون موفق جعلی SMS:** اگر شبکه/مودم تأیید نکرد، موفقیت نشان نده.
6. **مجوز جعلی ممنوع:** Storage/Camera را همیشه `granted` نشان نده.

## قوانین کار AI

### قبل از هر تغییر
1. `GodClub-AI-HANDOFF.md` + این فایل + `README.md` + در صورت نیاز `docs/MOBILE-10.md` / `docs/SMS-TEST.md` / `docs/BACKUP-SHARING.md` را بخوان.
2. فایل هدف را از **همان ریپو** (raw یا workspace) بخوان؛ حدس نزن.
3. برای SMS/مجوز Android: `MainActivity` + `mobileSms.ts` + `patch-android.mjs` را با هم ببین.

### حین تغییر
- فایل‌های حساس (MainActivity، importهای شلوغ، App.tsx) را ترجیحاً **کامل** تحویل بده.
- خروجی کاربر محصول فارسی؛ کد و کامنت فنی انگلیسی/فارسی مخلوط موجود را حفظ کن.
- ProGuard: `@JavascriptInterface` و `MainActivity$Bridge` باید keep شوند.
- `versionName` / `package.json` / `VERSION` را هم‌تراز نگه دار.
- Sheets را به مسیر حیاتی بازی وصل نکن.
- Suspense فقط دور درخت صفحات؛ مودال‌ها بیرون از آن.

### بعد از تغییر (اجباری)
1. `npm run lint` و در صورت امکان `npm test` / فکر به مسیر بیلد CI.
2. **بخش ۵ لاگ در `GodClub-AI-HANDOFF.md` را به‌روز کن** با قالب زیر.
3. اگر فایل zip می‌دهی، مسیر جایگزین در ریپو را صریح بنویس.
4. این فایل (`AGENTS.md`) را فقط وقتی اصول یا معماری عوض شد ویرایش کن.

### قالب لاگ handoff (اجباری)

```markdown
### YYYY-MM-DD (عنوان کوتاه)
- تغییرات: …
- فایل‌های اصلی: …
- بیلد/ریسک: …
- اولویت بعدی پیشنهادی: …
```

## معماری کلیدی (خلاصه)

```
src/
├── App.tsx                 # orchestration — ترجیحاً lazy
├── components/screens/     # صفحات اصلی
├── components/modals/      # تنظیمات، راهنما، مجوز
├── utils/
│   ├── mobileSms.ts        # مسیر SMS (فلگ delivery mode)
│   ├── mobilePermissions.ts
│   ├── mobileViewport.ts   # keyboard inset
│   ├── storage.ts + idbKV.ts
│   ├── fullCafeBackup.ts
│   └── ...
scripts/
├── patch-android.mjs
├── MainActivity.java
└── proguard-rules.pro
```

**پل نیتیو:** `JavascriptInterface` نام `GodClubAndroid` در MainActivity.

## اولویت‌های فعلی (به‌روز از handoff)

1. تست واقعی SMS روی دستگاه + تکمیل `docs/SMS-TEST.md`
2. Keystore فقط از GitHub Secrets
3. تثبیت lazy/Suspense در App.tsx
4. keyboard-safe سراسری مودال‌ها
5. IndexedDB پیش‌فرض برای اعضا/تراکنش
6. تاریخچه جلسات بازی
7. چیدمان تبلت
8. نسخه Play بدون SEND_SMS مستقیم (Composer)
9. ارزیابی Capacitor 7 روی شاخه جدا

## دستورات مفید

```bash
npm install --legacy-peer-deps
npm run lint          # tsc --noEmit
npm test              # vitest
npm run check         # lint + test
npm run build
npx tsx scripts/patch-android.mjs
npx cap sync android
```

## ممنوعیت‌ها

- تغییر نام/شماره کریمی در راهنمای اپ بدون درخواست صریح
- ادعای موفقیت SMS بدون تأیید واقعی
- grant جعلی مجوز
- وصل کردن Sheets به مسیر حیاتی بازی
- شکستن فایل‌های خیلی بزرگ در یک PR بدون مرحله‌بندی

---

*این فایل را همراه با GodClub-AI-HANDOFF.md همیشه به‌روز نگه دارید.*
