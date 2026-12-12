# ماتریس SMS (موج ۱)

| حالت | Android | iOS/Web | نیاز مجوز |
|------|---------|---------|-----------|
| `direct` | SmsManager در صورت وجود | fallback composer | SMS runtime |
| `composer` | `sms:` URI | `sms:` URI | معمولاً خیر |
| `auto` | direct اگر bridge؛ وگرنه composer | composer | شرطی |

تست دستی هر دستگاه:
1. auto — یک نقش
2. composer — یک نقش
3. direct — فقط اندروید با مجوز
4. گروهی ۱۰ نفره
