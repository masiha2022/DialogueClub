# امضای اندروید و نسخه — GodClub

## منبع حقیقت نسخه

فایل ریشه **`VERSION`** (مثلاً `1.2.0`) تنها منبع حقیقت است.

- `scripts/patch-android.mjs` هنگام بیلد:
  - `versionName` و `versionCode` را در `android/app/build.gradle` می‌نویسد
  - `package.json` را با همان نسخه هم‌تراز می‌کند
- workflow قبل از بیلد هم `package.json` را از `VERSION` همگام می‌کند

فرمول `versionCode`:  
`major * 10000 + minor * 100 + patch`  
مثال: `1.2.0` → `10200`

برای آپدیت نسخه فقط `VERSION` را ویرایش کنید (و در صورت تمایل همان را در changelog ذکر کنید).

## GitHub Secrets (اجباری برای Release)

| Secret | توضیح |
|--------|--------|
| `ANDROID_KEYSTORE_BASE64` | خروجی `base64 -w0 godclub.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | رمز keystore |
| `ANDROID_KEY_ALIAS` | معمولاً `godclub` |
| `ANDROID_KEY_PASSWORD` | رمز کلید (اغلب همان store password) |

### ساخت keystore یک‌بار (محلی، خارج از ریپو)

```bash
keytool -genkey -v \
  -keystore godclub.keystore \
  -alias godclub \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass 'YOUR_STORE_PASS' \
  -keypass 'YOUR_KEY_PASS' \
  -dname "CN=GodClub, O=DialogueClub, C=IR"

base64 -w0 godclub.keystore > godclub.keystore.b64
# محتوای godclub.keystore.b64 را در Secret قرار دهید
# فایل‌های keystore را هرگز commit نکنید
```

### رفتار CI

- اگر `ANDROID_KEYSTORE_BASE64` یا رمزها نباشد، بیلد **خطا** می‌دهد (دیگر keystore موقت ساخته نمی‌شود).
- این کار امضای پایدار برای آپدیت مارکت را حفظ می‌کند.

## حالت ارسال پیامک (UI)

در **تنظیمات → سیستم → نحوه ارسال پیامک نقش**:

| حالت | رفتار |
|------|--------|
| **خودکار** | ترجیح ارسال مستقیم؛ در صورت نیاز مسیر جایگزین |
| **مستقیم** | ارسال از داخل اپ (نیاز به مجوز SMS) — مناسب باشگاه |
| **Composer** | باز کردن برنامه پیامک گوشی — سازگار با سیاست Google Play |

مقدار در `localStorage` کلید `godclub_sms_delivery_mode` ذخیره می‌شود (`getSmsDeliveryMode` / `setSmsDeliveryMode`).
