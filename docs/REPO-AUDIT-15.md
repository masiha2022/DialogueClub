# ممیزی ۱۵ جنبه Repository — GodClub / DialogueClub (2026-12-12)

امتیاز نسبی ۱–۵ بر اساس وضعیت مشاهده‌شده روی `main`.

## ۱) ساختار و معماری Repository — ۳.۵/۵
| ویژگی | وضعیت | اقدام |
|--------|--------|--------|
| پوشه‌بندی | خوب (`src/`, `public/`, `docs/`, `scripts/`, `native/`) | ادغام docs پراکنده ریشه در `docs/` |
| ماژولار | متوسط؛ فایل‌های غول (`CafeMembers`, `Customization`) | شکستن ماژول‌ها |
| تفکیک محیط | ضعیف (فقط Vite) | `.env.example` + `import.meta.env` modes |
| پیکربندی مرکزی | خوب (vite/tsconfig/capacitor) | — |
| نام‌گذاری | متوسط (wave-* در ریشه) | انتقال wave-* به `archive/` یا حذف پس از merge |
| فایل حساس | `.gitignore` برای `.env*` | تأیید عدم commit keystore |
| چندپلتفرم | Android + PWA مستند | جدول پشتیبانی در README |
| توسعه‌پذیری | متوسط | لایه `utils/` و `components/` استاندارد |

## ۲) کیفیت کدنویسی — ۳/۵
| ویژگی | وضعیت | اقدام |
|--------|--------|--------|
| خوانایی | متوسط در فایل‌های بزرگ | split |
| Style guide | eslint + tsc | Prettier + eslint در CI |
| Formatter | نامشخص | اضافه کردن prettier |
| Linter | `npm run lint` = tsc | eslint در CI |
| SRP | ضعیف در صفحات بزرگ | موج B |
| خطا | متوسط | الگوی خطای یکدست |
| DRY | متوسط | استخراج utils (شروع شده) |
| dead code | `wave-alpha/beta` | پاکسازی |

## ۳) مستندات — ۴/۵
قوی: README، CHANGELOG، CONTRIBUTING، AI-HANDOFF، SCORECARD  
ضعف: LICENSE، SECURITY، تعدد CHANGE-NOTES تکراری در ریشه

## ۴) تست — ۲.۵/۵
چند unit با vitest؛ بدون E2E؛ coverage اجباری نیست؛ CI تست ندارد (فعلاً فقط android build)

## ۵) امنیت — ۲.۵/۵
.gitignore خوب؛ بدون CodeQL/dependabot/branch protection مستند؛ keystore از Secrets (خوب)

## ۶) CI/CD — ۳/۵
`build-android.yml` موجود؛ نیاز به workflow lint+test؛ rollback دستی APK

## ۷) Git — ۲.۵/۵
CONTRIBUTING هست؛ نیاز به PR template، conventional commits، پاکسازی branch

## ۸) وابستگی‌ها — ۳.۵/۵
lockfileها موجود؛ Dependabot پیشنهاد می‌شود

## ۹) Issues/Projects — ۲/۵
بدون issue template رسمی در درخت مشاهده‌شده

## ۱۰) همکاری تیمی — ۲/۵
بدون CODEOWNERS / CODE_OF_CONDUCT

## ۱۱) نسخه‌بندی — ۳.۵/۵
VERSION + package 1.3.0 + CHANGELOG؛ GitHub Release را منظم کنید

## ۱۲) عملکرد — ۲.۵/۵
SCORECARD و wave B؛ بدون benchmark رسمی

## ۱۳) DX — ۳.۵/۵
`.env.example`، scripts خوب؛ Dev Container اختیاری

## ۱۴) پایش — ۲/۵
بدون Sentry؛ بکاپ داخل محصول قوی است

## ۱۵) اعتبار Repo — ۳/۵
Badges در README؛ نیاز Topics، SECURITY، LICENSE، social preview

---

### اولویت اجرای حرفه‌ای‌سازی ریپو
1. LICENSE + SECURITY.md + CODEOWNERS  
2. CI: lint + test روی PR  
3. Issue/PR templates + Dependabot  
4. Prettier + EditorConfig  
5. پاکسازی wave-* و docs ریشه  
6. CodeQL / secret scan (GitHub native)  
7. Coverage threshold تدریجی  
