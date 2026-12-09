import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { transformSync } from 'esbuild';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
let cur = fs.readFileSync(cmPath, 'utf8');

// یافتن آخرین نسخه قبل از حذف بخش‌های کافه و صدا از تاریخچه Git
let oldSrc = '';
try {
  const revs = execSync('git rev-list --all -n 15 -- src/components/modals/CustomizationModal.tsx', { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const r of revs) {
    const candidate = execSync(`git show ${r}:src/components/modals/CustomizationModal.tsx`, { encoding: 'utf8' });
    if (candidate.includes('Night Cover Music Track Selection') && candidate.includes('منوی کامل کافه')) {
      oldSrc = candidate;
      break;
    }
  }
} catch {}

if (oldSrc) {
  const extractBetween = (src, startStr, endStr) => {
    const s = src.indexOf(startStr);
    if (s === -1) return '';
    const e = src.indexOf(endStr, s);
    return e !== -1 ? src.slice(s, e) : '';
  };

  // ۱. استخراج بخش‌های سالم «کافه» و «صدا/تایمر» از نسخه قبلی
  const cafeTabRaw = extractBetween(oldSrc, "{activeTab === 'cafe' && (", "{activeTab === 'data' && (")
    .replace(/^\s*\{activeTab === 'cafe' && \(\s*<>/, '')
    .replace(/<\/>\s*\)\s*\}\s*$/, '');

  const audioTimerRaw = extractBetween(
    oldSrc,
    '{/* Night Cover Music Track Selection */}',
    '{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}'
  );

  // ۲. استخراج بخش سالم «تم و کارت» و «سیستم» از نسخه فعلی
  const gameThemeRaw = extractBetween(
    cur,
    '{/* Theme Mode & UI Scale',
    '{/* Cashier, Entry Fee & Cafe Bank Settings */}'
  );

  const systemTabRaw = extractBetween(
    cur,
    '{/* کادر مینیمال بازیابی مستقیم از لینک اشتراک‌گذاری */}',
    '{/* Full Cafe Backup & Restore */}'
  );
  if (cafeTabRaw && audioTimerRaw && gameThemeRaw && systemTabRaw) {
    // اصلاح آدرس‌های گوگل درایو / شیت در بخش سیستم
    let fixedCur = cur
      .replace(
        "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');",
        "targetUrl = 'https://google.com' + sheetMatch[1] + '/export?format=csv' + (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '');"
      )
      .replace(
        "targetUrl = 'https://google.com' + driveMatch[1];",
        "targetUrl = 'https://google.com' + driveMatch[1];"
      );

    const bodyStart = fixedCur.indexOf("{activeTab === 'game' && (");
    const footerStart = fixedCur.indexOf('{/* Footer */}');

    if (bodyStart !== -1 && footerStart !== -1 && footerStart > bodyStart) {
      const completeThreeTabs = `{activeTab === 'cafe' && (
            <>
              ${cafeTabRaw.trim()}
            </>
          )}

          {activeTab === 'game' && (
            <>
              ${gameThemeRaw.trim()}
              ${audioTimerRaw.trim()}
            </>
          )}

          {activeTab === 'data' && (
            <>
              ${systemTabRaw.trim()}
            </>
          )}
        </div>

        `;

      fixedCur = fixedCur.slice(0, bodyStart) + completeThreeTabs + fixedCur.slice(footerStart);
      transformSync(fixedCur, { loader: 'tsx' });
      fs.writeFileSync(cmPath, fixedCur);
    }
  }
}
