#!/usr/bin/env node
/** Sync package.json version from VERSION file (source of truth). */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const verPath = join(ROOT, 'VERSION');
if (!existsSync(verPath)) {
  console.error('VERSION file missing');
  process.exit(1);
}
const ver = readFileSync(verPath, 'utf8').trim().replace(/^v/i, '');
const pkgPath = join(ROOT, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
if (pkg.version === ver) {
  console.log(`already at ${ver}`);
  process.exit(0);
}
pkg.version = ver;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
console.log(`package.json version -> ${ver}`);
