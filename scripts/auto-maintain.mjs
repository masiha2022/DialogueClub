#!/usr/bin/env node
/**
 * Orchestrator: cleanup + version sync/bump + docs index + health report
 *
 *   node scripts/auto-maintain.mjs                  # dry report
 *   node scripts/auto-maintain.mjs --apply          # cleanup apply + version sync
 *   node scripts/auto-maintain.mjs --apply --bump   # also patch-bump VERSION
 *   node scripts/auto-maintain.mjs --apply --bump --archive
 *   node scripts/auto-maintain.mjs --ci             # CI mode: apply cleanup + sync, fail on high health
 */
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const apply = args.includes('--apply') || args.includes('--ci');
const bump = args.includes('--bump');
const archive = args.includes('--archive');
const ci = args.includes('--ci');

function run(cmd, cmdArgs, opts = {}) {
  console.log(`\n> ${cmd} ${cmdArgs.join(' ')}`);
  const r = spawnSync(cmd, cmdArgs, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...opts,
  });
  if (r.status && r.status !== 0 && opts.allowFail !== true) {
    process.exit(r.status);
  }
  return r.status ?? 0;
}

console.log('══ GodClub auto-maintain ══');

// 1) cleanup
const cleanupArgs = apply ? (archive ? ['--apply-archive'] : ['--apply']) : [];
run('bash', ['scripts/cleanup-repo.sh', ...cleanupArgs]);

// 2) version
if (bump) {
  run('node', ['scripts/version-bump.mjs', '--patch']);
} else {
  run('node', ['scripts/version-sync.mjs'], { allowFail: true });
}

// 3) docs index if present
if (existsSync(join(ROOT, 'scripts/sync-docs-index.mjs'))) {
  run('node', ['scripts/sync-docs-index.mjs'], { allowFail: true });
}

// 4) health
const healthArgs = ['scripts/repo-health.mjs'];
if (ci) healthArgs.push('--fail-on', 'high');
run('node', healthArgs, { allowFail: !ci });

console.log('\n══ auto-maintain done ══');
