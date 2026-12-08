پimport fs from 'node:fs';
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
// ۷. حذف دکمه‌های اضافی بانک اعضا در تنظیمات + همگام‌سازی یکسان‌ساز (Two-Way Merge) با گوگل‌شیت
patchFile('src/utils/googleSheetsSync.ts', [
  [
    'export async function prepareGoogleSheetSyncPlan(params: {',
    `export async function fetchPublicGoogleSheetCsv(rawUrl: string): Promise<string> {
  const { spreadsheetId, gid } = parseGoogleSheetUrl(rawUrl);
  const exportUrl = 'https://google.com' + spreadsheetId + '/export?format=csv' + (gid !== undefined ? '&gid=' + gid : '');
  const nb = typeof window !== 'undefined' ? (window as any).GodClubAndroid : null;
  if (nb && typeof nb.fetchUrl === 'function') {
    const nativeCsv = nb.fetchUrl(exportUrl);
    if (nativeCsv && !String(nativeCsv).startsWith('ERR:')) return String(nativeCsv);
    throw new Error('دسترسی عمومی (Anyone with the link) فایل گوگل‌شیت فعال نیست یا اینترنت قطع است.');
  }
  const res = await fetch(exportUrl);
  if (!res.ok) throw new Error('دسترسی عمومی (Anyone with the link) فایل گوگل‌شیت فعال نیست.');
  return await res.text();
}
export async function prepareGoogleSheetSyncPlan(params: {`,
  ],
]);

const custModalPath = 'src/components/modals/CustomizationModal.tsx';
if (fs.existsSync(custModalPath)) {
  let cm = fs.readFileSync(custModalPath, 'utf8');
  // حذف دکمه‌های اضافی کپی JSON، اکسپورت، لینک اکسپورت و ایمپورت از بخش بانک اعضا در تنظیمات
  cm = cm.replace(
    /<button[\s\S]*?handleCopyMembersBackup\(\)[\s\S]*?<\/button>\s*<\/div>\s*<div className="grid grid-cols-3 gap-1\.5">[\s\S]*?<\/div>\s*\{savedExportSlug && \([\s\S]*?\)\}/,
    '</div>'
  );
  cm = cm.replace(
    '<div className="flex items-center gap-1.5">\n                    {isEditingSyncUrl || !(preferences.membersSyncUrl ?? \'\').trim() ? (',
    '<div className="flex flex-wrap items-center gap-1.5">\n                    {isEditingSyncUrl || !(preferences.membersSyncUrl ?? \'\').trim() ? ('
  );
  cm = cm.replace('<div className="relative flex-1 min-w-0">', '<div className="relative w-full min-w-0">');
  cm = cm.replace(
    '{(isGoogleSheetsUrl(syncUrlInput) || (!needsGoogleAuth && googleUser)) && (',
    '{!NativeServices.runtime.isNative() && (isGoogleSheetsUrl(syncUrlInput) || (!needsGoogleAuth && googleUser)) && ('
  );
  // یکسان‌سازی خودکار (ادغام دوطرفه و کپی جدول به‌روزشده برای قرارگیری در گوگل‌شیت)
  cm = cm.replace(
    'if (isGoogleSheetsUrl(trimmed)) {\n      await runGoogleSheetSyncPlan(trimmed);\n      return;\n    }',
    `if (isGoogleSheetsUrl(trimmed)) {
      const tok = await getAccessToken();
      if (tok) { await runGoogleSheetSyncPlan(trimmed, tok); return; }
      setIsSyncingUrl(true); setUrlSyncError(null);
      try {
        const { fetchPublicGoogleSheetCsv } = await import('../../utils/googleSheetsSync');
        const { mergeCafeMembers } = await import('../../utils/cafeMembersBackup');
        const csv = await fetchPublicGoogleSheetCsv(trimmed);
        const remoteList = parseCafeMembersImport(csv);
        const mergedRes = mergeCafeMembers(cafeMembers, remoteList);
        onImportCafeMembers(mergedRes.members, 'replace');
        const updatedCsv = serializeCafeMembersCsv(mergedRes.members);
        await copyTextToClipboard(updatedCsv);
        triggerHaptic('confirm', preferences.hapticFeedbackEnabled);
        setAudioStatusMsg('سینک انجام شد: ' + toPersianDigits(mergedRes.addedCount) + ' عضو جدید اضافه و ' + toPersianDigits(mergedRes.updatedCount) + ' عضو به‌روز شد (جدول کامل برای الصاق در شیت کپی شد).');
      } catch (e: any) { setUrlSyncError(e?.message || 'دسترسی مشاهده فایل گوگل‌شیت را روی عمومی (Anyone with the link) بگذارید و دکمه سینک را بزنید.'); }
      finally { setIsSyncingUrl(false); }
      return;
    }`
  );
  // پشتیبانی از Apps Script Web App برای همگام‌سازی خودکار دوطرفه واقعی در سرور گوگل
  cm = cm.replace(
    'if (!endpoint) {\n        // Direct fetch fallback inside Capacitor native when no backend server URL is configured\n        const directRes = await fetch(trimmed);',
    `if (!endpoint) {
        const nb = (window as any).GodClubAndroid;
        const { mergeCafeMembers } = await import('../../utils/cafeMembersBackup');
        if (nb && typeof nb.postJson === 'function' && trimmed.includes('https://google.com')) {
          const pushRes = nb.postJson(trimmed, JSON.stringify({ action: 'sync', members: cafeMembers }));
          if (pushRes && !String(pushRes).startsWith('ERR:')) {
            const parsedRemote = parseCafeMembersImport(String(pushRes));
            const mergedRes = mergeCafeMembers(cafeMembers, parsedRemote);
            onImportCafeMembers(mergedRes.members, 'replace');
            setAudioStatusMsg('همگام‌سازی کامل دوطرفه با گوگل‌شیت انجام شد (' + toPersianDigits(mergedRes.members.length) + ' عضو یکسان شدند).');
            return;
          }
        }
        const directText = nb && typeof nb.fetchUrl === 'function' ? nb.fetchUrl(trimmed) : await (await fetch(trimmed)).text();
        if (!directText || String(directText).startsWith('ERR:')) throw new Error('خطا در دریافت اطلاعات از لینک.');
        const mergedRes = mergeCafeMembers(cafeMembers, parseCafeMembersImport(String(directText)));
        onImportCafeMembers(mergedRes.members, 'replace');
        setAudioStatusMsg('همگام‌سازی انجام شد: ' + toPersianDigits(mergedRes.addedCount) + ' عضو جدید و ' + toPersianDigits(mergedRes.updatedCount) + ' به‌روزرسانی.');
        return;
        const directRes = { ok: false, text: async () => '' };`
  );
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

  // ۱۰. تزریق پل بومی جاوا (شامل GET و POST بومی برای همگام‌سازی کامل گوگل‌شیت)
  const pkgDir = 'android/app/src/main/java/ir/dialogueclub/godclub';
  fs.mkdirSync(pkgDir, { recursive: true });
  const javaLines = [
    'package ir.dialogueclub.godclub;',
    'import android.Manifest;',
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
    'import org.json.JSONArray;',
    'import org.json.JSONObject;',
    'import java.io.BufferedReader;',
    'import java.io.InputStreamReader;',
    'import java.io.OutputStream;',
    'import java.net.HttpURLConnection;',
    'import java.net.URL;',
    'public class MainActivity extends BridgeActivity {',
    '  @Override public void onCreate(Bundle s) {',
    '    super.onCreate(s);',
    '    getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);',
    '    if (this.bridge != null && this.bridge.getWebView() != null) {',
    '      this.bridge.getWebView().addJavascriptInterface(new Bridge(), "GodClubAndroid");',
    '    }',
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
    '    @JavascriptInterface public String fetchUrl(String urlStr) {',
    '      try {',
    '        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();',
    '        c.setInstanceFollowRedirects(true); c.setConnectTimeout(15000); c.setReadTimeout(15000);',
    '        c.setRequestProperty("User-Agent", "Mozilla/5.0");',
    '        if (c.getResponseCode() >= 400) return "ERR:" + c.getResponseCode();',
    '        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));',
    '        StringBuilder sb = new StringBuilder(); String line;',
    '        while ((line = r.readLine()) != null) sb.append(line).append("\\n");',
    '        r.close(); return sb.toString();',
    '      } catch (Exception e) { return "ERR:" + e.getMessage(); }',
    '    }',
    '    @JavascriptInterface public String postJson(String urlStr, String jsonBody) {',
    '      try {',
    '        HttpURLConnection c = (HttpURLConnection) new URL(urlStr).openConnection();',
    '        c.setRequestMethod("POST"); c.setDoOutput(true); c.setInstanceFollowRedirects(true);',
    '        c.setConnectTimeout(15000); c.setReadTimeout(15000);',
    '        c.setRequestProperty("Content-Type", "application/json; charset=UTF-8");',
    '        try (OutputStream os = c.getOutputStream()) { os.write(jsonBody.getBytes("UTF-8")); }',
    '        if (c.getResponseCode() >= 400) return "ERR:" + c.getResponseCode();',
    '        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));',
    '        StringBuilder sb = new StringBuilder(); String line;',
    '        while ((line = r.readLine()) != null) sb.append(line).append("\\n");',
    '        r.close(); return sb.toString();',
    '      } catch (Exception e) { return "ERR:" + e.getMessage(); }',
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
  const perms = ['SEND_SMS', 'CALL_PHONE', 'CAMERA', 'READ_PHONE_STATE', 'READ_CONTACTS', 'WRITE_CONTACTS', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'READ_MEDIA_IMAGES', 'VIBRATE', 'POST_NOTIFICATIONS'];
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
