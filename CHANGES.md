# انتخاب کارت توسط بازیکن (Free-pick distribution)

## رفتار
- در صفحه «آماده توزیع» دو دکمه حضوری:
  1. **توزیع نقش (نفر‌به‌نفر)** — همان جریان قبلی RoleReveal
  2. **انتخاب کارت توسط بازیکن** — کارت‌های رو به پایین روی صفحه؛ هر بازیکن یکی را برمی‌دارد
- پس از انتخاب: نمایش خصوصی نقش (ضربه یا نگه‌داشتن طبق تنظیمات)، سپس «پنهان کن و ادامه بده»
- صفحه میانی تحویل گوشی به نفر بعد
- در پایان، نقش‌ها به صندلی‌ها نگاشت می‌شوند و وارد پنل گرداننده می‌شوید

## فایل‌ها
- src/types/game.ts — RoleDealMode + dealMode + screen free-pick
- src/components/screens/RoleFreePickScreen.tsx — جدید
- src/components/screens/ModeratorReadyScreen.tsx — دکمه جدید
- src/App.tsx — مسیر و قفل بازگشت
- GodClub-AI-HANDOFF.md — لاگ

## اعمال
محتوا را روی ریشه ریپو کپی کنید، سپس lint/build.
