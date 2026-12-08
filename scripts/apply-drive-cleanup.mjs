import fs from 'node:fs';
import path from 'node:path';

// ۱. پیدا کردن لیست نقش‌های پایه در src/ تا بانک نقش‌ها هیچ‌وقت صفر نشان ندهد
let defaultRolesImport = '';
let allRolesExpr = 'customBankRoles';

const findDefaultRoles = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) findDefaultRoles(full);
    else if (/\.(ts|tsx)$/.test(e.name) && !defaultRolesImport) {
      const txt = fs.readFileSync(full, 'utf8');
      const m = txt.match(/export\s+const\s+(DEFAULT_ROLE_BANK|ROLE_BANK_PRESETS|BUILTIN_ROLES|INITIAL_ROLE_BANK|DEFAULT_ROLES)\b/);
      if (m?.[1]) {
        const rel = '../../' + full.replace(/^src\//, '').replace(/\.tsx?$/, '');
        defaultRolesImport = `import { ${m[1]} } from '${rel}';\n`;
        allRolesExpr = `[...${m[1]}, ...customBankRoles.filter((c) => !${m[1]}.some((d) => d.id === c.id || d.name === c.name))]`;
      }
    }
  }
};
findDefaultRoles('src');

// ۲. پاک‌سازی دکمه‌های اشتراک/خروجی/ورودی موازی از تمام صفحات و مودال‌ها
const cleanRedundantButtons = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) cleanRedundantButtons(full);
    else if (/\.tsx$/.test(e.name) && e.name !== 'CustomizationModal.tsx') {
      let s = fs.readFileSync(full, 'utf8');
      const orig = s;
      // حذف دکمه‌های خروجی/ورودی/بکاپ/اشتراک فایل از بالای صفحه اعضا، سناریوها و بانک نقش‌ها
      s = s.replace(/<button[\s\S]*?(handleExportBackup|handleExportScenarios|handleExportRoles|handleShareScenario|exportRoleBank|exportScenarios)[\s\S]*?<\/button>/g, '');
      s = s.replace(/<label[\s\S]*?(handleImportFile|handleImportScenarios|handleImportRoles|importRoleBank|importScenarios)[\s\S]*?<\/label>/g, '');
      if (s !== orig) fs.writeFileSync(full, s);
    }
  }
};
cleanRedundantButtons('src');
// ۳. تنظیم مرکز واحد پشتیبان/بازیابی/کپی در CustomizationModal.tsx (با تعداد واقعی نقش‌ها)
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  if (defaultRolesImport && !cm.includes(defaultRolesImport.trim())) {
    cm = defaultRolesImport + cm;
  }

  // حذف دکمه‌های موازی خروجی/ورودی از بخش منوی کافه در CustomizationModal
  cm = cm.replace(/<button[\s\S]*?handleExportCafeMenu[\s\S]*?<\/button>/g, '');
  cm = cm.replace(/<label[\s\S]*?handleImportCafeMenuFile[\s\S]*?<\/label>/g, '');

  // جایگزینی شمارنده و منبع بانک نقش‌ها با تمام نقش‌ها (پایه + سفارشی)
  cm = cm.replaceAll('toPersianDigits(customBankRoles.length)', `toPersianDigits((${allRolesExpr}).length)`);
  cm = cm.replace('...customBankRoles.map(', `...(${allRolesExpr}).map(`);

  // تبدیل دکمه‌های ۲ تایی به ۳ تایی (پشتیبان، بازیابی، کپی) در صورت نیاز
  if (!cm.includes('حافظه کپی شد')) {
    cm = cm
      .replace("onBackup: () => saveCsvToGoogleDrive('GodClub-Members.csv', [", "rows: [")
      .replace("], 'بانک اعضا و مانده حساب'),", "], fileName: 'GodClub-Members.csv', label: 'بانک اعضا و مانده حساب',")
      .replace("onBackup: () => saveCsvToGoogleDrive('GodClub-CafeMenu.csv', [", "rows: [")
      .replace("], 'منوی کافه'),", "], fileName: 'GodClub-CafeMenu.csv', label: 'منوی کافه',")
      .replace("onBackup: () => saveCsvToGoogleDrive('GodClub-Scenarios.csv', [", "rows: [")
      .replace("], 'سناریوها'),", "], fileName: 'GodClub-Scenarios.csv', label: 'سناریوها',")
      .replace("onBackup: () => saveCsvToGoogleDrive('GodClub-RoleBank.csv', [", "rows: [")
      .replace("], 'بانک نقش‌ها'),", "], fileName: 'GodClub-RoleBank.csv', label: 'بانک نقش‌ها',")
      .replace('<div className="grid grid-cols-2 gap-2">\n                      <button type="button" onClick={box.onBackup}', '<div className="grid grid-cols-3 gap-1.5">\n                      <button type="button" onClick={() => saveCsvToGoogleDrive(box.fileName, box.rows, box.label)}')
      .replace('<span>بازیابی</span>\n                      </button>\n                    </div>', '<span>بازیابی</span>\n                      </button>\n                      <button type="button" onClick={async () => { await copyTextToClipboard(toCsvString(box.rows)); triggerHaptic(\'confirm\', preferences.hapticFeedbackEnabled); setAudioStatusMsg(\'اطلاعات «\' + box.label + \'» در حافظه کپی شد؛ آماده ارسال است.\'); }} className="min-h-10 px-2 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] text-slate-800 dark:text-slate-200 font-extrabold text-xs inline-flex items-center justify-center gap-1 cursor-pointer"><Copy className="w-3.5 h-3.5 shrink-0" /><span>کپی</span></button>\n                    </div>');
  }

  fs.writeFileSync(cmPath, cm);
}
