import fs from 'node:fs';
import { transformSync } from 'esbuild';

// ۱. محافظت Safe-Area در CSS برای جلوگیری از رفتن دکمه‌های پایین و بالا زیر نوارهای گوشی
const cssPath = 'src/index.css';
if (fs.existsSync(cssPath)) {
  let css = fs.readFileSync(cssPath, 'utf8');
  if (!css.includes('safe-area-inset-bottom')) {
    css += `\nbody { padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }\n`;
    fs.writeFileSync(cssPath, css);
  }
}

// ۲. بازسازی ساختار سربرگ‌های تنظیمات در CustomizationModal.tsx
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  // تغییر نام «کافه و منو» به «کافه» و ادغام «عمومی» در «بازی و صدا»
  cm = cm.replaceAll("'کافه و منو'", "'کافه'").replaceAll('"کافه و منو"', '"کافه"');
  cm = cm.replaceAll('>کافه و منو<', '>کافه<');
  cm = cm.replace(/\{\s*id:\s*'general'[^}]*\},?\s*/g, '');
  cm = cm.replace("useState<'general' | 'game' | 'cafe' | 'data'>('general')", "useState<'game' | 'cafe' | 'data'>('game')");
  cm = cm.replace("useState<'general' | 'game' | 'cafe' | 'members'>('general')", "useState<'game' | 'cafe' | 'members'>('game')");
  cm = cm.replace("activeTab === 'general'", "(activeTab === 'game' || activeTab === 'general')");

  // انتقال بلوک‌های «تنظیمات صندوق» و «نحوه تماس اعضا» به داخل سربرگ «کافه»
  const extractSectionByKeyword = (src, keyword) => {
    const idx = src.indexOf(keyword);
    if (idx === -1) return { src, block: '' };
    const secStart = src.lastIndexOf('<section', idx);
    const secEnd = src.indexOf('</section>', idx);
    if (secStart === -1 || secEnd === -1) return { src, block: '' };
    const block = src.slice(secStart, secEnd + 10);
    return { src: src.slice(0, secStart) + src.slice(secEnd + 10), block };
  };

  let cashBlock = '';
  let contactBlock = '';
  ({ src: cm, block: cashBlock } = extractSectionByKeyword(cm, 'تنظیمات صندوق'));
  if (!cashBlock) ({ src: cm, block: cashBlock } = extractSectionByKeyword(cm, 'صندوق'));
  ({ src: cm, block: contactBlock } = extractSectionByKeyword(cm, 'نحوه تماس'));
  if (!contactBlock) ({ src: cm, block: contactBlock } = extractSectionByKeyword(cm, 'تماس با اعضا'));

  if (cashBlock || contactBlock) {
    const cafeAnchor = cm.indexOf("activeTab === 'cafe'");
    if (cafeAnchor !== -1) {
      const insertPos = cm.indexOf('>', cm.indexOf('(', cafeAnchor)) + 1;
      if (insertPos > 0) {
        cm = cm.slice(0, insertPos) + '\n' + cashBlock + '\n' + contactBlock + '\n' + cm.slice(insertPos);
      }
    }
  }
  // ۳. ساده‌سازی عنوان سوئیچ ادغام/جایگزینی در سربرگ سیستم
  cm = cm.replace('حالت بازیابی و پیست:', 'حالت اعمال اطلاعات:');

  // ۴. مینیمال کردن بخش مجوزهای دستگاه + تغییر متن دکمه به «مجاز» پس از تایید و سبز شدن
  const permStart = cm.indexOf('{/* Mobile Permissions (Minimal) */}');
  if (permStart !== -1) {
    const permEnd = cm.indexOf('</section>', permStart);
    if (permEnd !== -1) {
      const minimalPermissionsUi = `{/* Mobile Permissions (Minimal) */}
              <section className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100">مجوزهای دستگاه</span>
                  <button
                    type="button"
                    onClick={() => void handleRequestAllPermissions()}
                    className="text-[0.6875rem] font-extrabold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    بررسی همه
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MOBILE_PERMISSION_ITEMS.map((item) => {
                    const granted = permissionMap[item.key] === 'granted';
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => !granted && void handleRequestSinglePermission(item.key)}
                        className={\`min-h-9 px-2.5 rounded-lg border text-[0.6875rem] font-extrabold flex items-center justify-between gap-1.5 cursor-pointer transition-colors \${
                          granted
                            ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] text-slate-700 dark:text-slate-300'
                        }\`}
                      >
                        <span className="truncate">{item.shortLabel || item.label}</span>
                        <span className={\`px-1.5 py-0.5 rounded text-[0.625rem] \${granted ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}\`}>
                          {granted ? 'مجاز' : 'تایید'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>`;
      cm = cm.slice(0, permStart) + minimalPermissionsUi + cm.slice(permEnd + 10);
    }
  }

  // اعتبارسنجی سینتکس قبل از ذخیره
  transformSync(cm, { loader: 'tsx' });
  fs.writeFileSync(cmPath, cm);
}
