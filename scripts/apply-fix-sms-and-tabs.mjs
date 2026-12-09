import fs from 'node:fs';
import { transformSync } from 'esbuild';

// ۱. اصلاح قطعی مسیر ارسال مستقیم پیامک درون‌برنامه‌ای در mobileSms.ts و صفحات مرتبط
const smsUtilPath = 'src/utils/mobileSms.ts';
if (fs.existsSync(smsUtilPath)) {
  let sms = fs.readFileSync(smsUtilPath, 'utf8');
  sms = sms.replaceAll('ClubManAndroid', 'GodClubAndroid');
  sms = sms.replaceAll("preferredMode = 'composer'", "preferredMode = 'direct-android'");
  sms = sms.replaceAll("if (preferredMode !== 'direct-android')", "if (preferredMode === 'composer')");

  // تضمین اینکه اگر پل بومی GodClubAndroid موجود بود، همیشه ارسال مستقیم انجام شود
  if (!sms.includes('__godclubDirectSmsPatched')) {
    sms = sms.replace(
      /export\s+async\s+function\s+sendMobileSms\s*\([^)]*\)[^{]*\{/,
      `$&
  // __godclubDirectSmsPatched
  const _nb = typeof window !== 'undefined' ? (window as any).GodClubAndroid : null;
  if (_nb && typeof _nb.sendSms === 'function' && (options?.preferredMode ?? 'direct-android') !== 'composer') {
    const _ok = _nb.sendSms(String(options?.phone ?? ''), String(options?.message ?? ''));
    return { ok: Boolean(_ok), mode: 'direct-android', message: _ok ? 'پیامک با موفقیت ارسال شد.' : 'ارسال پیامک انجام نشد؛ مجوز پیامک یا سیم‌کارت را بررسی کنید.' };
  }`
    );
  }
  fs.writeFileSync(smsUtilPath, sms);
}

for (const screenFile of ['src/components/screens/ModeratorReadyScreen.tsx', 'src/components/screens/HomeScreen.tsx']) {
  if (fs.existsSync(screenFile)) {
    let sc = fs.readFileSync(screenFile, 'utf8');
    sc = sc.replaceAll('ClubManAndroid', 'GodClubAndroid');
    sc = sc.replaceAll("preferredMode: 'composer'", "preferredMode: 'direct-android'");
    fs.writeFileSync(screenFile, sc);
  }
}
// ۲. اتصال مجدد و دقیق هر ۳ سربرگ تنظیمات (بازی و صدا، کافه، سیستم) به صفحات مربوطه
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // استخراج دقیق شناسه‌های تعریف‌شده در دکمه‌های تب (پشتیبانی از id یا key یا value)
  const extractTabKey = (labelWord) => {
    const rx = new RegExp(`(?:id|key|value)\\s*:\\s*['"]([a-zA-Z0-9_-]+)['"][^}]*?(?:label|title|name)\\s*:\\s*['"][^'"]*${labelWord}[^'"]*['"]`);
    const m = cm.match(rx);
    if (m?.[1]) return m[1];
    const rxRev = new RegExp(`(?:label|title|name)\\s*:\\s*['"][^'"]*${labelWord}[^'"]*['"][^}]*?(?:id|key|value)\\s*:\\s*['"]([a-zA-Z0-9_-]+)['"]`);
    const mRev = cm.match(rxRev);
    return mRev?.[1] || null;
  };

  const tab1 = extractTabKey('بازی') || extractTabKey('صدا') || 'game';
  const tab2 = extractTabKey('کافه') || 'cafe';
  const tab3 = extractTabKey('سیستم') || 'data';

  // تنظیم تب پیش‌فرض هنگام باز شدن مودال روی اولین تب واقعی
  cm = cm.replace(
    /const\s*\[\s*activeTab\s*,\s*setActiveTab\s*\]\s*=\s*useState(?:<[^>]*>)?\(\s*['"][^'"]*['"]\s*\)/,
    `const [activeTab, setActiveTab] = useState<any>('${tab1}')`
  );

  // پیدا کردن ۳ بلوک شرطی محتوای تب‌ها و اتصال مستقیم به tab1, tab2, tab3
  const condRegex = /\{\s*\(?activeTab\s*===\s*['"][^'"]+['"](?:\s*\|\|\s*activeTab\s*===\s*['"][^'"]+['"])*\)?\s*&&\s*\(/g;
  const matches = [...cm.matchAll(condRegex)];
  if (matches.length >= 3) {
    const orderedTargets = [tab1, tab2, tab3];
    // جایگزینی از انتها به ابتدا تا اندیس‌ها جابه‌جا نشوند
    for (let i = 2; i >= 0; i--) {
      const m = matches[i];
      const start = m.index;
      const end = start + m[0].length;
      cm = cm.slice(0, start) + `{activeTab === '${orderedTargets[i]}' && (` + cm.slice(end);
    }
  } else {
    // جایگزینی پشتیبان بر اساس نام‌های رایج
    cm = cm
      .replace(/activeTab\s*===\s*['"](?:general|game|audio|sound)['"]/g, `activeTab === '${tab1}'`)
      .replace(/activeTab\s*===\s*['"](?:cafe|menu)['"]/g, `activeTab === '${tab2}'`)
      .replace(/activeTab\s*===\s*['"](?:data|members|backup|system)['"]/g, `activeTab === '${tab3}'`);
  }

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
