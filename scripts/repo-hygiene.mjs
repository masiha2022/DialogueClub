#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

const root = process.cwd();
let issues = 0;

const suspects = ['src/utils/App.tsx', 'src/App.tsx.bak', 'keystore.jks', '*.keystore'];
for (const s of suspects) {
  if (s.includes('*')) continue;
  if (fs.existsSync(path.join(root, s))) {
    console.warn('[hygiene] فایل مشکوک:', s);
    issues++;
  }
}

const rootNoise = fs.readdirSync(root).filter((n) =>
  /^(README-WAVE|CHANGE-NOTES|UPGRADE-NOTES|BATCH-NOTES|TOP7)/.test(n)
);
if (rootNoise.length > 3) {
  console.warn('[hygiene] تعداد زیاد سند موقت در ریشه:', rootNoise.length, '→ docs/archive پیشنهاد می‌شود');
  issues++;
}

function walk(dir, large = []) {
  if (!fs.existsSync(dir)) return large;
  for (const name of fs.readdirSync(dir)) {
    if (['node_modules', 'dist', '.git', 'android', 'ios'].includes(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, large);
    else if (st.size > 400_000 && /\.(tsx|ts)$/.test(name)) {
      large.push([path.relative(root, p), st.size]);
    }
  }
  return large;
}

const large = walk(path.join(root, 'src')).sort((a, b) => b[1] - a[1]);
for (const [f, size] of large.slice(0, 8)) {
  console.warn(`[hygiene] فایل بزرگ (${Math.round(size / 1024)}KB):`, f);
  issues++;
}

console.log(issues === 0 ? '[hygiene] OK' : `[hygiene] ${issues} مورد قابل بهبود`);
