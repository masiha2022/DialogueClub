# رفع خطای Windows Build در GitHub Actions

## علت خطا
```
⨯ GitHub Personal Access Token is not set, neither programmatically, nor using env "GH_TOKEN"
```

electron-builder وقتی در محیط CI اجرا می‌شود، به طور پیش‌فرض سعی می‌کند آرتیفکت‌ها را به GitHub Releases منتشر کند. چون `GH_TOKEN` ست نشده، بیلد fail می‌شود.

## راه حل اعمال‌شده
در `electron-builder.yml` این خط اضافه شده:

```yaml
publish: null
```

این کار انتشار خودکار را کاملاً غیرفعال می‌کند. آرتیفکت‌ها فقط از طریق `actions/upload-artifact` آپلود می‌شوند (که از قبل در ورک‌فلو وجود دارد).

## فایل‌های اصلاحی
```
electron-builder.yml          ← نسخه اصلاح‌شده (publish: null)
package.json.patch.md         ← پیشنهاد اضافه کردن author و main
README-WINDOWS-FIX.md         ← این فایل
```

## نحوه اعمال
1. فایل `electron-builder.yml` را در ریشه مخزن جایگزین کنید.
2. (پیشنهادی) فیلدهای `author` و `main` را طبق `package.json.patch.md` اضافه کنید.
3. پوش کنید و ورک‌فلو را دوباره اجرا کنید.

## نکته اضافی
اگر بعداً خواستید به صورت خودکار به Releases منتشر شود، می‌توانید:
- یک Secret به نام `GH_TOKEN` با دسترسی `repo` اضافه کنید
- و خط `publish: null` را به `publish: [{ provider: github }]` تغییر دهید.
