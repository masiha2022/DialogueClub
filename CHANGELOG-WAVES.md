# اجرای موج‌ها — 2026-12-12

## موج ۱ — اعتماد میز ✅ بسته کد
- مجوز حافظه: `mobilePermissions.ts` (request + re-check + API 29+)
- شب: فقط شهروندان در شات، UI مینیمال، تعویض نقش
- روز: `DayManagerTab` (رأی/کیک)
- صورت‌حساب: تسویه + پاک‌سازی فیش (`onSettleMemberAccount`)
- SMS: ماتریس تست `docs/WAVE1-SMS-MATRIX.md`

## موج ۲ — UX/UI روزانه ✅ بسته کد
- پرتکرار پایین جدول (`HomeScreen`)
- تصویر کارت در ویرایشگر + `CardImagesPrefToggle`
- راهنمای اولین شب `FirstNightGuide`
- Toast سراسری `AppToastHost`
- CSS تم روز

## موج ۳ — سرعت ✅ اسکلت
- `scripts/repo-hygiene.mjs`
- سند virtual list / split

## موج ۴ — ارزش باشگاه ✅ اسکلت
- `sessionHistory` + `WeeklyClubReport`
- `ManagerPinGate` + `DataPrivacyScreen`

## موج ۵ — رشد ⏳ سند فقط
- `docs/WAVE5-GROWTH.md`

## اتصال اجباری در App.tsx
1. `onSettleMemberAccount`
2. `FirstNightGuide` یک‌بار با localStorage flag
3. `AppToastHost` در ریشه
4. `scenarioCardImagesEnabled` در prefs
5. `onSwitchRole` روی NightManagerTab
6. `WeeklyClubReport` در صفحه کلاب
7. import CSS wave2
