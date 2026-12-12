# Wave B.2 + Free-pick grid — 2026-12-12

## ۱) میز کارت انتخاب آزاد (درخواست محصول)

قانون ستون‌ها:

| تعداد بازیکن | ستون |
|-------------|------|
| ۱ تا ۱۲ | **۳** |
| ۱۳ تا ۲۰ | **۴** |
| ۲۱+ | **۵** |

فایل‌ها:
- `src/utils/freePickGrid.ts` — منطق قابل تست
- `src/utils/__tests__/freePickGrid.test.ts`
- `src/components/screens/RoleFreePickScreen.tsx` — استفاده از util + `tableMaxWidth` پهن‌تر برای ۴/۵ ستون

## ۲) موج B.2 (ادامه)

| مورد | وضعیت |
|------|--------|
| Virtual list اعضا | از موج B قبلی (ادغام در CafeMembersScreen) |
| TransactionsVirtualList | کامپوننت آماده در بسته |
| useCafeMembersPersistence | اسکفولد آماده |
| SettingsSmsDeliveryPanel | استخراج پنل SMS از تنظیمات سیستم |
| شکستن کامل CustomizationModal به ۳ تب | **هنوز باز** — پنل SMS اولین قطعه جداشده است |
| MemberListRow کامل | هنوز placeholder در ریپو |

### اتصال SettingsSmsDeliveryPanel در CustomizationModal

```tsx
import { SettingsSmsDeliveryPanel } from './settings/SettingsSmsDeliveryPanel';
// ...
<SettingsSmsDeliveryPanel mode={smsDeliveryMode} onChange={handleSmsDeliveryModeChange} />
```

به‌جای JSX تکراری بخش «نحوه ارسال پیامک نقش».

## نصب

مسیر فایل‌ها را حفظ کنید و جایگزین/اضافه کنید. سپس:

```bash
npm test -- freePickGrid
```
