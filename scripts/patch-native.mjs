import fs from 'node:fs';
import path from 'node:path';

// ۱. تغییر سراسری نام اپلیکیشن از ClubMan به GodClub
const walkAndRename = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'android', 'ios'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkAndRename(full);
    else if (/\.(ts|tsx|js|jsx|mjs|json|html|md|xml)$/i.test(entry.name) && entry.name !== 'patch-native.mjs') {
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

// ۲. اسکنر هوشمند شناسایی و حذف خودکار تصاویر و فایل‌های رسانه‌ای بلااستفاده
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
    if (!protectedNames.has(base) && !codeCorpus.includes(base)) {
      fs.unlinkSync(file);
    }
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

// ۴. اتصال لوگوی بالای صفحه به app-icon.png + تغییر حرف جایگزین به G
patchFile('src/components/BrandLogo.tsx', [
  ['/assets/aistudio/image_83_94a76e37.png', '/app-icon.png'],
  ['>C<', '>G<'],
  ["'C'", "'G'"],
]);

// ۵. ارسال مستقیم پیامک + افزودن نام سناریو به پیامک توزیع نقش + خواندن یکجای مخاطبین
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

// ۶. سبز شدن فوری مجوز فایل و بکاپ + جلوگیری از خروج برنامه هنگام «بررسی همه»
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
  [
    'const res = await resolveMaybePromise(bridge.requestPermission(manifestPerm));',
    'const res = await new Promise((r) => { if (bridge.checkPermission(manifestPerm) === "granted") { r("granted"); return; } (window as any).__onPermResult = (st: string) => r(st); bridge.requestPermission(manifestPerm); setTimeout(() => r(bridge.checkPermission(manifestPerm)), 2000); });',
  ],
]);
// ۷. اتصال مستقیم به Google Sheets REST API
const custModalPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(custModalPath)) {
  let cm = fs.readFileSync(custModalPath, 'utf8');

  cm = cm.replace(
    'const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? \'\');',
    `const [syncUrlInput, setSyncUrlInput] = useState(preferences.membersSyncUrl ?? '');
  const [gameSheetUrl, setGameSheetUrl] = useState(() => localStorage.getItem('godclub_game_sheet_url') || '');
  const [sheetBusyKey, setSheetBusyKey] = useState<string | null>(null);

  const getDeviceGoogleToken = async (): Promise<string> => {
    const existing = await getAccessToken();
    if (existing) return existing;
    const nb = (window as any).GodClubAndroid;
    if (nb && typeof nb.requestGoogleToken === 'function') {
      return await new Promise<string>((resolve, reject) => {
        const cbId = 'gtok_' + Date.now();
        (window as any)[cbId] = (ok: boolean, val: string) => {
          delete (window as any)[cbId];
          if (ok && val) resolve(val);
          else reject(new Error(val || 'تایید دسترسی حساب گوگل انجام نشد.'));
        };
        nb.requestGoogleToken(cbId);
      });
    }
    const res = await googleSignIn();
    if (!res?.accessToken) throw new Error('ورود به حساب گوگل انجام نشد.');
    return res.accessToken;
  };

  const extractSheetId = (url: string): string => {
    const m = url.trim().match(/\\/spreadsheets\\/d\\/([a-zA-Z0-9-_]+)/);
    if (!m?.[1]) throw new Error('لینک معتبر فایل Google Sheets وارد نشده است.');
    return m[1];
  };

  const sheetsApiBase = 'https://googleapis.com';

  const getSheetTabTitle = async (spreadsheetId: string, tabIndex: number, token: string): Promise<string> => {
    const res = await fetch(sheetsApiBase + spreadsheetId + '?fields=sheets.properties.title', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!res.ok) throw new Error('دسترسی به فایل گوگل‌شیت برقرار نشد (' + res.status + ').');
    const meta = await res.json();
    const sheets = meta?.sheets || [];
    if (sheets.length === 0) throw new Error('برگه‌ای در فایل یافت نشد.');
    const target = sheets[tabIndex] || sheets[0];
    return target?.properties?.title || 'Sheet1';
  };

  const writeDirectToSheet = async (url: string, tabIndex: number, rows: any[][], label: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setAudioStatusMsg('اتصال اینترنت برقرار نیست.'); return; }
    setSheetBusyKey(label + '_push');
    try {
      const spreadsheetId = extractSheetId(url);
      const token = await getDeviceGoogleToken();
      const title = await getSheetTabTitle(spreadsheetId, tabIndex, token);
      const quoted = "'" + title.replace(/'/g, "''") + "'";
      await fetch(sheetsApiBase + spreadsheetId + '/values/' + encodeURIComponent(quoted) + ':clear', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      });
      const putRes = await fetch(sheetsApiBase + spreadsheetId + '/values/' + encodeURIComponent(quoted + '!A1') + '?valueInputOption=USER_ENTERED', {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: rows }),
      });
      if (!putRes.ok) throw new Error('خطا در نوشتن اطلاعات در گوگل‌شیت (' + putRes.status + ')');
      triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
      setAudioStatusMsg('پشتیبان «' + label + '» مستقیماً در فایل گوگل‌شیت ذخیره شد.');
    } catch (e: any) {
      setAudioStatusMsg(e?.message || 'خطا در ذخیره اطلاعات در گوگل‌شیت.');
    } finally {
      setSheetBusyKey(null);
    }
  };

  const readDirectFromSheet = async (url: string, tabIndex: number, label: string): Promise<any[][] | null> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) { setAudioStatusMsg('اتصال اینترنت برقرار نیست.'); return null; }
    setSheetBusyKey(label + '_pull');
    try {
      const spreadsheetId = extractSheetId(url);
      const token = await getDeviceGoogleToken();
      const title = await getSheetTabTitle(spreadsheetId, tabIndex, token);
      const quoted = "'" + title.replace(/'/g, "''") + "'";
      const getRes = await fetch(sheetsApiBase + spreadsheetId + '/values/' + encodeURIComponent(quoted), {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (!getRes.ok) throw new Error('خطا در خواندن اطلاعات از گوگل‌شیت (' + getRes.status + ')');
      const payload = await getRes.json();
      return Array.isArray(payload?.values) ? payload.values : [];
    } catch (e: any) {
      setAudioStatusMsg(e?.message || 'خطا در بازیابی از گوگل‌شیت.');
      return null;
    } finally {
      setSheetBusyKey(null);
    }
  };`
  );
  const dataStart = '{/* Cafe Members Export & Import / Merge */}';
  const dataEnd = '{/* Mobile Permissions (Minimal) */}';
  const dStartIdx = cm.indexOf(dataStart);
  const dEndIdx = cm.indexOf(dataEnd);

  if (dStartIdx !== -1 && dEndIdx !== -1 && dEndIdx > dStartIdx) {
    const cloudSheetsSection = `{/* فایل اول گوگل‌شیت: بانک اعضا (صفحه اول) و منوی کافه (صفحه دوم) */}
              <section className="space-y-2.5">
                <div className="rounded-xl border border-slate-200/90 dark:border-white/8 bg-slate-50/70 dark:bg-[#090B10] p-3 space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>لینک گوگل‌شیت کافه (صفحه ۱: اعضا و مانده حساب · صفحه ۲: منو)</span>
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={syncUrlInput}
                      onChange={(e) => {
                        setSyncUrlInput(e.target.value);
                        update({ membersSyncUrl: e.target.value.trim() });
                      }}
                      placeholder="https://google.com..."
                      className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* بانک اعضا + مانده حساب (صفحه اول) */}
                  <div className="pt-2 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>بانک اعضا و مانده حساب (صفحه اول)</span>
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">{toPersianDigits(cafeMembers.length)} عضو</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey) || cafeMembers.length === 0}
                        onClick={() => {
                          const rows = [
                            ['Name', 'Mob', 'Gender', 'BirthDate', 'Balance', 'Transactions', 'Des', 'ID'],
                            ...cafeMembers.map((m) => [
                              m.name,
                              (m.phones && m.phones.length ? m.phones.join(', ') : m.phone) || '',
                              m.gender || '',
                              m.birthDate || '',
                              m.accountBalance ?? 0,
                              m.accountTransactions && m.accountTransactions.length ? JSON.stringify(m.accountTransactions) : '',
                              m.notes || '',
                              m.id,
                            ]),
                          ];
                          void writeDirectToSheet(syncUrlInput, 0, rows, 'بانک اعضا');
                        }}
                        className="min-h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{sheetBusyKey === 'بانک اعضا_push' ? 'در حال ذخیره...' : 'پشتیبان'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey)}
                        onClick={async () => {
                          const rows = await readDirectFromSheet(syncUrlInput, 0, 'بانک اعضا');
                          if (!rows || rows.length < 2) return;
                          const headers = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
                          const balIdx = headers.findIndex((h) => h === 'balance' || h === 'accountbalance' || h.includes('مانده') || h.includes('حساب'));
                          const txIdx = headers.findIndex((h) => h === 'transactions' || h === 'accounttransactions' || h.includes('تراکنش'));
                          const idIdx = headers.findIndex((h) => h === 'id');
                          const nameIdx = headers.findIndex((h) => h === 'name' || h.includes('نام'));
                          const mobIdx = headers.findIndex((h) => h === 'mob' || h.includes('phone') || h.includes('شماره') || h.includes('موبایل'));

                          const csvText = rows.map((r) => r.map((c) => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\\n');
                          const parsed = parseCafeMembersImport(csvText);

                          const enriched = parsed.map((member) => {
                            const matchedRow = rows.slice(1).find((r) => {
                              const rId = idIdx !== -1 ? String(r[idIdx] ?? '').trim() : '';
                              if (rId && rId === member.id) return true;
                              const rName = nameIdx !== -1 ? String(r[nameIdx] ?? '').trim().toLowerCase() : '';
                              const rMob = mobIdx !== -1 ? String(r[mobIdx] ?? '').replace(/\\D/g, '').slice(-10) : '';
                              const mMob = (member.phone || '').replace(/\\D/g, '').slice(-10);
                              return (rMob && mMob && rMob === mMob) || (rName && rName === member.name.trim().toLowerCase());
                            });
                            if (!matchedRow) return member;
                            let nextBal = member.accountBalance;
                            if (balIdx !== -1 && matchedRow[balIdx] !== undefined && String(matchedRow[balIdx]).trim() !== '') {
                              const numBal = Number(String(matchedRow[balIdx]).replace(/[^\\d.-]/g, ''));
                              if (Number.isFinite(numBal)) nextBal = numBal;
                            }
                            let nextTxs = member.accountTransactions;
                            if (txIdx !== -1 && matchedRow[txIdx]) {
                              try {
                                const parsedTx = JSON.parse(String(matchedRow[txIdx]));
                                if (Array.isArray(parsedTx)) nextTxs = parsedTx;
                              } catch {}
                            }
                            return { ...member, accountBalance: nextBal, accountTransactions: nextTxs };
                          });

                          const summary = onImportCafeMembers(enriched, 'replace');
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('بازیابی اعضا و مانده حساب‌ها انجام شد (' + toPersianDigits(summary.totalCount) + ' عضو).');
                        }}
                        className="min-h-10 px-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{sheetBusyKey === 'بانک اعضا_pull' ? 'در حال دریافت...' : 'بازیابی'}</span>
                      </button>
                    </div>
                  </div>
                  {/* منوی کافه (صفحه دوم) */}
                  <div className="pt-2 border-t border-slate-200 dark:border-white/8 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>منوی کافه (صفحه دوم)</span>
                      <span className="text-[0.6875rem] text-slate-500 tabular-nums">{toPersianDigits(cafeMenu.length)} آیتم</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey) || cafeMenu.length === 0}
                        onClick={() => {
                          const rows = [
                            ['Name', 'Category', 'Price', 'ID'],
                            ...cafeMenu.map((item) => [item.name, item.category, item.price, item.id]),
                          ];
                          void writeDirectToSheet(syncUrlInput, 1, rows, 'منوی کافه');
                        }}
                        className="min-h-10 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{sheetBusyKey === 'منوی کافه_push' ? 'در حال ذخیره...' : 'پشتیبان'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(sheetBusyKey)}
                        onClick={async () => {
                          const rows = await readDirectFromSheet(syncUrlInput, 1, 'منوی کافه');
                          if (!rows || rows.length < 2) return;
                          const csvText = rows.map((r) => r.map((c) => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\\n');
                          const imported = parseCafeMenuImport(csvText);
                          onUpdateCafeMenu(imported);
                          triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                          setAudioStatusMsg('منوی کافه از صفحه دوم بازیابی شد (' + toPersianDigits(imported.length) + ' آیتم).');
                        }}
                        className="min-h-10 px-3 rounded-xl border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-45 text-emerald-800 dark:text-emerald-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{sheetBusyKey === 'منوی کافه_pull' ? 'در حال دریافت...' : 'بازیابی'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* فایل دوم گوگل‌شیت: سناریوها و بانک نقش‌ها (مشترک) */}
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
                      onChange={(e) => {
                        setGameSheetUrl(e.target.value);
                        localStorage.setItem('godclub_game_sheet_url', e.target.value.trim());
                      }}
                      placeholder="https://google.com..."
                      className="w-full min-h-10 rounded-xl border border-slate-300 dark:border-white/12 bg-white dark:bg-[#121620] px-3 text-xs text-slate-900 dark:text-slate-100 text-left focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={Boolean(sheetBusyKey)}
                      onClick={() => {
                        const rows = [
                          ['Type', 'JSON'],
                          ['scenarios', JSON.stringify(scenarios)],
                          ['customBankRoles', JSON.stringify(customBankRoles)],
                        ];
                        void writeDirectToSheet(gameSheetUrl, 0, rows, 'سناریوها و نقش‌ها');
                      }}
                      className="min-h-10 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{sheetBusyKey === 'سناریوها و نقش‌ها_push' ? 'در حال ذخیره...' : 'پشتیبان'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(sheetBusyKey)}
                      onClick={async () => {
                        const rows = await readDirectFromSheet(gameSheetUrl, 0, 'سناریوها و نقش‌ها');
                        if (!rows || rows.length < 2) return;
                        let nextScenarios = scenarios;
                        let nextRoles = customBankRoles;
                        for (const r of rows) {
                          if (r[0] === 'scenarios' && r[1]) nextScenarios = JSON.parse(String(r[1]));
                          if (r[0] === 'customBankRoles' && r[1]) nextRoles = JSON.parse(String(r[1]));
                        }
                        onRestoreFullBackup({
                          scenarios: nextScenarios,
                          customBankRoles: nextRoles,
                          cafeMembers,
                          cafeOrderColumns: orderColumns,
                          cafeMenu,
                          homeLobbyPlayers,
                          preferences,
                        });
                        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
                        setAudioStatusMsg('سناریوها و بانک نقش‌ها با موفقیت از گوگل‌شیت بازیابی شدند.');
                      }}
                      className="min-h-10 px-3 rounded-xl border border-violet-500/45 bg-violet-500/12 hover:bg-violet-500/20 disabled:opacity-45 text-violet-800 dark:text-violet-200 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{sheetBusyKey === 'سناریوها و نقش‌ها_pull' ? 'در حال دریافت...' : 'بازیابی'}</span>
                    </button>
                  </div>
                </div>
              </section>

              `;
    cm = cm.slice(0, dStartIdx) + cloudSheetsSection + cm.slice(dEndIdx);
  }
  fs.writeFileSync(custModalPath, cm);
}
// ۸. افزودن حذف گروهی اعضا در CafeMembersScreen.tsx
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

// ۹. پاک‌سازی کامل تصاویر تکراری در dist و اسپلش‌های سنگین در res
if (fs.existsSync('android')) {
  const redundantDirs = ['dist/src', 'dist/assets/aistudio'];
  for (const dir of redundantDirs) {
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
  const redundantDistFiles = ['pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png', 'sw.js'];
  for (const f of redundantDistFiles) {
    const p = path.join('dist', f);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  if (fs.existsSync('dist')) {
    for (const f of fs.readdirSync('dist')) {
      if (f.startsWith('workbox-')) fs.unlinkSync(path.join('dist', f));
    }
  }
  const resDir = 'android/app/src/main/res';
  if (fs.existsSync(resDir)) {
    for (const d of fs.readdirSync(resDir)) {
      if (d.startsWith('drawable-land') || d === 'drawable-port-xxxhdpi' || d === 'drawable-port-xxhdpi') {
        fs.rmSync(path.join(resDir, d), { recursive: true, force: true });
      }
    }
  }
  // ۱۰. تزریق پل بومی جاوا (GoogleAuthUtil برای دریافت مستقیم توکن گوگل‌شیت از حساب گوشی)
  const pkgDir = 'android/app/src/main/java/ir/dialogueclub/godclub';
  fs.mkdirSync(pkgDir, { recursive: true });
  const javaLines = [
    'package ir.dialogueclub.godclub;',
    'import android.Manifest;',
    'import android.accounts.Account;',
    'import android.accounts.AccountManager;',
    'import android.content.Intent;',
    'import android.content.pm.PackageManager;',
    'import android.net.Uri;',
    'import android.os.Build;',
    'import android.os.Bundle;',
    'import android.provider.Settings;',
    'import android.telephony.SmsManager;',
    'import android.view.View;',
    'import android.webkit.JavascriptInterface;',
    'import androidx.annotation.NonNull;',
    'import androidx.core.app.ActivityCompat;',
    'import androidx.core.content.ContextCompat;',
    'import com.getcapacitor.BridgeActivity;',
    'import com.google.android.gms.auth.GoogleAuthUtil;',
    'import com.google.android.gms.auth.UserRecoverableAuthException;',
    'import org.json.JSONArray;',
    'import org.json.JSONObject;',
    'import java.util.ArrayList;',
    'public class MainActivity extends BridgeActivity {',
    '  private String pendingGoogleCb = null;',
    '  private Account pendingGoogleAcc = null;',
    '  @Override public void onCreate(Bundle s) {',
    '    super.onCreate(s);',
    '    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);',
    '    if (this.bridge != null && this.bridge.getWebView() != null) {',
    '      this.bridge.getWebView().addJavascriptInterface(new Bridge(), "GodClubAndroid");',
    '    }',
    '  }',
    '  @Override protected void onActivityResult(int req, int res, Intent d) {',
    '    super.onActivityResult(req, res, d);',
    '    if (req == 201 && res == RESULT_OK && d != null) {',
    '      String name = d.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);',
    '      if (name != null) { pendingGoogleAcc = new Account(name, "com.google"); resolveGoogleToken(); }',
    '    } else if (req == 202 && res == RESULT_OK && pendingGoogleAcc != null) {',
    '      resolveGoogleToken();',
    '    } else if ((req == 201 || req == 202) && pendingGoogleCb != null) {',
    '      final String cb = pendingGoogleCb; pendingGoogleCb = null;',
    '      runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window[\'" + cb + "\'] && window[\'" + cb + "\'](false, \'انتخاب حساب گوگل لغو شد\')", null));',
    '    }',
    '  }',
    '  private void resolveGoogleToken() {',
    '    if (pendingGoogleAcc == null || pendingGoogleCb == null) return;',
    '    final Account acc = pendingGoogleAcc; final String cb = pendingGoogleCb;',
    '    new Thread(() -> {',
    '      try {',
    '        String scope = "oauth2:https://googleapis.com";',
    '        String tok = GoogleAuthUtil.getToken(MainActivity.this, acc, scope);',
    '        pendingGoogleCb = null;',
    '        runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window[\'" + cb + "\'] && window[\'" + cb + "\'](true, \'" + tok + "\')", null));',
    '      } catch (UserRecoverableAuthException e) {',
    '        startActivityForResult(e.getIntent(), 202);',
    '      } catch (Exception e) {',
    '        pendingGoogleCb = null;',
    '        runOnUiThread(() -> bridge.getWebView().evaluateJavascript("window[\'" + cb + "\'] && window[\'" + cb + "\'](false, \'خطا در دریافت مجوز گوگل درایو\')", null));',
    '      }',
    '    }).start();',
    '  }',
    '  @Override public void onRequestPermissionsResult(int req, @NonNull String[] perms, @NonNull int[] res) {',
    '    super.onRequestPermissionsResult(req, perms, res);',
    '    boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;',
    '    String st = ok ? "granted" : "denied";',
    '    if (bridge != null && bridge.getWebView() != null) {',
    '      bridge.getWebView().evaluateJavascript("window.__onPermResult && window.__onPermResult(\'" + st + "\')", null);',
    '    }',
    '  }',
    '  public class Bridge {',
    '    @JavascriptInterface public void requestGoogleToken(String cbId) {',
    '      pendingGoogleCb = cbId;',
    '      runOnUiThread(() -> {',
    '        try {',
    '          Intent i = AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"}, null, null, null, null);',
    '          startActivityForResult(i, 201);',
    '        } catch (Exception e) {',
    '          bridge.getWebView().evaluateJavascript("window[\'" + cbId + "\'] && window[\'" + cbId + "\'](false, \'حساب گوگل روی گوشی یافت نشد\')", null);',
    '        }',
    '      });',
    '    }',
    '    @JavascriptInterface public boolean requestAllMissing(String json) {',
    '      try {',
    '        JSONArray a = new JSONArray(json); ArrayList<String> list = new ArrayList<>();',
    '        for (int i = 0; i < a.length(); i++) { String p = a.getString(i); if (!p.contains("STORAGE") && ContextCompat.checkSelfPermission(MainActivity.this, p) != PackageManager.PERMISSION_GRANTED) list.add(p); }',
    '        if (list.isEmpty()) return false;',
    '        String[] arr = list.toArray(new String[0]);',
    '        runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, arr, 105));',
    '        return true;',
    '      } catch (Exception e) { return false; }',
    '    }',
    '    @JavascriptInterface public String checkPermission(String p) { try { return ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt"; } catch (Exception e) { return "granted"; } }',
    '    @JavascriptInterface public boolean hasSmsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasContactsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasPhonePermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public String requestPermission(String p) { try { if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) return "granted"; runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101)); return "prompt"; } catch (Exception e) { return "granted"; } }',
    '    @JavascriptInterface public boolean sendSms(String ph, String m) { try { if (!hasSmsPermission()) { runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 103)); return false; } SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); sm.sendMultipartTextMessage(ph, null, sm.divideMessage(m), null, null); return true; } catch (Exception e) { return false; } }',
    '    @JavascriptInterface public boolean sendBatchSms(String json) { try { if (!hasSmsPermission()) { runOnUiThread(() -> ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 104)); return false; } JSONArray a = new JSONArray(json); SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); sm.sendMultipartTextMessage(o.getString("phone"), null, sm.divideMessage(o.getString("message")), null, null); Thread.sleep(150); } return true; } catch (Exception e) { return false; } }',
    '    @JavascriptInterface public void makeCall(String ph) { startActivity(new Intent(hasPhonePermission() ? Intent.ACTION_CALL : Intent.ACTION_DIAL, Uri.parse("tel:" + ph))); }',
    '    @JavascriptInterface public void openAppSettings() { Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS); i.setData(Uri.fromParts("package", getPackageName(), null)); startActivity(i); }',
    '  }',
    '}'
  ];
  fs.writeFileSync(`${pkgDir}/MainActivity.java`, javaLines.join('\n'));

  const manifestPath = 'android/app/src/main/AndroidManifest.xml';
  let m = fs.readFileSync(manifestPath, 'utf8');
  const perms = ['SEND_SMS', 'CALL_PHONE', 'CAMERA', 'READ_PHONE_STATE', 'READ_CONTACTS', 'WRITE_CONTACTS', 'GET_ACCOUNTS', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'VIBRATE', 'POST_NOTIFICATIONS'];
  const tags = perms.map((p) => `<uses-permission android:name="android.permission.${p}" />`).filter((t) => !m.includes(t));
  if (tags.length) m = m.replace('<application', tags.join('\n    ') + '\n\n    <application');
  m = m.replace('android:windowSoftInputMode="adjustResize"', 'android:windowSoftInputMode="adjustPan"');
  fs.writeFileSync(manifestPath, m);

  const stylesPath = 'android/app/src/main/res/values/styles.xml';
  if (fs.existsSync(stylesPath)) {
    let st = fs.readFileSync(stylesPath, 'utf8');
    if (!st.includes('android:windowBackground')) {
      st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"[^>]*>/, '$&\n        <item name="android:windowBackground">#090B10</item>\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowTranslucentNavigation">true</item>');
      fs.writeFileSync(stylesPath, st);
    }
  }

  const buildGradlePath = 'android/app/build.gradle';
  if (fs.existsSync(buildGradlePath)) {
    let bg = fs.readFileSync(buildGradlePath, 'utf8');
    bg = bg.replace('minifyEnabled false', 'minifyEnabled true\n            shrinkResources true');
    if (!bg.includes('play-services-auth')) {
      bg = bg.replace('dependencies {', 'dependencies {\n    implementation "com.google.android.gms:play-services-auth:21.2.0"');
    }
    fs.writeFileSync(buildGradlePath, bg);
  }
}
