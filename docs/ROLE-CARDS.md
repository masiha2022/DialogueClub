# تصاویر کارت نقش (Role Cards) — GodClub

## مسیر استاندارد

```
public/assets/scenarios/<scenarioId>/
├── card-back.png                 ← پشت کارت
└── roles/
    ├── interrogator.png          ← بازپرس
    ├── godfather.png             ← پدرخوانده / رئیس مافیا
    ├── mafia.png                 ← مافیای ساده
    ├── doctor.png                ← پزشک
    ├── citizen.png               ← شهروند ساده
    ├── detective.png             ← کارآگاه
    ├── sniper.png                ← تک‌تیرانداز
    ├── hunter.png                ← محقق (هانتر)
    ├── fraud.png                 ← شیاد
    ├── nato.png                  ← ناتو
    └── roointan.png              ← روئین‌تن
```

## نحوه اضافه کردن

1. شناسه سناریو را از بانک سناریو پیدا کنید (مثلاً `classic`).
2. پوشه‌های بالا را بسازید.
3. فایل‌های PNG را آپلود کنید.
4. Push کنید → در بیلد بعدی داخل APK قرار می‌گیرند.

## مرجع کد

- `src/utils/scenarioCardAssets.ts` — تبدیل نام نقش به slug و مسیر فایل
- `RoleRevealScreen.tsx` و `RoleFreePickScreen.tsx` — نمایش کارت

اگر فایل وجود نداشته باشد، اپ به آیکون رنگی/تم پیش‌فرض برمی‌گردد (خطا نمی‌دهد).
