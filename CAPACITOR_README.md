# راهنمای آمادگی برای تبدیل به اپلیکیشن موبایل (Capacitor) — ClubMan

این سند تمام جزئیات فنی پروژه و مراحل تبدیل نسخه وب/PWA به اپلیکیشن نیتیو **Android** و **iOS** با **Capacitor** (از جمله ساخت خودکار در **GitHub Actions**) را توضیح می‌دهد.

---

## ۱. مشخصات فنی پروژه وب

- **فریم‌ورک:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- **اسکریپت بیلد تولید:** `npm run build` (`vite build`)
- **پوشه خروجی بیلد (`webDir`):** `dist`
- **تایپ‌چک:** `npm run lint` (`tsc --noEmit`)
- **ذخیره‌سازی داده‌ها:** کاملاً آفلاین در `localStorage` و `IndexedDB` (فایل‌های صوتی سفارشی)، به همراه فونت فارسی (`public/assets/fonts/vazirmatn.css`) و آیکون‌های محلی در `public/`.
- **PWA و Service Worker:**
  - `vite-plugin-pwa` فایل‌های `manifest.webmanifest` و `sw.js` را فقط در `npm run build` تولید می‌کند.
  - در `src/main.tsx` ثبت Service Worker (`registerSW`) به‌طور خودکار زمانی که اپ داخل WebView نیتیو Capacitor اجرا شود (`isCapacitorNativeRuntime()` یا پروتکل `capacitor:`) **غیرفعال** شده است تا در محیط نیتیو تداخل کش ایجاد نکند.

---

## ۲. مراحل بعدی برای نصب Capacitor و ساخت پروژه نیتیو

### گام ۱: نصب هسته و CLI Capacitor
به دلیل استفاده پروژه از **React 19**، هنگام نصب در npm از فلگ `--legacy-peer-deps` استفاده کنید:

```bash
npm install --legacy-peer-deps @capacitor/core @capacitor/cli
```

### گام ۲: نصب پلاگین‌های پیشنهادی Capacitor

#### الف) پلاگین‌های هسته‌ای و تجربه کاربری حرفه‌ای
```bash
npm install --legacy-peer-deps \
  @capacitor/app \
  @capacitor/splash-screen \
  @capacitor/status-bar \
  @capacitor/keyboard \
  @capacitor/network \
  @capacitor/browser
```
- `@capacitor/app`: مدیریت دکمه Back سخت‌افزاری اندروید، تشخیص باز/بسته‌شدن اپ و deep link.
- `@capacitor/splash-screen`: کنترل نمایش و مخفی‌سازی صفحه اسپلش (`SplashScreen.hide()`).
- `@capacitor/status-bar`: هماهنگی رنگ نوار وضعیت گوشی با تم تاریک/روشن (`#090B10` / `#F4F5F7`).
- `@capacitor/keyboard`: جلوگیری از پوشانده شدن اینپوت‌ها هنگام باز شدن کیبورد موبایل.
- `@capacitor/network`: وضعیت دقیق اتصال اینترنت در محیط نیتیو.
- `@capacitor/browser`: باز کردن امن لینک‌های خارجی (تلگرام/بله/واتساپ) خارج از WebView در صورت نیاز.

#### ب) پلاگین‌هایی که کد پل ارتباطی آن‌ها از قبل در پروژه آماده است (`src/utils/mobile*.ts`)
```bash
npm install --legacy-peer-deps \
  @capacitor/filesystem \
  @capacitor/share \
  @capacitor/clipboard \
  @capacitor/local-notifications \
  @capacitor-community/contacts
```
> ماژول‌های `src/utils/mobilePermissions.ts`, `mobileContacts.ts`, `mobileFiles.ts`, `mobileClipboard.ts`, `mobileNotifications.ts` و `mobileSms.ts` از قبل به‌صورت پویا `window.Capacitor?.Plugins` را چک می‌کنند و با نصب پلاگین‌های بالا بدون تغییر کد UI فعال می‌شوند.

### گام ۳: افزودن پلتفرم‌های Android و iOS
```bash
npm install --legacy-peer-deps @capacitor/android @capacitor/ios
npm run build
npx cap add android
npx cap add ios
```

### گام ۴: تولید آیکون و اسپلش از پوشه `assets/`
فایل‌های خود را طبق `assets/README.md` داخل `assets/` قرار دهید (`assets/icon-only.png` از قبل آماده است) و اجرا کنید:
```bash
npx @capacitor/assets generate --android --ios --iconBackgroundColor '#090B10' --splashBackgroundColor '#090B10'
npx cap sync
```

---

## ۳. نکات مهم محیط Native (React 19 + WebView)

1. **مسیرهای نسبی `/api/*` در تنظیمات همگام‌سازی سرور:**
   - مسیرهای `/api/members/fetch-url`، `/api/members/export-link` و `/api/members/push-url` مربوط به سرور Node (`server.ts`) هستند و در بیلد استاتیک و آفلاین موبایل (`dist/`) وجود ندارند.
   - این مسیرها در محیط Capacitor به‌طور خودکار توسط `resolveBackendApiUrl` مسدود شده‌اند تا درخواست اشتباه به `localhost` ارسال نشود؛ برای دریافت از لینک عمومی، `fetch` مستقیم انجام می‌شود و برای خروجی اعضا از فایل JSON/CSV محلی استفاده می‌شود.
2. **ورود گوگل (`src/utils/googleAuth.ts`):**
   - متد `signInWithPopup` در WebView اندروید و iOS ممکن است توسط مرورگر داخلی مسدود شود. برای استفاده از سینک Google Sheets داخل اپ نیتیو، در آینده از `@capacitor-firebase/authentication` استفاده کنید یا ورود را از طریق مرورگر سیستم انجام دهید.
3. **لینک‌های خارجی (`target="_blank"`):**
   - لینک‌های `tel:` و `smsto:` در اندروید با `<queries>` در `AndroidManifest.xml` کار می‌کنند.
   - لینک‌های پیام‌رسان‌ها (`https://ble.ir/...`، `https://t.me/+...`، `https://wa.me/...`) در مرورگر با `target="_blank"` باز می‌شوند؛ در AndroidManifest `<queries>` مربوط به `ACTION_VIEW` اضافه شود و برای تجربه بهتر روی iOS/Android می‌توان از `Browser.open({ url })` استفاده کرد.
4. **بایگانی و ساخت در GitHub Actions (Android & iOS):**
   - **Android:** روی `ubuntu-latest` با Java 17 و Android SDK 34، پس از `npm run build` و `npx cap add android && npx cap sync android` با `./gradlew assembleDebug` (یا `bundleRelease`) خروجی `.apk` / `.aab` ساخته می‌شود (نمونه آماده در `.github/workflows/build-android.yml` موجود است).
   - **iOS:** روی `macos-latest` با Xcode، پس از `npm run build` و `npx cap add ios && npx cap sync ios` با `xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -sdk iphoneos CODE_SIGNING_ALLOWED=NO archive` خروجی بدون نیاز به اکانت پولی اپل برای تست/امضای بعدی تولید می‌شود.
