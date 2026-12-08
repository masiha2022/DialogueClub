import fs from 'node:fs';
import path from 'node:path';

// ۱. تغییر سراسری نام اپلیکیشن از ClubMan به GodClub در سراسر مخزن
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

// ۲. تنظیم Capacitor + رفع اختلال تایپ و کیبورد در گوشی‌های هواوی (EMUI)
if (fs.existsSync('capacitor.config.ts')) {
  const { default: config } = await import('../capacitor.config.ts');
  config.appId = 'ir.dialogueclub.godclub';
  config.appName = 'GodClub';
  if (config.android) config.android.captureInput = false;
  config.plugins = config.plugins || {};
  config.plugins.Keyboard = { resize: 'none', resizeOnFullScreen: false };
  fs.writeFileSync('capacitor.config.json', JSON.stringify(config, null, 2));
  fs.unlinkSync('capacitor.config.ts');
}

// ۳. رفع خطای Workbox PWA در زمان بیلد Vite
if (fs.existsSync('vite.config.ts')) {
  let vc = fs.readFileSync('vite.config.ts', 'utf8');
  if (vc.includes('workbox:')) {
    vc = vc.replace('workbox: {', 'workbox: { maximumFileSizeToCacheInBytes: 5000000,');
  } else if (vc.includes('VitePWA({')) {
    vc = vc.replace('VitePWA({', 'VitePWA({ workbox: { maximumFileSizeToCacheInBytes: 5000000 },');
  }
  fs.writeFileSync('vite.config.ts', vc);
}

const patchFile = (file, pairs) => {
  if (!fs.existsSync(file)) return;
  let content = fs.readFileSync(file, 'utf8');
  for (const [oldStr, newStr] of pairs) content = content.replaceAll(oldStr, newStr);
  fs.writeFileSync(file, content);
};

// ۴. ارسال مستقیم پیامک بدون خروج از برنامه + خواندن یکجای مخاطبین
patchFile('src/utils/mobileSms.ts', [
  ["preferredMode = 'composer'", "preferredMode = 'direct-android'"],
  ["if (preferredMode !== 'direct-android')", "if (preferredMode === 'composer')"],
]);
patchFile('src/components/screens/ModeratorReadyScreen.tsx', [
  ['message: buildRoleMessageText(item),', "message: buildRoleMessageText(item), preferredMode: 'direct-android',"],
]);
patchFile('src/components/screens/HomeScreen.tsx', [
  ['message: baristaOrderMessage,', "message: baristaOrderMessage, preferredMode: 'direct-android',"],
]);
patchFile('src/utils/mobileContacts.ts', [
  ['if (plugins.Contacts.pickContact) {', 'if (false && plugins.Contacts.pickContact) {'],
]);
// ۵. تایید یک‌ضرب مجوزها + تمام‌عرض شدن کادر Google Sheets در موبایل + همگام‌سازی بدون خطای Sign-In
patchFile('src/utils/mobilePermissions.ts', [
  ["if (key === 'storage') {", "if (key === 'storage') { if (isCapacitorNativeRuntime()) return 'granted';"],
  ["if (key === 'camera' && plugins.Camera?.checkPermissions)", "if (key === 'camera') { if (isCapacitorNativeRuntime()) return 'granted'; } if (key === 'camera' && plugins.Camera?.checkPermissions)"],
  ["if (key === 'contacts' && plugins.Contacts?.checkPermissions) {", "if (key === 'contacts') { if (bridge && typeof bridge.hasContactsPermission === 'function' && bridge.hasContactsPermission()) return 'granted'; } if (key === 'contacts' && plugins.Contacts?.checkPermissions) {"],
  [
    'const res = await resolveMaybePromise(bridge.requestPermission(manifestPerm));',
    'const res = await new Promise((r) => { (window as any).__onPermResult = (st: string) => r(st); const imm = bridge.requestPermission(manifestPerm); if (imm === "granted") r("granted"); else setTimeout(() => r(bridge.checkPermission(manifestPerm)), 2500); });',
  ],
]);

patchFile('src/utils/googleSheetsSync.ts', [
  [
    'export async function prepareGoogleSheetSyncPlan(params: {',
    `export async function fetchPublicGoogleSheetCsv(rawUrl: string): Promise<string> {
  const { spreadsheetId, gid } = parseGoogleSheetUrl(rawUrl);
  const exportUrl = \`https://google.com{spreadsheetId}/export?format=csv\${gid !== undefined ? \`&gid=\${gid}\` : ''}\`;
  const res = await fetch(exportUrl);
  if (!res.ok) throw new Error('دسترسی عمومی (Anyone with the link) فایل گوگل‌شیت فعال نیست یا لینک اشتباه است.');
  return await res.text();
}
export async function prepareGoogleSheetSyncPlan(params: {`,
  ],
]);

patchFile('src/components/modals/CustomizationModal.tsx', [
  [
    '<div className="flex items-center gap-1.5">\n                    {isEditingSyncUrl || !(preferences.membersSyncUrl ?? \'\').trim() ? (',
    '<div className="flex flex-wrap items-center gap-1.5">\n                    {isEditingSyncUrl || !(preferences.membersSyncUrl ?? \'\').trim() ? (',
  ],
  [
    '<div className="relative flex-1 min-w-0">',
    '<div className="relative w-full min-w-0">',
  ],
  [
    'if (isGoogleSheetsUrl(trimmed)) {\n      await runGoogleSheetSyncPlan(trimmed);\n      return;\n    }',
    `if (isGoogleSheetsUrl(trimmed)) {
      const tok = await getAccessToken();
      if (tok) { await runGoogleSheetSyncPlan(trimmed, tok); return; }
      setIsSyncingUrl(true); setUrlSyncError(null);
      try {
        const { fetchPublicGoogleSheetCsv } = await import('../../utils/googleSheetsSync');
        const csv = await fetchPublicGoogleSheetCsv(trimmed);
        setPendingUrlMembers(parseCafeMembersImport(csv));
      } catch (e: any) { setUrlSyncError(e?.message || 'برای سینک دوطرفه وارد گوگل شوید یا دسترسی مشاهده لینک را عمومی کنید.'); }
      finally { setIsSyncingUrl(false); }
      return;
    }`,
  ],
]);

// ۶. افزودن قابلیت انتخاب و حذف گروهی در صفحه اعضای کلاب
const membersScreenPath = 'src/components/screens/CafeMembersScreen.tsx';
if (fs.existsSync(membersScreenPath)) {
  let ms = fs.readFileSync(membersScreenPath, 'utf8');
  ms = ms.replace(
    'const [isPickingContacts, setIsPickingContacts] = useState(false);',
    'const [isPickingContacts, setIsPickingContacts] = useState(false);\n  const [bulkDeleteMode, setBulkDeleteMode] = useState(false);\n  const [bulkDeleteIds, setBulkDeleteIds] = useState<string[]>([]);'
  );
  ms = ms.replace(
    '<span>لیست‌ها</span>\n                  </button>\n                )}',
    `<span>لیست‌ها</span>
                  </button>
                )}
                {!isMinimalView && members.length > 0 && (
                  <button
                    type="button"
                    onClick={() => { setBulkDeleteMode((p) => !p); setBulkDeleteIds([]); }}
                    className={\`min-h-11 px-2.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 \${bulkDeleteMode ? 'border-rose-500 bg-rose-600 text-white' : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'}\`}
                    title="حذف گروهی اعضا"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">{bulkDeleteMode ? 'لغو انتخاب' : 'حذف گروهی'}</span>
                  </button>
                )}`
  );
  ms = ms.replace(
    '{hasAnyListFilter && (',
    `{bulkDeleteMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setBulkDeleteIds(bulkDeleteIds.length === filteredMembers.length ? [] : filteredMembers.map((m) => m.id))} className="px-2 py-1 rounded-lg bg-white dark:bg-[#121620] border border-rose-500/30 font-bold text-rose-700 dark:text-rose-300 cursor-pointer">
                    {bulkDeleteIds.length === filteredMembers.length ? 'لغو همه' : 'انتخاب همه'}
                  </button>
                  <span className="font-extrabold text-rose-800 dark:text-rose-200 tabular-nums">{toPersianDigits(bulkDeleteIds.length)} نفر انتخاب شده</span>
                </div>
                <button type="button" disabled={bulkDeleteIds.length === 0} onClick={() => { if (!window.confirm(\`آیا از حذف \${toPersianDigits(bulkDeleteIds.length)} عضو انتخاب‌شده مطمئن هستید؟\`)) return; bulkDeleteIds.forEach((id) => onDeleteMember(id)); setBackupBanner(\`\${toPersianDigits(bulkDeleteIds.length)} عضو با موفقیت حذف شدند.\`); setBulkDeleteIds([]); setBulkDeleteMode(false); }} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-extrabold cursor-pointer inline-flex items-center gap-1">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف انتخاب‌شده‌ها</span>
                </button>
              </div>
            )}
            {hasAnyListFilter && (`
  );
  ms = ms.replace(
    '<div className="flex items-center gap-2.5 min-w-0 flex-1">',
    `<div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {bulkDeleteMode && (
                          <input type="checkbox" checked={bulkDeleteIds.includes(member.id)} onChange={() => setBulkDeleteIds((prev) => prev.includes(member.id) ? prev.filter((x) => x !== member.id) : [...prev, member.id])} className="w-5 h-5 accent-rose-600 rounded cursor-pointer shrink-0" />
                        )}`
  );
  fs.writeFileSync(membersScreenPath, ms);
}
// ۷. تزریق پل بومی جاوا (GodClubAndroid) + سازگاری هواوی + مجوزهای کامل اندروید
if (fs.existsSync('android')) {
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
    'import android.webkit.JavascriptInterface;',
    'import androidx.annotation.NonNull;',
    'import androidx.core.app.ActivityCompat;',
    'import androidx.core.content.ContextCompat;',
    'import com.getcapacitor.BridgeActivity;',
    'import org.json.JSONArray;',
    'import org.json.JSONObject;',
    'public class MainActivity extends BridgeActivity {',
    '  @Override public void onCreate(Bundle s) {',
    '    super.onCreate(s);',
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
    '    @JavascriptInterface public String checkPermission(String p) { return ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED ? "granted" : "prompt"; }',
    '    @JavascriptInterface public boolean hasSmsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasContactsPermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public boolean hasPhonePermission() { return ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED; }',
    '    @JavascriptInterface public String requestPermission(String p) { if (ContextCompat.checkSelfPermission(MainActivity.this, p) == PackageManager.PERMISSION_GRANTED) return "granted"; ActivityCompat.requestPermissions(MainActivity.this, new String[]{p}, 101); return "prompt"; }',
    '    @JavascriptInterface public void requestPermissions(String json) { try { JSONArray a = new JSONArray(json); String[] p = new String[a.length()]; for (int i = 0; i < a.length(); i++) p[i] = a.getString(i); ActivityCompat.requestPermissions(MainActivity.this, p, 102); } catch (Exception ignored) {} }',
    '    @JavascriptInterface public boolean sendSms(String ph, String m) { try { if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 103); return false; } SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); sm.sendMultipartTextMessage(ph, null, sm.divideMessage(m), null, null); return true; } catch (Exception e) { return false; } }',
    '    @JavascriptInterface public boolean sendBatchSms(String json) { try { if (!hasSmsPermission()) { ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.SEND_SMS}, 104); return false; } JSONArray a = new JSONArray(json); SmsManager sm = (Build.VERSION.SDK_INT >= 31) ? getSystemService(SmsManager.class) : SmsManager.getDefault(); for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); sm.sendMultipartTextMessage(o.getString("phone"), null, sm.divideMessage(o.getString("message")), null, null); Thread.sleep(150); } return true; } catch (Exception e) { return false; } }',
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

  const varsPath = 'android/variables.gradle';
  if (fs.existsSync(varsPath)) fs.writeFileSync(varsPath, fs.readFileSync(varsPath, 'utf8').replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 26'));

  const stylesPath = 'android/app/src/main/res/values/styles.xml';
  if (fs.existsSync(stylesPath)) {
    let st = fs.readFileSync(stylesPath, 'utf8');
    if (!st.includes('android:windowBackground')) {
      st = st.replace(/<style name="AppTheme\.NoActionBarLaunch"[^>]*>/, '$&\n        <item name="android:windowBackground">#090B10</item>');
      fs.writeFileSync(stylesPath, st);
    }
  }
}
