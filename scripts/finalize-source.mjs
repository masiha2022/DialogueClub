import fs from 'node:fs';
import path from 'node:path';

// ۱. تغییر دائمی نام به GodClub در کل کدهای منبع
const walkAndRename = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'android', 'ios'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkAndRename(full);
    else if (/\.(ts|tsx|js|jsx|mjs|json|html|md|xml)$/i.test(entry.name) && !entry.name.startsWith('patch-') && entry.name !== 'finalize-source.mjs') {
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

// ۲. تبدیل capacitor.config.ts به capacitor.config.json استاندارد
if (fs.existsSync('capacitor.config.ts')) {
  const capJson = {
    appId: 'ir.dialogueclub.godclub',
    appName: 'GodClub',
    webDir: 'dist',
    android: { captureInput: false },
    plugins: {
      Keyboard: { resize: 'none', resizeOnFullScreen: false },
      SplashScreen: { splashFullScreen: true, splashImmersive: true }
    }
  };
  fs.writeFileSync('capacitor.config.json', JSON.stringify(capJson, null, 2));
  fs.unlinkSync('capacitor.config.ts');
}

// ۳. اجرای منطق پچ روی src/ و پاک کردن اسکریپت‌های قدیمی
if (fs.existsSync('scripts/patch-native.mjs')) {
  const { execSync } = await import('node:child_process');
  execSync('npx tsx scripts/patch-native.mjs', { stdio: 'inherit' });
  fs.unlinkSync('scripts/patch-native.mjs');
}

// ۴. حذف خودکار فایل‌های رسانه‌ای بلااستفاده
const collectFiles = (dir, exts, list = []) => {
  if (!fs.existsSync(dir)) return list;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(full, exts, list);
    else if (exts.test(e.name)) list.push(full);
  }
  return list;
};
const corpus = collectFiles('src', /\.(ts|tsx|js|jsx|css|json)$/i).concat(['index.html', 'vite.config.ts'].filter(fs.existsSync)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const keep = new Set(['app-icon.png', 'favicon.ico', 'pwa-192x192.png']);
for (const dir of ['public', 'src/assets']) {
  for (const f of collectFiles(dir, /\.(png|jpg|jpeg|webp|gif|svg|mp3|wav|ogg)$/i)) {
    if (!keep.has(path.basename(f)) && !corpus.includes(path.basename(f))) fs.unlinkSync(f);
  }
}

console.log('✅ تمام تغییرات با موفقیت در فایل‌های اصلی src/ دائمی شدند.');
