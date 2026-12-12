# اصلاحات پیشنهادی برای package.json

دو فیلد زیر را به `package.json` اضافه کنید تا هشدارها برطرف شوند:

```json
{
  "name": "godclub",
  "version": "1.3.0",
  "description": "GodClub — Mafia moderator and cafe club assistant (PWA + Android + Windows)",
  "author": "DialogueClub <info@dialogueclub.ir>",
  "main": "electron/main.cjs",
  ...
}
```

- `author` → هشدار «author is missed» را حذف می‌کند
- `main` → مسیر ورود Electron را صریح مشخص می‌کند (اختیاری چون در electron-builder.yml هم ست شده)
