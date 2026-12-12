# Batch UI / Night-Day / Storage — 2026-12-12

## کلاب / اعضا
- دکمه‌های لیست، حذف، ستاره کوچک‌تر و هم‌ردیف با جستجو
- صورت‌حساب: عنوان = تاریخ/ساعت؛ اقلام = ورودی / بانک / جزئیات سفارش (نه فقط «ثبت میز» / «سفارش کافه»)
- نام‌های پرتکرار به انتهای لیست منتقل می‌شوند

## مجوز حافظه
- روی Android 10+ با Capacitor Filesystem، وضعیت `granted` برای ذخیره بکاپ در sandbox (legacy WRITE_EXTERNAL دیگر شرط اجباری نیست)

## مدیریت شب
- لیست شلیک مافیا بدون شهروندان (`team !== citizen`)
- هر گزینه: شماره صندلی · نام · نقش
- ردیف مینیمال: عنوان + select در یک خط

## مدیریت روز (جدید)
- رأی‌گیری، تعویض نقش (لاگ)، کیک بازیکن
- زیر‌تب «روز» در ابزار گرداننده

## تایمر / تم
- عنوان صفحه بدون نام سناریو (بر اساس تب: تایمر / شب / روز)
- تم روز: تأکید قرمز به‌جای نارنجی؛ کنتراست متن خاکستری در light mode بهتر شد
- دکمه ثبت میز: عرض کامل + قرمز برند

## سناریو
- فیلدهای `roleCardFaceImage` / `roleCardBackImage` روی `Scenario`
- کامپوننت `ScenarioCardImageFields` برای اتصال به ویرایشگر سناریو

## فایل‌ها
```
src/components/screens/CafeMembersScreen.tsx
src/components/screens/HomeScreen.tsx
src/components/screens/ModeratorToolsScreen.tsx
src/components/moderator/NightManagerTab.tsx
src/components/moderator/DayManagerTab.tsx
src/components/scenarios/ScenarioCardImageFields.tsx
src/utils/mobilePermissions.ts
src/types/game.ts
src/index.css
```

### اتصال تصویر کارت در ویرایشگر
```tsx
<ScenarioCardImageFields
  faceImage={scenario.roleCardFaceImage}
  backImage={scenario.roleCardBackImage}
  onChangeFace={(v) => setScenario({ ...scenario, roleCardFaceImage: v })}
  onChangeBack={(v) => setScenario({ ...scenario, roleCardBackImage: v })}
/>
```
