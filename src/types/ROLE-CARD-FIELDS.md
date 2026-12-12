## اضافه‌کردن به `RoleDefinition` و `RoleBankItem`:

```ts
/** مسیر یا data URL تصویر روی کارت (بدون متن روی تصویر) */
cardFaceImage?: string;
```

روی `Scenario` از قبل:

```ts
roleCardBackImage?: string;
```

`roleCardFaceImage` سطح سناریو را برای «روی مشترک» استفاده نکنید؛ روی per-role است.
