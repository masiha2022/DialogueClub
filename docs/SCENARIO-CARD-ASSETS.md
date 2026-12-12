# تصاویر کارت سناریو — قرارداد GodClub

## مسیر اجباری (Vite / PWA)

فایل‌ها باید زیر **`public/`** باشند تا با URL مستقیم لود شوند:

```text
public/assets/scenarios/<scenarioId>/card-back.png
public/assets/scenarios/<scenarioId>/roles/<roleSlug>.png
```

> پوشهٔ ریشهٔ `assets/scenarios/` (بدون `public`) برای Capacitor/آیکون است و **به آدرس وب سرو نمی‌شود**.  
> اگر فایل را آنجا گذاشته‌اید، به `public/assets/scenarios/...` منتقل کنید.

## سناریوی بازپرس (`interrogator-bazpors`)

| فایل | نقش |
|------|-----|
| `card-back.png` | پشت مشترک |
| `roles/interrogator.png` | بازپرس |
| `roles/hunter.png` | محقق |
| `roles/godfather.png` | رئیس مافیا |
| `roles/fraud.png` | شیاد |
| `roles/mafia.png` | مافیای ساده |
| `roles/detective.png` | کارآگاه |
| `roles/doctor.png` | پزشک |
| `roles/citizen.png` | شهروند ساده |
| `roles/nato.png` | ناتو |
| `roles/sniper.png` | تک‌تیرانداز |
| `roles/roointan.png` | روئین‌تن |

فرمت: PNG یا WebP، نسبت ۳∶۴، **بدون نوشته روی تصویر**.

## رفتار اپ

- اگر `role.cardFaceImage` یا مسیر پیش‌فرض فایل موجود باشد → فقط تصویر روی کارت (بدون متن روی کارت)
- اگر نباشد → همان کارت متنی/آیکونی قبلی
- `scenario.roleCardBackImage` → پشت کارت مشترک

## سایر سناریوها

همان الگو با `scenarioId` مربوط، مثلاً:

```text
public/assets/scenarios/godfather-show/card-back.png
public/assets/scenarios/godfather-show/roles/...
```

لیست `scenarioId`ها در `src/data/defaultScenarios.ts` است.
