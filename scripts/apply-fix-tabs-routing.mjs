import fs from 'node:fs';
import { transformSync } from 'esbuild';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۱. استخراج شناسه‌های واقعی دکمه‌های سربرگ از آرایه تب‌ها
  const tabIds: string[] = [];
  const idRegex = /id:\s*['"]([a-zA-Z0-9_-]+)['"]\s*,\s*label:/g;
  let m: RegExpExecArray | null;
  while ((m = idRegex.exec(cm)) !== null) {
    if (!tabIds.includes(m[1])) tabIds.push(m[1]);
  }

  // پیدا کردن شناسه هر تب بر اساس برچسب فارسی آن
  const findTabIdByLabel = (keywords: string[], fallback: string) => {
    for (const kw of keywords) {
      const rx = new RegExp(`id:\\s*['"]([a-zA-Z0-9_-]+)['"][^}]*?label:\\s*['"][^'"]*${kw}[^'"]*['"]`);
      const match = cm.match(rx);
      if (match?.[1]) return match[1];
    }
    return fallback;
  };

  const gameTabId = findTabIdByLabel(['بازی', 'صدا'], tabIds[0] || 'game');
  const cafeTabId = findTabIdByLabel(['کافه', 'منو'], tabIds[1] || 'cafe');
  const systemTabId = findTabIdByLabel(['سیستم', 'پشتیبان', 'اعضا'], tabIds[2] || 'data');

  // ۲. تنظیم مقدار پیش‌فرض activeTab روی اولین سربرگ واقعی
  cm = cm.replace(
    /const\s*\[\s*activeTab\s*,\s*setActiveTab\s*\]\s*=\s*useState<[^>]+>\(\s*['"][^'"]+['"]\s*\)/,
    `const [activeTab, setActiveTab] = useState<any>('${gameTabId}')`
  );

  // ۳. همگام‌سازی کامل شرط‌های نمایش صفحات با شناسه‌های دکمه‌های سربرگ
  cm = cm.replaceAll("(activeTab === 'game' || activeTab === 'general')", `activeTab === '${gameTabId}'`);
  cm = cm.replaceAll("activeTab === 'game'", `activeTab === '${gameTabId}'`);
  cm = cm.replaceAll("activeTab === 'audio'", `activeTab === '${gameTabId}'`);
  cm = cm.replaceAll("activeTab === 'cafe'", `activeTab === '${cafeTabId}'`);
  cm = cm.replaceAll("activeTab === 'data'", `activeTab === '${systemTabId}'`);
  cm = cm.replaceAll("activeTab === 'members'", `activeTab === '${systemTabId}'`);
  cm = cm.replaceAll("activeTab === 'system'", `activeTab === '${systemTabId}'`);

  // ۴. اطمینان از اینکه در onClick دکمه‌های تب، setActiveTab با همان شناسه فراخوانی می‌شود
  cm = cm.replace(/setActiveTab\(\s*['"]general['"]\s*\)/g, `setActiveTab('${gameTabId}')`);

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
