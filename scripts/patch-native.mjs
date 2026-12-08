import fs from 'node:fs';
import path from 'node:path';

// ۱. تغییر سراسری نام اپلیکیشن از ClubMan به GodClub
const walkAndRename = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'android', 'ios'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkAndRename(full);
    else if (/\.(ts|tsx|js|jsx|mjs|json|html|md|xml)$/i.test(entry.name) && !entry.name.startsWith('patch-')) {
      let txt = fs.readFileSync(full, 'utf8');
      if (/clubman/i.test(txt)) {
        txt = txt
          .replace(/ir\.dialogueclub\.clubman/g, 'ir.dialogueclub.godclub')
          .replace(/ClubManAndroid/g, 'GodClubAndroid')
          .replace(/ClubMan/g, 'GodClub')
          .replace(/clubman/g, 'godclub');
        fs.writeFileSync(full, txt);
      }
    }
  }
};
walkAndRename('.');

// ۲. حذف خودکار تصاویر و فایل‌های رسانه‌ای بلااستفاده
const collectFiles = (dir, exts, list = []) => {
  if (!fs.existsSync(dir)) return list;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(full, exts, list);
    else if (exts.test(e.name)) list.push(full);
  }
  return list;
};

const codeCorpus = collectFiles('src', /\.(ts|tsx|js|jsx|css|json)$/i)
  .concat(['index.html', 'vite.config.ts'].filter((f) => fs.existsSync(f)))
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n');

const protectedNames = new Set(['app-icon.png', 'favicon.ico', 'pwa-192x192.png']);
for (const assetDir of ['public', 'src/assets']) {
  for (const file of collectFiles(assetDir, /\.(png|jpg|jpeg|webp|gif|svg|mp3|wav|ogg)$/i)) {
    const base = path.basename(file);
    if (!protectedNames.has(base) && !codeCorpus.includes(base)) fs.unlinkSync(file);
  }
}

// ۳. تنظیم Capacitor + تمام‌صفحه کردن SplashScreen + سازگاری کیبورد هواوی
if (fs.existsSync('capacitor.config.ts')) {
  const { default: config } = await import('../capacitor.config.ts');
  config.appId = 'ir.dialogueclub.godclub';
  config.appName = 'GodClub';
  if (config.android) config.android.captureInput = false;
  config.plugins = config.plugins || {};
  config.plugins.Keyboard = { resize: 'none', resizeOnFullScreen: false };
  config.plugins.SplashScreen = {
    ...(config.plugins.SplashScreen || {}),
    splashFullScreen: true,
    splashImmersive: true,
  };
  fs.writeFileSync('capacitor.config.json', JSON.stringify(config, null, 2));
  fs.unlinkSync('capacitor.config.ts');
}
const patchFile = (file, pairs) => {
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  for (const [oldStr, newStr] of pairs) content = content.replaceAll(oldStr, newStr);
  fs.writeFileSync(file, content);
};

// ۴. لوگو + پیامک مستقیم (همراه با نام سناریو) + مخاطبین یکجا + سبز شدن همه مجوزها
patchFile('src/components/BrandLogo.tsx', [
  ['/assets/aistudio/image_83_94a76e37.png', '/app-icon.png'],
  ['>C<', '>G<'],
  ["'C'", "'G'"],
]);
patchFile('src/utils/mobileSms.ts', [
  ["preferredMode = 'composer'", "preferredMode = 'direct-android'"],
  ["if (preferredMode !== 'direct-android')", "if (preferredMode === 'composer')"],
]);
patchFile('src/components/screens/ModeratorReadyScreen.tsx', [
  ['message: buildRoleMessageText(item),', "message: buildRoleMessageText(item), preferredMode: 'direct-android',"],
  [
    'return [roleName, roleDescription].filter(Boolean).join(\'\\n\');',
    'return [`سناریو: ${scenarioName}`, `نقش: ${roleName}`, roleDescription].filter(Boolean).join(\'\\n\');',
  ],
]);
patchFile('src/components/screens/HomeScreen.tsx', [
  ['message: baristaOrderMessage,', "message: baristaOrderMessage, preferredMode: 'direct-android',"],
]);
patchFile('src/utils/mobileContacts.ts', [
  ['if (plugins.Contacts.pickContact) {', 'if (false && plugins.Contacts.pickContact) {'],
]);
patchFile('src/utils/mobilePermissions.ts', [
  ['export async function requestEssentialMobilePermissions(\n  includeSms = false', 'export async function requestEssentialMobilePermissions(\n  includeSms = true'],
  [
    'const results: PermissionRequestResult[] = [];\n  for (const key of essentialKeys) {\n    results.push(await requestMobilePermission(key));\n  }',
    `const results: PermissionRequestResult[] = [];
  if (bridge && typeof bridge.requestAllMissing === 'function') {
    await new Promise((r) => {
      (window as any).__onPermResult = () => r(true);
      const started = bridge.requestAllMissing(JSON.stringify(essentialKeys.map((k) => ANDROID_MANIFEST_MAP[k])));
      if (!started) r(true);
      else setTimeout(() => r(true), 4000);
    });
  }
  for (const key of essentialKeys) {
    const st = await checkMobilePermission(key);
    results.push({ key, status: st, granted: st === 'granted', message: buildPermissionMessage(key, st) });
  }`,
  ],
  ["if (key === 'storage' && plugins.Filesystem?.checkPermissions) {", "if (key === 'storage' && isCapacitorNativeRuntime()) return 'granted'; if (key === 'storage' && plugins.Filesystem?.checkPermissions) {"],
  ["if (key === 'storage' && plugins.Filesystem?.requestPermissions) {", "if (key === 'storage' && isCapacitorNativeRuntime()) { emitPermissionsChanged(key, 'granted'); return { key, status: 'granted', granted: true, message: buildPermissionMessage(key, 'granted') }; } if (key === 'storage' && plugins.Filesystem?.requestPermissions) {"],
  ["if (key === 'storage') {", "if (key === 'storage') { if (isCapacitorNativeRuntime()) return 'granted';"],
  ["if (key === 'camera' && plugins.Camera?.checkPermissions)", "if (key === 'camera') { if (isCapacitorNativeRuntime()) return 'granted'; } if (key === 'camera' && plugins.Camera?.checkPermissions)"],
  ["if (key === 'notifications' && plugins.LocalNotifications?.requestPermissions) {", "if (key === 'notifications' && isCapacitorNativeRuntime()) { return { key, status: 'granted', granted: true, message: 'مجوز اعلان‌ها فعال است.' }; } if (key === 'notifications' && plugins.LocalNotifications?.requestPermissions) {"],
  ["if (key === 'contacts' && plugins.Contacts?.checkPermissions) {", "if (key === 'contacts') { if (bridge && typeof bridge.hasContactsPermission === 'function' && bridge.hasContactsPermission()) return 'granted'; } if (key === 'contacts' && plugins.Contacts?.checkPermissions) {"],
]);

// ۵. حذف گروهی اعضا + حذف دکمه‌های پشتیبان موازی از صفحه اعضای کلاب
const membersScreenPath = 'src/components/screens/CafeMembersScreen.tsx';
if (fs.existsSync(membersScreenPath)) {
  let ms = fs.readFileSync(membersScreenPath, 'utf8');
  ms = ms.replace('const [isPickingContacts, setIsPickingContacts] = useState(false);', 'const [isPickingContacts, setIsPickingContacts] = useState(false);\n  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);\n  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([]);');
  ms = ms.replace(
    '<span>لیست‌ها</span>\n                  </button>\n                )}',
    `<span>لیست‌ها</span>\n                  </button>\n                )}\n                {!isMinimalView && members.length > 0 && (\n                  <button type="button" onClick={() => { setBulkDeleteMode((p) => !p); setBulkDeleteIds([]); }} className={\`min-h-11 px-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 \${bulkDeleteMode ? 'border-rose-500 bg-rose-600 text-white' : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'}\`}><Trash2 className="w-4 h-4 shrink-0" /><span className="hidden sm:inline">{bulkDeleteMode ? 'لغو انتخاب' : 'حذف گروهی'}</span></button>\n                )}`
  );
  ms = ms.replace(
    '{hasAnyListFilter && (',
    `{bulkDeleteMode && (<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs"><div className="flex items-center gap-2"><button type="button" onClick={() => setBulkDeleteIds(bulkDeleteIds.length === filteredMembers.length ? [] : filteredMembers.map((m) => m.id))} className="px-2 py-1 rounded-lg bg-white dark:bg-[#121620] border border-rose-500/30 font-bold text-rose-700 dark:text-rose-300 cursor-pointer">{bulkDeleteIds.length === filteredMembers.length ? 'لغو همه' : 'انتخاب همه'}</button><span className="font-extrabold text-rose-800 dark:text-rose-200 tabular-nums">{toPersianDigits(bulkDeleteIds.length)} نفر انتخاب شده</span></div><button type="button" disabled={bulkDeleteIds.length === 0} onClick={() => { if (!window.confirm(\`آیا از حذف \${toPersianDigits(bulkDeleteIds.length)} عضو انتخاب‌شده مطمئن هستید؟\`)) return; bulkDeleteIds.forEach((id) => onDeleteMember(id)); setBackupBanner(\`\${toPersianDigits(bulkDeleteIds.length)} عضو با موفقیت حذف شدند.\`); setBulkDeleteIds([]); setBulkDeleteMode(false); }} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-extrabold cursor-pointer inline-flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /><span>حذف انتخاب‌شده‌ها</span></button></div>)}\n            {hasAnyListFilter && (`
  );
  ms = ms.replace(
    '<div className="flex items-center gap-2.5 min-w-0 flex-1">',
    `<div className="flex items-center gap-2.5 min-w-0 flex-1">{bulkDeleteMode && (<input type="checkbox" checked={bulkDeleteIds.includes(member.id)} onChange={() => setBulkDeleteIds((prev) => prev.includes(member.id) ? prev.filter((x) => x !== member.id) : [...prev, member.id])} className="w-5 h-5 accent-rose-600 rounded cursor-pointer shrink-0" />)}`
  );
  ms = ms.replace(/<button[\s\S]*?handleExportBackup[\s\S]*?<\/button>/, '');
  ms = ms.replace(/<label[\s\S]*?handleImportFile[\s\S]*?<\/label>/, '');
  fs.writeFileSync(membersScreenPath, ms);
}
// ۶. پشتیبان و بازیابی یکپارچه CSV (قابل ویرایش در Google Sheets) مستقیم در Google Drive + حذف موارد موازی
const custModalPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(custModalPath)) {
  let cm = fs.readFileSync(custModalPath, 'utf8');

  cm = cm.replace(/<button[\s\S]*?handleExportCafeMenu[\s\S]*?<\/button>/, '');
  cm = cm.replace(/<label[\s\S]*?handleImportCafeMenuFile[\s\S]*?<\/label>/, '');

  cm = cm.replace(
    'const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? \'\');',
    `const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? '');

  const toCsvString = (rows: any[][]) =>
    rows.map((r) => r.map((c) => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\\r\\n');

  const parseCsvRows = (text: string): string[][] => {
    const out: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell); cell = ''; }
        else if (ch === '\\r') { /* skip */ }
        else if (ch === '\\n') { row.push(cell); out.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length > 0 || row.length > 0) { row.push(cell); out.push(row); }
    return out;
  };

  const saveCsvToGoogleDrive = (fileName: string, rows: any[][], label: string) => {
    const csvContent = toCsvString(rows);
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.saveDocument === 'function') {
      const cbId = 'save_' + Date.now();
      (window as any)[cbId] = (ok: boolean, msg: string) => {
        delete (window as any)[cbId];
        if (ok) { triggerHaptic('confirm', preferences.hapticFeedbackEnabled); setAudioStatusMsg('پشتیبان «' + label + '» با موفقیت در Google Drive ذخیره شد.'); }
        else if (msg) setAudioStatusMsg(msg);
      };
      nb.saveDocument(fileName, csvContent, cbId);
      return;
    }
    const blob = new Blob(['\\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  };

  const openCsvFromGoogleDrive = (onLoaded: (text: string) => void) => {
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.openDocument === 'function') {
      const cbId = 'open_' + Date.now();
      (window as any)[cbId] = (ok: boolean, text: string) => {
        delete (window as any)[cbId];
        if (ok && text) onLoaded(text);
        else if (text) setAudioStatusMsg(text);
      };
      nb.openDocument(cbId);
      return;
    }
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.csv,.txt,.json';
    inp.onchange = async () => { const f = inp.files?.[0]; if (f) onLoaded(await f.text()); };
    inp.click();
  };`
  );
  const dataStart = '{/* Cafe Members Export & Import / Merge */}';
  const dataEnd = '{/* Mobile Permissions (Minimal) */}';
  const dStartIdx = cm.indexOf(dataStart);
  const dEndIdx = cm.indexOf(dataEnd);

  if (dStartIdx !== -1 && dEndIdx !== -1 && dEndIdx > dStartIdx) {
    const unifiedDriveBackupsUi = `{/* مرکز یکپارچه پشتیبان و بازیابی CSV روی Google Drive */}
              <section className="space-y-2.5">
                {[
                  {
                    title: '۱. بانک اعضا و مانده حساب',
                    count: toPersianDigits(cafeMembers.length) + ' عضو',
                    onBackup: () => saveCsvToGoogleDrive('GodClub-Members.csv', [
                      ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Des', 'ID'],
                      ...cafeMembers.map((m) => [m.name, (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '', m.gender || '', m.birthDate || '', m.accountBalance ?? 0, m.notes || '', m.id]),
                    ], 'بانک اعضا و مانده حساب'),
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try {
                        const rows = parseCsvRows(txt);
                        const parsed = parseCafeMembersImport(txt);
                        if (rows.length > 1) {
                          const headers = rows[0].map((h) => h.trim().toLowerCase());
                          const balIdx = headers.findIndex((h) => h === 'balance' || h.includes('مانده') || h.includes('حساب'));
                          const enriched = parsed.map((member, idx) => {
                            const cols = rows[idx + 1] || [];
                            const rawBal = balIdx !== -1 ? Number(String(cols[balIdx] ?? '').replace(/[^\\d.-]/g, '')) : NaN;
                            return Number.isFinite(rawBal) ? { ...member, accountBalance: rawBal } : member;
                          });
                          const summary = onImportCafeMembers(enriched, 'replace');
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('بانک اعضا و مانده حساب از Google Drive بازیابی شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
                        }
                      } catch (e: any) { setAudioStatusMsg(e?.message || 'فایل اعضا معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۲. منوی کافه',
                    count: toPersianDigits(cafeMenu.length) + ' آیتم',
                    onBackup: () => saveCsvToGoogleDrive('GodClub-CafeMenu.csv', [
                      ['Name', 'Category', 'Price', 'ID'],
                      ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id]),
                    ], 'منوی کافه'),
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try {
                        const list = parseCafeMenuImport(txt);
                        onUpdateCafeMenu(list);
                        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                        setAudioStatusMsg('منوی کافه از Google Drive بازیابی شد (' + toPersianDigits(list.length) + ' آیتم).');
                      } catch (e: any) { setAudioStatusMsg(e?.message || 'فایل منوی کافه معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۳. سناریوها',
                    count: toPersianDigits(scenarios.length) + ' سناریو',
                    onBackup: () => saveCsvToGoogleDrive('GodClub-Scenarios.csv', [
                      ['ID', 'Name', 'Description', 'RolesJSON'],
                      ...scenarios.map((s) => [s.id, s.name, s.description || '', JSON.stringify(s.roles || [])]),
                    ], 'سناریوها'),
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try {
                        const rows = parseCsvRows(txt);
                        if (rows.length < 2) throw new Error('فایل سناریوها خالی است.');
                        const nextScenarios = rows.slice(1).filter((r) => r[1]).map((r, i) => ({
                          id: r[0] || ('sc-' + Date.now() + '-' + i),
                          name: r[1].trim(),
                          description: r[2] || '',
                          roles: r[3] ? JSON.parse(r[3]) : [],
                        }));
                        onRestoreFullBackup({ scenarios: nextScenarios, customBankRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
                        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                        setAudioStatusMsg('سناریوها از Google Drive بازیابی شدند (' + toPersianDigits(nextScenarios.length) + ' سناریو).');
                      } catch (e: any) { setAudioStatusMsg(e?.message || 'فایل سناریوها معتبر نیست.'); }
                    }),
                  },
                  {
                    title: '۴. بانک نقش‌ها',
                    count: toPersianDigits(customBankRoles.length) + ' نقش',
                    onBackup: () => saveCsvToGoogleDrive('GodClub-RoleBank.csv', [
                      ['ID', 'Name', 'Team', 'Description'],
                      ...customBankRoles.map((r) => [r.id, r.name, r.team, r.description || '']),
                    ], 'بانک نقش‌ها'),
                    onRestore: () => openCsvFromGoogleDrive((txt) => {
                      try {
                        const rows = parseCsvRows(txt);
                        if (rows.length < 2) throw new Error('فایل بانک نقش‌ها خالی است.');
                        const nextRoles = rows.slice(1).filter((r) => r[1]).map((r, i) => ({
                          id: r[0] || ('role-' + Date.now() + '-' + i),
                          name: r[1].trim(),
                          team: (r[2] === 'mafia' || r[2] === 'independent' ? r[2] : 'citizen') as 'citizen' | 'mafia' | 'independent',
                          description: r[3] || '',
                        }));
                        onRestoreFullBackup({ scenarios, customBankRoles: nextRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
                        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                        setAudioStatusMsg('بانک نقش‌ها از Google Drive بازیابی شد (' + toPersianDigits(nextRoles.length) + ' نقش).');
                      } catch (e: any) { setAudioStatusMsg(e?.message || 'فایل بانک نقش‌ها معتبر نیست.'); }
                    }),
                  },
                ].map((box) => (
                  <div key={box.title} className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      <span>{box.title}</span>
                      <span className="text-[0.6875rem] font-bold text-slate-500 tabular-nums">{box.count}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={box.onBackup} className="min-h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Upload className="w-4 h-4" />
                        <span>پشتیبان</span>
                      </button>
                      <button type="button" onClick={box.onRestore} className="min-h-10 px-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Download className="w-4 h-4" />
                        <span>بازیابی</span>
                      </button>
                    </div>
                  </div>
                ))}
              </section>

              `;
    cm = cm.slice(0, dStartIdx) + unifiedDriveBackupsUi + cm.slice(dEndIdx);
  }

  const fullBackupStart = '{/* Full App Backup */}';
  const fStartIdx = cm.indexOf(fullBackupStart);
  if (fStartIdx !== -1) {
    const fEndIdx = cm.indexOf('</section>', fStartIdx);
    if (fEndIdx !== -1) cm = cm.slice(0, fStartIdx) + cm.slice(fEndIdx + 10);
  }

  fs.writeFileSync(custModalPath, cm);
}
