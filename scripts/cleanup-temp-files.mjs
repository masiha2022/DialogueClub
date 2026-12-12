/**
 * فقط پاکسازی فایل‌های موقت (بدون اعمال ویندوز)
 * Run: node scripts/cleanup-temp-files.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const filesToRemove = [
  'CHANGE-NOTES.md',
  'CHANGE-NOTES-2026-12-12.md',
  'CHANGELOG-ENTRY.md',
  'CHANGELOG-REPO.md',
  'CHANGELOG-WAVES.md',
  'CHANGES.md',
  'BATCH-NOTES.md',
  'UPGRADE-NOTES.md',
  'UPGRADE-NOTES-2026-12-10.md',
  'TOP7-TWO-WAVES.md',
  'README-WAVE1.md',
  'README-WAVE2.md',
  'package.scripts.patch.json',
  'AI-INFRASTRUCTURE-README.md',
];

const dirsToRemove = ['wave-alpha', 'wave-beta'];

let count = 0;
for (const f of filesToRemove) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
    console.log('Removed:', f);
    count++;
  }
}
for (const d of dirsToRemove) {
  const p = path.join(ROOT, d);
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
    console.log('Removed dir:', d);
    count++;
  }
}
console.log(`\nDone. ${count} items removed.`);
