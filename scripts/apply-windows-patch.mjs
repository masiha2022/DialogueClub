/**
 * GodClub Auto Patch Script
 * Applies Windows build support + cleans temporary files
 * Run: node scripts/apply-windows-patch.mjs
 * or:  npx tsx scripts/apply-windows-patch.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function log(msg) {
  console.log(`[GodClub-Patch] ${msg}`);
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    log(`Created directory: ${path.relative(ROOT, dir)}`);
  }
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  log(`Copied: ${path.relative(ROOT, dest)}`);
}

// ---------- 1. Copy electron files ----------
const electronSrc = path.join(__dirname, '..', 'electron');
const electronDest = path.join(ROOT, 'electron');

if (fs.existsSync(path.join(electronSrc, 'main.cjs'))) {
  ensureDir(electronDest);
  copyFile(path.join(electronSrc, 'main.cjs'), path.join(electronDest, 'main.cjs'));
  copyFile(path.join(electronSrc, 'preload.cjs'), path.join(electronDest, 'preload.cjs'));
} else {
  // If script is already inside the repo after extraction
  const localElectron = path.join(ROOT, 'electron');
  if (!fs.existsSync(path.join(localElectron, 'main.cjs'))) {
    log('WARNING: electron/main.cjs not found. Make sure you extracted the full patch.');
  }
}

// ---------- 2. Copy workflow ----------
const wfSrc = path.join(__dirname, '..', '.github', 'workflows', 'build-android-and-windows.yml');
const wfDest = path.join(ROOT, '.github', 'workflows', 'build-android-and-windows.yml');
if (fs.existsSync(wfSrc)) {
  copyFile(wfSrc, wfDest);
}

// ---------- 3. Patch package.json ----------
const pkgPath = path.join(ROOT, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

  pkg.main = 'electron/main.cjs';

  pkg.scripts = pkg.scripts || {};
  pkg.scripts['electron:dev'] = 'npm run build && electron .';
  pkg.scripts['electron:build'] = 'npm run build && electron-builder --win';
  pkg.scripts['electron:build:dir'] = 'npm run build && electron-builder --win --dir';

  pkg.build = {
    appId: 'ir.dialogueclub.godclub',
    productName: 'GodClub',
    directories: { output: 'release-windows' },
    files: ['dist/**/*', 'electron/**/*', 'package.json'],
    win: {
      target: [
        { target: 'nsis', arch: ['x64'] },
        { target: 'portable', arch: ['x64'] }
      ],
      icon: 'public/app-icon.png',
      artifactName: 'GodClub-Setup-${version}.${ext}'
    },
    nsis: {
      oneClick: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'GodClub'
    },
    portable: {
      artifactName: 'GodClub-Portable-${version}.exe'
    }
  };

  pkg.devDependencies = pkg.devDependencies || {};
  pkg.devDependencies.electron = pkg.devDependencies.electron || '^33.2.0';
  pkg.devDependencies['electron-builder'] = pkg.devDependencies['electron-builder'] || '^25.1.8';

  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  log('Updated package.json (main, scripts, build, devDependencies)');
} else {
  log('ERROR: package.json not found in root');
}

// ---------- 4. Cleanup temporary files ----------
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

let removed = 0;
for (const f of filesToRemove) {
  const p = path.join(ROOT, f);
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
    log(`Removed file: ${f}`);
    removed++;
  }
}

for (const d of dirsToRemove) {
  const p = path.join(ROOT, d);
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
    log(`Removed directory: ${d}`);
    removed++;
  }
}

log(`Cleanup done. ${removed} items removed.`);

// ---------- 5. Final message ----------
console.log(`
============================================================
  GodClub Windows + Cleanup patch applied successfully!
============================================================

Next steps:

  1. npm install --legacy-peer-deps
  2. git add .
  3. git commit -m "feat: add Windows EXE build + cleanup temporary files"
  4. git push

After push, GitHub Actions will build both Android APK/AAB and Windows EXE.
Artifacts will appear in the Actions tab.

Role card images path reminder:
  public/assets/scenarios/<scenarioId>/card-back.png
  public/assets/scenarios/<scenarioId>/roles/<slug>.png
============================================================
`);
