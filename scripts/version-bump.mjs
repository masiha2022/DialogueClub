#!/usr/bin/env node
/**
 * Bump VERSION (source of truth) and sync package.json.
 * Usage:
 *   node scripts/version-bump.mjs              # patch
 *   node scripts/version-bump.mjs --patch
 *   node scripts/version-bump.mjs --minor
 *   node scripts/version-bump.mjs --major
 *   node scripts/version-bump.mjs --set 1.4.0
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const verPath = join(ROOT, 'VERSION');
const pkgPath = join(ROOT, 'package.json');

const args = process.argv.slice(2);
const setIdx = args.indexOf('--set');
const setVer = setIdx >= 0 ? args[setIdx + 1] : null;
const isMajor = args.includes('--major');
const isMinor = args.includes('--minor');
// default patch

function parse(v) {
  const n = String(v).trim().replace(/^v/i, '');
  const p = n.split('.').map((x) => parseInt(x, 10) || 0);
  return { major: p[0] || 0, minor: p[1] || 0, patch: p[2] || 0 };
}

function fmt({ major, minor, patch }) {
  return `${major}.${minor}.${patch}`;
}

function versionCode({ major, minor, patch }) {
  return major * 10000 + minor * 100 + patch;
}

if (!existsSync(verPath)) {
  console.error('VERSION missing');
  process.exit(1);
}

let next;
if (setVer) {
  next = parse(setVer);
} else {
  const cur = parse(readFileSync(verPath, 'utf8'));
  if (isMajor) next = { major: cur.major + 1, minor: 0, patch: 0 };
  else if (isMinor) next = { major: cur.major, minor: cur.minor + 1, patch: 0 };
  else next = { major: cur.major, minor: cur.minor, patch: cur.patch + 1 };
}

const name = fmt(next);
const code = versionCode(next);
writeFileSync(verPath, name + '\n');

if (existsSync(pkgPath)) {
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  pkg.version = name;
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
}

console.log(JSON.stringify({ version: name, versionCode: code }, null, 2));
