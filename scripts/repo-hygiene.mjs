#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
const root = process.cwd();
const suspects = ['src/utils/App.tsx', 'src/App.tsx.bak'];
let issues = 0;
for (const s of suspects) {
  if (fs.existsSync(path.join(root, s))) {
    console.warn('[hygiene] فایل مشکوک:', s);
    issues++;
  }
}
function walk(dir, large=[]) {
  for (const name of fs.readdirSync(dir)) {
    if (['node_modules','dist','.git'].includes(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, large);
    else if (st.size > 400000 && /\.(tsx|ts)$/.test(name)) large.push([path.relative(root, p), st.size]);
  }
  return large;
}
const large = walk(path.join(root, 'src')).sort((a,b)=>b[1]-a[1]);
for (const [f, size] of large.slice(0, 10)) {
  console.warn(`[hygiene] فایل بزرگ (${Math.round(size/1024)}KB):`, f);
  issues++;
}
console.log(issues === 0 ? '[hygiene] OK' : `[hygiene] ${issues} مورد`);
