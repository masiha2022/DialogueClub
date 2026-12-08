import fs from 'node:fs';
import path from 'node:path';

// ۱. یافتن دقیق فایل نقش‌های پایه در src/
let roleImportLine = '';
let roleMergeExpr = 'customBankRoles';

const scanForRoles = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) scanForRoles(full);
    else if (/\.(ts|tsx)$/.test(e.name) && !roleImportLine) {
      const txt = fs.readFileSync(full, 'utf8');
      const m = txt.match(/export\s+const\s+([A-Z0-9_]*ROLE[A-Z0-9_]*)\b/);
      if (m?.[1] && txt.includes('mafia') && txt.includes('citizen')) {
        const rel = '../../' + full.replace(/^src\//, '').replace(/\.tsx?$/, '');
        roleImportLine = `import { ${m[1]} } from '${rel}';\n`;
        roleMergeExpr = `[...(Array.isArray(${m[1]}) ? ${m[1]} : []), ...customBankRoles.filter((c) => !(Array.isArray(${m[1]}) ? ${m[1]} : []).some((d: any) => d.id === c.id || d.name === c.name))]`;
      }
    }
  }
};
scanForRoles('src');

// اگر فایل جداگانه پیدا نشد، نقش‌های یکتای داخل سناریوها + customBankRoles را ترکیب کن
if (!roleImportLine) {
  roleMergeExpr = `(() => {
    const map = new Map<string, any>();
    for (const s of scenarios) {
      for (const r of (s.roles || [])) {
        if (r?.name && !map.has(r.name)) map.set(r.name, { id: r.id || r.name, name: r.name, team: r.team || 'citizen', description: r.description || '' });
      }
    }
    for (const c of customBankRoles) {
      if (c?.name) map.set(c.name, c);
    }
    return Array.from(map.values());
  })()`;
}

// ۲. به‌روزرسانی CustomizationModal.tsx با ۴ دکمه (پشتیبان، بازیابی، کپی، پیست) و تعداد واقعی نقش‌ها
const cmPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(cmPath)) {
  let cm = fs.readFileSync(cmPath, 'utf8');

  if (roleImportLine && !cm.includes(roleImportLine.trim())) {
    cm = roleImportLine + cm;
  }

  // جایگزینی محاسبه بانک نقش‌ها با لیست کامل نقش‌ها
  cm = cm.replace(/toPersianDigits\(\(?.*?customBankRoles.*?\)?\.length\)/g, `toPersianDigits((${roleMergeExpr}).length)`);
  cm = cm.replace(/\.\.\.\(?.*?customBankRoles.*?\)?\.map\(/g, `...(${roleMergeExpr}).map(`);

  // جایگزینی بخش ۴ کارت برای افزودن دکمه «پیست» کنار «کپی»
  const gridStart = cm.indexOf('{/* مرکز یکپارچه پشتیبان و بازیابی CSV روی Google Drive */}');
  const gridEnd = cm.indexOf('{/* Mobile Permissions (Minimal) */}');

  if (gridStart !== -1 && gridEnd !== -1 && gridEnd > gridStart) {
    const updatedCards = `{/* مرکز یکپارچه پشتیبان، بازیابی، کپی و پیست CSV */}
              <section className="space-y-2.5">
                {[
                  {
                    kind: 'members' as const,
                    title: '۱. بانک اعضا و مانده حساب',
                    count: toPersianDigits(cafeMembers.length) + ' عضو',
                    fileName: 'GodClub-Members.csv',
                    label: 'بانک اعضا و مانده حساب',
                    rows: [
                      ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'ID'],
                      ...cafeMembers.map((m) => [m.name, (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '', m.gender || '', m.birthDate || '', m.accountBalance ?? 0, m.notes || '', m.id]),
                    ],
                  },
                  {
                    kind: 'menu' as const,
                    title: '۲. منوی کافه',
                    count: toPersianDigits(cafeMenu.length) + ' آیتم',
                    fileName: 'GodClub-CafeMenu.csv',
                    label: 'منوی کافه',
                    rows: [
                      ['Name', 'Category', 'Price', 'ID'],
                      ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id]),
                    ],
                  },
                  {
                    kind: 'scenarios' as const,
                    title: '۳. سناریوها',
                    count: toPersianDigits(scenarios.length) + ' سناریو',
                    fileName: 'GodClub-Scenarios.csv',
                    label: 'سناریوها',
                    rows: [
                      ['ID', 'Name', 'Description', 'RolesJSON'],
                      ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || [])]),
                    ],
                  },
                  {
                    kind: 'roles' as const,
                    title: '۴. بانک نقش‌ها',
                    count: toPersianDigits((${roleMergeExpr}).length) + ' نقش',
                    fileName: 'GodClub-RoleBank.csv',
                    label: 'بانک نقش‌ها',
                    rows: [
                      ['ID', 'Name', 'Team', 'Description'],
                      ...(${roleMergeExpr}).map((r: any) => [r.id, r.name, r.team, r.description || '']),
                    ],
                  },
                ].map((box) => (
                  <div key={box.title} className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      <span>{box.title}</span>
                      <span className="text-[0.6875rem] font-bold text-slate-500 tabular-nums">{box.count}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => saveCsvToGoogleDrive(box.fileName, box.rows, box.label)}
                        className="min-h-10 px-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 shrink-0" />
                        <span>پشتیبان</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCsvFromGoogleDrive((txt) => {
                          try { applyImportedCsvByKind(box.kind, txt); }
                          catch (e: any) { setAudioStatusMsg(e?.message || 'فایل انتخاب‌شده معتبر نیست.'); }
                        })}
                        className="min-h-10 px-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>بازیابی</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await copyTextToClipboard(toCsvString(box.rows));
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('اطلاعات «' + box.label + '» در حافظه کپی شد؛ آماده ارسال است.');
                        }}
                        className="min-h-10 px-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#121620] hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span>کپی</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const clipText = await navigator.clipboard.readText();
                            if (!clipText || !clipText.trim()) { setAudioStatusMsg('حافظه کلیپ‌بورد خالی است.'); return; }
                            applyImportedCsvByKind(box.kind, clipText.replace(/^\\uFEFF/, ''));
                          } catch (e: any) {
                            setAudioStatusMsg(e?.message || 'متن کپی‌شده در حافظه معتبر نیست یا دسترسی کلیپ‌بورد داده نشد.');
                          }
                        }}
                        className="min-h-10 px-1.5 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-extrabold text-[0.6875rem] inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
                        <span>پیست</span>
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              `;
    cm = cm.slice(0, gridStart) + updatedCards + cm.slice(gridEnd);
    if (!cm.includes('ClipboardPaste')) {
      cm = cm.replace('Copy,', 'ClipboardPaste,\n  Copy,');
    }
  }
  fs.writeFileSync(cmPath, cm);
}
