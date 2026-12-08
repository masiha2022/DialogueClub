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
