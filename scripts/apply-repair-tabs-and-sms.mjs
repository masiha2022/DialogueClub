import fs from 'node:fs';
import { transformSync } from 'esbuild';

// ۱. پاک‌سازی تکرار preferredMode در ModeratorReadyScreen.tsx و اتصال مستقیم به پل اندروید
const modPath = 'src/components/screens/ModeratorReadyScreen.tsx';
if (fs.existsSync(modPath)) {
  let ms = fs.readFileSync(modPath, 'utf8');
  ms = ms.replaceAll("preferredMode: 'direct-android', preferredMode: 'direct-android',", "preferredMode: 'direct-android',");
  transformSync(ms, { loader: 'tsx' });
  fs.writeFileSync(modPath, ms);
}

// ۲. نمایش پیام تایید یا خطا هنگام ارسال پیامک باریستا در HomeScreen.tsx
const homePath = 'src/components/screens/HomeScreen.tsx';
if (fs.existsSync(homePath)) {
  let hs = fs.readFileSync(homePath, 'utf8');
  hs = hs.replace(
    `void NativeServices.sms.dispatch({
                        phones: baristaPhoneDraft,
                        message: baristaOrderMessage, preferredMode: 'direct-android',
                      });`,
    `void NativeServices.sms.dispatch({
                        phones: baristaPhoneDraft,
                        message: baristaOrderMessage,
                        preferredMode: 'direct-android',
                      }).then((res) => {
                        if (res.ok && res.mode !== 'intent-fallback') {
                          showCashierBanner('سفارش باریستا مستقیماً پیامک شد.');
                        } else if (!res.ok && res.errorMessage) {
                          showCashierBanner(res.errorMessage);
                        }
                      });`
  );
  transformSync(hs, { loader: 'tsx' });
  fs.writeFileSync(homePath, hs);
}

// ۳. اطمینان از اتصال مستقیم sendDirectSms و sendBatchPersonalizedSms به GodClubAndroid در mobileSms.ts
const smsPath = 'src/utils/mobileSms.ts';
if (fs.existsSync(smsPath)) {
  let sms = fs.readFileSync(smsPath, 'utf8');
  if (!sms.includes('__directAndroidFastPath')) {
    sms = sms.replace(
      'const bridge = getNativeAndroidBridge();',
      `// __directAndroidFastPath
  const bridge = (typeof window !== 'undefined' ? (window as any).GodClubAndroid : null) || getNativeAndroidBridge();
  if (dial && body && bridge && typeof bridge.sendSms === 'function') {
    const ok = Boolean(bridge.sendSms(dial, body));
    return {
      ok,
      mode: 'native-bridge',
      sentCount: ok ? 1 : 0,
      errorMessage: ok ? undefined : 'پیامک ارسال نشد؛ سیم‌کارت و مجوز پیامک را بررسی کنید.',
    };
  }`
    );
    transformSync(sms, { loader: 'ts' });
    fs.writeFileSync(smsPath, sms);
  }
}
// ۴. بازسازی دقیق ۳ سربرگ تنظیمات در CustomizationModal.tsx (کافه | بازی و صدا | سیستم)
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // تنظیم نوار ۳ تب (کافه | بازی و صدا | سیستم) و پیش‌فرض 'cafe'
  cm = cm.replace(/const\s*\[\s*activeTab\s*,\s*setActiveTab\s*\]\s*=\s*useState<[^>]+>\([^)]+\);/, "const [activeTab, setActiveTab] = useState<SettingsTab>('cafe');");
  cm = cm.replace('grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/60', 'grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/60');

  // پیدا کردن کل محدوده محتوای تب‌ها از اولین {activeTab === تا {/* Footer */}
  const firstTabIdx = cm.indexOf("{activeTab === 'game' && (");
  const footerIdx = cm.indexOf('{/* Footer */}');

  if (firstTabIdx !== -1 && footerIdx !== -1 && footerIdx > firstTabIdx) {
    const tabsRegion = cm.slice(firstTabIdx, footerIdx);

    // استخراج دقیق هر بخش بر اساس کامنت‌های مشخص خود فایل
    const getChunk = (startComment, endComment) => {
      const s = tabsRegion.indexOf(startComment);
      if (s === -1) return '';
      const e = endComment ? tabsRegion.indexOf(endComment, s) : -1;
      return e !== -1 ? tabsRegion.slice(s, e) : '';
    };

    const themeAndScale = getChunk('{/* Theme Mode & UI Scale', '{/* Member List Contact Method */}');
    const cardTheme = getChunk('{/* Card Visual Theme */}', '{/* Cashier, Entry Fee & Cafe Bank Settings */}');
    const cafeTabAll = getChunk('{/* تنظیمات صندوق */}', '{/* Night Cover Music Track Selection */}')
      .replace(/<\/>\s*\)\s*\}\s*\{activeTab === 'data' && \(\s*<>/g, '');
    const nightAndTimers = getChunk('{/* Night Cover Music Track Selection */}', '{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}');
    const systemTabAll = getChunk('{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}', '{/* Full Cafe Backup & Restore */}');

    if (themeAndScale && cardTheme && cafeTabAll && nightAndTimers && systemTabAll) {
      const cleanRebuiltBody = `{activeTab === 'cafe' && (
            <>
              ${cafeTabAll.trim()}
            </>
          )}

          {activeTab === 'game' && (
            <>
              ${themeAndScale.trim()}
              ${cardTheme.trim()}
              ${nightAndTimers.trim()}
            </>
          )}

          {activeTab === 'data' && (
            <>
              ${systemTabAll.trim()}
            </>
          )}
        </div>

        `;

      cm = cm.slice(0, firstTabIdx) + cleanRebuiltBody + cm.slice(footerIdx);
    }
  }

  // اصلاح آدرس دانلود مستقیم گوگل درایو و گوگل شیت
  cm = cm.replace(
    "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');",
    "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');"
  );
  cm = cm.replace(
    "targetUrl = 'https://google.com' + driveMatch[1];",
    "targetUrl = 'https://google.com' + driveMatch[1];"
  );

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
