#!/usr/bin/env node
/**
 * ai-package-changes.mjs
 * Helper for AI sessions: packages a list of changed files into a clean folder structure + zip.
 *
 * Usage:
 *   node scripts/ai-package-changes.mjs --out godclub-waveX-YYYYMMDD --files src/utils/mobileSms.ts,src/App.tsx,GodClub-AI-HANDOFF.md
 *
 * Or with a manifest:
 *   node scripts/ai-package-changes.mjs --out my-changes --manifest changes.txt
 *   (changes.txt = one relative path per line)
 */

import { mkdir, copyFile, readFile, writeFile, access } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

function parseArgs() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf('--out');
  const filesIdx = args.indexOf('--files');
  const manifestIdx = args.indexOf('--manifest');
  const outName = outIdx >= 0 ? args[outIdx + 1] : `godclub-changes-${new Date().toISOString().slice(0, 10)}`;

  let files = [];
  if (filesIdx >= 0 && args[filesIdx + 1]) {
    files = args[filesIdx + 1].split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (manifestIdx >= 0 && args[manifestIdx + 1]) {
    // will be read later
  }
  return { outName, files, manifest: manifestIdx >= 0 ? args[manifestIdx + 1] : null };
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const { outName, files: cliFiles, manifest } = parseArgs();
  let files = [...cliFiles];

  if (manifest) {
    const content = await readFile(join(ROOT, manifest), 'utf8');
    files.push(
      ...content
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'))
    );
  }

  files = [...new Set(files)];
  if (files.length === 0) {
    console.error('No files specified. Use --files a,b,c or --manifest list.txt');
    process.exit(1);
  }

  const outDir = join(ROOT, 'ai-packages', outName);
  await mkdir(outDir, { recursive: true });

  const copied = [];
  const missing = [];

  for (const rel of files) {
    const src = join(ROOT, rel);
    if (!(await exists(src))) {
      missing.push(rel);
      continue;
    }
    const dest = join(outDir, rel);
    await mkdir(dirname(dest), { recursive: true });
    await copyFile(src, dest);
    copied.push(rel);
  }

  // Write a small manifest inside the package
  const readme = [
    `# ${outName}`,
    ``,
    `Generated: ${new Date().toISOString()}`,
    ``,
    `## Files included`,
    ...copied.map((f) => `- ${f}`),
    ``,
    missing.length ? `## Missing (not found in repo)\n${missing.map((f) => `- ${f}`).join('\n')}\n` : '',
    `## How to apply`,
    `Copy the folders/files into the root of the GodClub repository, preserving structure.`,
    ``,
  ].join('\n');

  await writeFile(join(outDir, 'PACKAGE-README.md'), readme, 'utf8');

  // Try to zip if zip is available
  let zipPath = null;
  try {
    const zipFile = `${outName}.zip`;
    const zipFull = join(ROOT, 'ai-packages', zipFile);
    execSync(`cd "${join(ROOT, 'ai-packages')}" && zip -r "${zipFile}" "${outName}"`, { stdio: 'inherit' });
    zipPath = zipFull;
  } catch (e) {
    console.warn('zip command failed or not available — folder package is still ready.');
  }

  console.log('\n✅ Package ready');
  console.log(`   Folder: ${outDir}`);
  if (zipPath) console.log(`   Zip:    ${zipPath}`);
  console.log(`   Files:  ${copied.length}`);
  if (missing.length) console.log(`   Missing: ${missing.length} → ${missing.join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
