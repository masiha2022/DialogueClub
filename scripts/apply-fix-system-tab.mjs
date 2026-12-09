import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { transformSync } from 'esbuild';

const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // ۱. اطمینان از ایمپورت شدن تمام آیکون‌های مورد استفاده در تب سیستم
  const neededIcons = ['FileUp', 'Link2', 'Download', 'Upload', 'Copy'];
  const lucideMatch = cm.match(/import\s*\{([\s\S]*?)\}\s*from\s*['"]lucide-react['"];/);
  if (lucideMatch) {
    const existing = lucideMatch[1];
    const missing = neededIcons.filter((ic) => !new RegExp(`\\b${ic}\\b`).test(existing));
    if (missing.length > 0) {
      cm = cm.replace(lucideMatch[0], `import {\n  ${missing.join(',\n  ')},${existing}} from 'lucide-react';`);
    }
  }

  // ۲. بازگردانی دقیق بلوک اصلی «مجوزهای دستگاه» از تاریخچه گیت (برای جلوگیری از ReferenceError) و تغییر متن تاییدشده به «مجاز»
  let originalPermBlock = '';
  try {
    const revs = execSync('git rev-list --all -n 20 -- src/components/modals/CustomizationModal.tsx', { encoding: 'utf8' })
      .split(/\r?\n/)
      .filter(Boolean);
    for (const rev of revs) {
      const oldSrc = execSync(`git show ${rev}:src/components/modals/CustomizationModal.tsx`, { encoding: 'utf8' });
      const pStart = oldSrc.indexOf('{/* Mobile Permissions (Minimal) */}');
      if (pStart !== -1 && !oldSrc.includes('MOBILE_PERMISSION_ITEMS')) {
        const pEnd = oldSrc.indexOf('</section>', pStart);
        if (pEnd !== -1) {
          originalPermBlock = oldSrc.slice(pStart, pEnd + 10);
          break;
        }
      }
    }
  } catch {}

  if (originalPermBlock) {
    // تغییر برچسب‌های مجوز تاییدشده به «مجاز»
    originalPermBlock = originalPermBlock
      .replaceAll("'تایید شده'", "'مجاز'")
      .replaceAll('"تایید شده"', '"مجاز"')
      .replaceAll('>تایید شده<', '>مجاز<')
      .replaceAll("'فعال'", "'مجاز'")
      .replaceAll('"فعال"', '"مجاز"')
      .replaceAll('>فعال<', '>مجاز<');

    const curStart = cm.indexOf('{/* Mobile Permissions (Minimal) */}');
    if (curStart !== -1) {
      const curEnd = cm.indexOf('</section>', curStart);
      if (curEnd !== -1) {
        cm = cm.slice(0, curStart) + originalPermBlock + cm.slice(curEnd + 10);
      }
    }
  } else {
    // اگر در تاریخچه یافت نشد، بخش آسیب‌دیده را با یک پنل امن و بدون وابستگی جایگزین کن
    const curStart = cm.indexOf('{/* Mobile Permissions (Minimal) */}');
    if (curStart !== -1) {
      const curEnd = cm.indexOf('</section>', curStart);
      if (curEnd !== -1) {
        const safeFallbackPerm = `{/* Mobile Permissions (Minimal) */}
              <section className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">مجوزهای دستگاه</span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">مجاز</span>
              </section>`;
        cm = cm.slice(0, curStart) + safeFallbackPerm + cm.slice(curEnd + 10);
      }
    }
  }

  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
