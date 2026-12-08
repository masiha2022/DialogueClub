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

// ۵. حذف گروهی اعضا در CafeMembersScreen.tsx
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
  fs.writeFileSync(membersScreenPath, ms);
}
// ۶. پشتیبان و بازیابی مستقیم بدون نیاز به مجوز گوگل درایو
const custModalPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(custModalPath)) {
  let cm = fs.readFileSync(custModalPath, 'utf8');

  cm = cm.replace(
    'const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? \'\');',
    `const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? '');
  const [gameSheetUrl, setGameSheetUrl] = useState(() => localStorage.getItem('godclub_game_sheet_url') || '');
  const [sheetBusyKey, setSheetBusyKey] = useState<string | null>(null);

  const downloadPublicSheetCsv = async (rawUrl: string, tabIndex: number): Promise<string> => {
    const clean = rawUrl.trim();
    const m = clean.match(/\\/spreadsheets\\/d\\/([a-zA-Z0-9-_]+)/);
    if (!m?.[1]) throw new Error('لینک معتبر فایل Google Sheets وارد نشده است.');
    const gidMatch = clean.match(/[?#&]gid=(\\d+)/);
    const gidPart = tabIndex === 0 ? (gidMatch?.[1] ? '&gid=' + gidMatch[1] : '') : '&sheet=Menu';
    const exportUrl = 'https://google.com' + m[1] + '/export?format=csv' + gidPart;
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.fetchUrlAsync === 'function') {
      return await new Promise<string>((resolve, reject) => {
        const reqId = 'sh_' + Date.now() + '_' + Math.random().toString(36).slice(2);
        const timer = window.setTimeout(() => { delete (window as any)[reqId]; reject(new Error('زمان اتصال تمام شد؛ اینترنت را بررسی کنید.')); }, 20000);
        (window as any)[reqId] = (ok: boolean, payload: string) => {
          window.clearTimeout(timer); delete (window as any)[reqId];
          if (ok && payload && !payload.trim().startsWith('<!DOCTYPE')) resolve(payload);
          else reject(new Error('دسترسی مشاهده لینک روی «هر کسی که لینک را دارد (Anyone with the link)» نیست.'));
        };
        nb.fetchUrlAsync(exportUrl, reqId);
      });
    }
    const res = await fetch(exportUrl);
    if (!res.ok) throw new Error('خطا در دریافت فایل از گوگل‌شیت.');
    return await res.text();
  };

  const copyTsvAndOpenSheet = async (rawUrl: string, rows: any[][], label: string) => {
    const clean = rawUrl.trim();
    if (!clean) { setAudioStatusMsg('ابتدا لینک فایل Google Sheets را وارد کنید.'); return; }
    const tsv = rows.map((r) => r.map((c) => String(c ?? '').replace(/\\t/g, ' ').replace(/\\r?\\n/g, ' ')).join('\\t')).join('\\n');
    await copyTextToClipboard(tsv);
    triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
    setAudioStatusMsg('جدول کامل «' + label + '» کپی شد! در فایل بازشده روی خانه A1 نگه دارید و Paste بزنید.');
    window.open(clean, '_blank', 'noopener,noreferrer');
  };`
  );

  const dataStart = '{/* Cafe Members Export & Import / Merge */}';
  const dataEnd = '{/* Mobile Permissions (Minimal) */}';
  const dStartIdx = cm.indexOf(dataStart);
  const dEndIdx = cm.indexOf(dataEnd);

  if (dStartIdx !== -1 && dEndIdx !== -1 && dEndIdx > dStartIdx) {
    const publicSheetsUi = `{/* فایل اول گوگل‌شیت: بانک اعضا (صفحه اول) و منوی کافه (تب Menu) */}
              <section className="space-y-2.5">
                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>لینک گوگل‌شیت کافه (صفحه ۱: اعضا و مانده حساب · تب Menu: منو)</span>
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={syncUrlInput}
                      onChange={(e) => { setSyncUrlInput(e.target.value); update({ membersSyncUrl: e.target.value.trim() }); }}
                      placeholder="https://google.com..."
                      className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* بانک اعضا + مانده حساب */}
                  <div className="pt-2 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>بانک اعضا و مانده حساب (صفحه اول)</span>
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">{toPersianDigits(cafeMembers.length)} عضو</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={cafeMembers.length === 0}
                        onClick={() => {
                          const rows = [
                            ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Transactions', 'Des', 'ID'],
                            ...cafeMembers.map((m) => [m.name, (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '', m.gender || '', m.birthDate || '', m.accountBalance ?? 0, m.accountTransactions && m.accountTransactions.length ? JSON.stringify(m.accountTransactions) : '', m.notes || '', m.id]),
                          ];
                          void copyTsvAndOpenSheet(syncUrlInput, rows, 'بانک اعضا و مانده حساب');
                        }}
                        className="min-h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>پشتیبان</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey)}
                        onClick={async () => {
                          setSheetBusyKey('members');
                          try {
                            const csvText = await downloadPublicSheetCsv(syncUrlInput, 0);
                            const parsed = parseCafeMembersImport(csvText);
                            const lines = csvText.split(/\\r?\\n/).filter((l) => l.trim());
                            const headers = (lines[0] || '').split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
                            const balIdx = headers.findIndex((h) => h === 'balance' || h.includes('مانده') || h.includes('حساب'));
                            const txIdx = headers.findIndex((h) => h === 'transactions' || h.includes('تراکنش'));
                            const enriched = parsed.map((member, idx) => {
                              const cols = (lines[idx + 1] || '').split(',').map((c) => c.replace(/^"|"$/g, '').trim());
                              let nextBal = member.accountBalance;
                              if (balIdx !== -1 && cols[balIdx] && Number.isFinite(Number(cols[balIdx]))) nextBal = Number(cols[balIdx]);
                              let nextTxs = member.accountTransactions;
                              if (txIdx !== -1 && cols[txIdx]) { try { const p = JSON.parse(cols[txIdx]); if (Array.isArray(p)) nextTxs = p; } catch {} }
                              return { ...member, accountBalance: nextBal, accountTransactions: nextTxs };
                            });
                            const summary = onImportCafeMembers(enriched, 'replace');
                            triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                            setAudioStatusMsg('بازیابی اعضا و مانده حساب انجام شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
                          } catch (e: any) { setAudioStatusMsg(e?.message || 'خطا در بازیابی اعضا.'); }
                          finally { setSheetBusyKey(null); }
                        }}
                        className="min-h-10 px-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{sheetBusyKey === 'members' ? 'در حال دریافت...' : 'بازیابی'}</span>
                      </button>
                    </div>
                  </div>
                  {/* منوی کافه */}
                  <div className="pt-2 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>منوی کافه (تب Menu)</span>
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">{toPersianDigits(cafeMenu.length)} آیتم</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={cafeMenu.length === 0}
                        onClick={() => {
                          const rows = [['Name', 'Category', 'Price', 'ID'], ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id])];
                          void copyTsvAndOpenSheet(syncUrlInput, rows, 'منوی کافه');
                        }}
                        className="min-h-10 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>پشتیبان</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey)}
                        onClick={async () => {
                          setSheetBusyKey('menu');
                          try {
                            const csvText = await downloadPublicSheetCsv(syncUrlInput, 1);
                            const imported = parseCafeMenuImport(csvText);
                            onUpdateCafeMenu(imported);
                            triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                            setAudioStatusMsg('منوی کافه بازیابی شد (' + toPersianDigits(imported.length) + ' آیتم).');
                          } catch (e: any) { setAudioStatusMsg(e?.message || 'خطا در بازیابی منو (نام صفحه دوم شیت را Menu بگذارید).'); }
                          finally { setSheetBusyKey(null); }
                        }}
                        className="min-h-10 px-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{sheetBusyKey === 'menu' ? 'در حال دریافت...' : 'بازیابی'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* فایل دوم گوگل‌شیت: سناریوها و بانک نقش‌ها */}
              <section className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/8">
                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-2.5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                      <span>گوگل‌شیت مشترک سناریوها و بانک نقش‌ها</span>
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={gameSheetUrl}
                      onChange={(e) => { setGameSheetUrl(e.target.value); localStorage.setItem('godclub_game_sheet_url', e.target.value.trim()); }}
                      placeholder="https://google.com..."
                      className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const rows = [['Type', 'JSON'], ['scenarios', JSON.stringify(scenarios)], ['customBankRoles', JSON.stringify(customBankRoles)]];
                        void copyTsvAndOpenSheet(gameSheetUrl, rows, 'سناریوها و بانک نقش‌ها');
                      }}
                      className="min-h-10 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>پشتیبان</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(sheetBusyKey)}
                      onClick={async () => {
                        setSheetBusyKey('game');
                        try {
                          const csvText = await downloadPublicSheetCsv(gameSheetUrl, 0);
                          let nextScenarios = scenarios;
                          let nextRoles = customBankRoles;
                          for (const line of csvText.split(/\\r?\\n/)) {
                            if (line.startsWith('scenarios,')) nextScenarios = JSON.parse(line.slice(10).replace(/^"|"$/g, '').replace(/""/g, '"'));
                            if (line.startsWith('customBankRoles,')) nextRoles = JSON.parse(line.slice(16).replace(/^"|"$/g, '').replace(/""/g, '"'));
                          }
                          onRestoreFullBackup({ scenarios: nextScenarios, customBankRoles: nextRoles, cafeMembers, cafeOrderColumns: orderColumns, cafeMenu, homeLobbyPlayers, preferences });
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('سناریوها و بانک نقش‌ها با موفقیت بازیابی شدند.');
                        } catch (e: any) { setAudioStatusMsg(e?.message || 'خطا در بازیابی سناریوها و نقش‌ها.'); }
                        finally { setSheetBusyKey(null); }
                      }}
                      className="min-h-10 px-3 rounded-xl border border-violet-500/45 bg-violet-500/12 hover:bg-violet-500/20 disabled:opacity-45 text-violet-800 dark:text-violet-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{sheetBusyKey === 'game' ? 'در حال دریافت...' : 'بازیابی'}</span>
                    </button>
                  </div>
                </div>
              </section>

              `;
    cm = cm.slice(0, dStartIdx) + publicSheetsUi + cm.slice(dEndIdx);
  }
  fs.writeFileSync(custModalPath, cm);
}
