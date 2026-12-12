#!/usr/bin/env node
/** Merges hygiene scripts into root package.json */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkgPath = join(ROOT, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const add = {
  'repo:health': 'node scripts/repo-health.mjs',
  'repo:health:json': 'node scripts/repo-health.mjs --json',
  'repo:cleanup': 'bash scripts/cleanup-repo.sh',
  'repo:cleanup:apply': 'bash scripts/cleanup-repo.sh --apply',
  'version:sync': 'node scripts/version-sync.mjs',
  'docs:index': 'node scripts/sync-docs-index.mjs',
  'repo:optimize':
    'node scripts/repo-health.mjs && bash scripts/cleanup-repo.sh && node scripts/version-sync.mjs && node scripts/sync-docs-index.mjs',
};
pkg.scripts = { ...pkg.scripts, ...add };
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
console.log('package.json scripts merged:', Object.keys(add).join(', '));
