# ارزیابی Capacitor 7 (پیشنهاد ۲۷)

## وضعیت فعلی
پروژه روی **Capacitor 6** است و پل SMS سفارشی (`MainActivity` + `GodClubAndroid`) دارد.

## توصیه
**فعلاً ارتقا ندهید** تا مسیر SMS روی دستگاه‌های واقعی پایدار ثبت شود.

## وقتی ارتقا منطقی است
- Capacitor 7 در پروژه نمونه شما با `@capacitor/android@7` بدون شکست `cap sync` تست شده باشد
- جایگزینی تدریجی پل‌های دستی با پلاگین‌های رسمی (به‌جز silent SMS که همچنان نیاز به کد نیتیو دارد)
- تست: بیلد APK، مجوزها، کیبورد، SMS direct + composer

## مسیر پیشنهادی
1. شاخه `chore/capacitor-7`
2. `npm i @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7` + هم‌تراز کردن پلاگین‌ها
3. `npx cap sync android` و رفع breaking changes
4. ماتریس تست SMS-TEST.md

پلاگین رسمی SMS معمولاً **Composer** است و جایگزین silent send نمی‌شود.
