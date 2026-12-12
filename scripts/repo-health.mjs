#!/usr/bin/env node
/**
 * repo-health.mjs — Intelligent repository audit for GodClub / DialogueClub
 *
 * Usage:
 *   node scripts/repo-health.mjs              # human report
 *   node scripts/repo-health.mjs --json       # machine-readable
 *   node scripts/repo-health.mjs --fail-on high  # exit 1 if high severity issues
 *
 * Checks: dual lockfiles, secrets leakage patterns, oversized sources,
 * duplicate assets, stale/orphan docs, VERSION drift, gitignore gaps,
 * known clutter, android/keystore safety.
 */

import { readdir, readFile, stat, access } from 'node:fs/promises';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const failOnIdx = args.indexOf('--fail-on');
const failOn = failOnIdx >= 0 ? args[failOnIdx + 1] : null; // high | medium | any

/** @typedef {{ id: string, severity: 'high'|'medium'|'low'|'info', title: string, detail: string, fix?: string }} Finding */

/** @type {Finding[]} */
const findings = [];

function add(severity) {
  findings.push(finding);
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir, { ignore = [] } = {}, acc = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const full = join(dir, e.name);
    const rel = relative(ROOT, full).replace(/\\/g, '/');
    if (ignore.some((p) => rel === p || rel.startsWith(p + '/'))) continue;
    if (e.isDirectory()) {
      if (['node_modules', '.git', 'dist', 'build', 'android', 'ai-packages', 'coverage'].includes(e.name)) {
        continue;
      }
      await walk(full, { ignore }, acc);
    } else {
      acc.push(rel);
    }
  }
  return acc;
}

async function fileSize(rel) {
  try {
    const s = await stat(join(ROOT, rel));
    return s.size;
  } catch {
    return 0;
  }
}

async function main() {
  const files = await walk(ROOT);

  // --- 1) Dual lockfiles / AI Studio clutter ---
  const clutter = [
    'bun.lock',
    'bun.lockb',
    'firebase-applet-config.json',
    'metadata.json',
    '.DS_Store',
  ];
  for (const c of clutter) {
    if (await exists(join(ROOT, c))) {
      add({
        id: `clutter:${c}`,
        severity: c.includes('lock') ? 'medium' : 'low',
        title: `فایل زائد: ${c}`,
        detail: 'باقی‌مانده ابزار دیگر یا AI Studio؛ باعث سردرگمی install می‌شود.',
        fix: `npm run repo:cleanup   # یا: rm -f ${c}`,
      });
    }
  }

  // --- 2) Lockfile policy ---
  const hasNpm = await exists(join(ROOT, 'package-lock.json'));
  const hasBun = await exists(join(ROOT, 'bun.lock')) || await exists(join(ROOT, 'bun.lockb'));
  if (hasNpm && hasBun) {
    add({
      id: 'lock:dual',
      severity: 'high',
      title: 'دو lockfile همزمان (npm + bun)',
      detail: 'نصب وابسته به ابزار می‌شود و CI ناپایدار می‌گردد.',
      fix: 'یکی را نگه دارید (پیشنهاد: package-lock.json + حذف bun.lock*) و در docs قید کنید.',
    });
  }

  // --- 3) Secrets / keystore ---
  for (const f of files) {
    const lower = f.toLowerCase();
    if (lower.endsWith('.keystore') || lower.endsWith('.jks') || lower.endsWith('.p12')) {
      add({
        id: `secret:${f}`,
        severity: 'high',
        title: `فایل امضا در ریپو: ${f}`,
        detail: 'keystore نباید commit شود.',
        fix: 'حذف از git + افزودن به .gitignore + انتقال به GitHub Secrets',
      });
    }
    if (lower.includes('.env') && !lower.endsWith('.example') && !lower.includes('node_modules')) {
      add({
        id: `env:${f}`,
        severity: 'high',
        title: `فایل env احتمالی: ${f}`,
        detail: 'ممکن است راز داشته باشد.',
        fix: 'بررسی محتوا؛ در .gitignore بماند؛ فقط .env.example commit شود',
      });
    }
  }

  // --- 4) Oversized source files (maintainability) ---
  const SRC_SOFT = 80_000;
  const SRC_HARD = 150_000;
  for (const f of files) {
    if (!f.startsWith('src/') || !/\.(tsx?|jsx?)$/.test(f)) continue;
    const size = await fileSize(f);
    if (size >= SRC_HARD) {
      add({
        id: `size:hard:${f}`,
        severity: 'medium',
        title: `فایل منبع خیلی بزرگ (${(size / 1024).toFixed(0)}KB): ${f}`,
        detail: 'هزینه نگهداری و ریسک merge conflict بالا است.',
        fix: 'استخراج زیرکامپوننت / utils (موج B)',
      });
    } else if (size >= SRC_SOFT) {
      add({
        id: `size:soft:${f}`,
        severity: 'low',
        title: `فایل منبع بزرگ (${(size / 1024).toFixed(0)}KB): ${f}`,
        detail: 'نامزد refactor مرحله‌ای.',
        fix: 'در نقشه راه refactor نگه دارید',
      });
    }
  }

  // --- 5) Suspicious duplicate App.tsx ---
  if ((await exists(join(ROOT, 'src/App.tsx'))) && (await exists(join(ROOT, 'src/utils/App.tsx')))) {
    add({
      id: 'dup:App.tsx',
      severity: 'high',
      title: 'دو فایل App.tsx (src/ و src/utils/)',
      detail: 'احتمال کپی اشتباه یا مسیر مرده؛ سردرگمی import.',
      fix: 'مشخص کنید کدام منبع حقیقت است؛ دیگری را حذف یا rename کنید',
    });
  }

  // --- 6) Duplicate heavy assets (same basename in public/ and assets/) ---
  const assetNames = new Map();
  for (const f of files) {
    if (!/\.(png|jpg|jpeg|webp|ico|wav|mp3)$/i.test(f)) continue;
    if (!(f.startsWith('public/') || f.startsWith('assets/'))) continue;
    const base = f.split('/').pop();
    if (!assetNames.has(base)) assetNames.set(base, []);
    assetNames.get(base).push(f);
  }
  for (const [base, paths] of assetNames) {
    if (paths.length < 2) continue;
    const sizes = [];
    for (const p of paths) sizes.push(await fileSize(p));
    const total = sizes.reduce((a, b) => a + b, 0);
    if (total < 200_000) continue;
    add({
      id: `asset-dup:${base}`,
      severity: 'medium',
      title: `دارایی تکراری سنگین: ${base}`,
      detail: paths.map((p, i) => `${p} (${(sizes[i] / 1024).toFixed(0)}KB)`).join(' · '),
      fix: 'یک منبع نگه دارید (معمولاً public/) و بقیه را از git حذف کنید؛ generate-icons را یک‌مسیره کنید',
    });
  }

  // --- 7) VERSION vs package.json ---
  if (await exists(join(ROOT, 'VERSION')) && await exists(join(ROOT, 'package.json'))) {
    const ver = (await readFile(join(ROOT, 'VERSION'), 'utf8')).trim().replace(/^v/i, '');
    const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
    if (pkg.version !== ver) {
      add({
        id: 'version:drift',
        severity: 'medium',
        title: `نسخه ناهم‌تراز: VERSION=${ver} package.json=${pkg.version}`,
        detail: 'VERSION منبع حقیقت است.',
        fix: 'npm run version:sync   یا دستی package.json را با VERSION یکی کنید',
      });
    } else {
      add({
        id: 'version:ok',
        severity: 'info',
        title: `نسخه هم‌تراز: ${ver}`,
        detail: 'VERSION ↔ package.json OK',
      });
    }
  } else if (!(await exists(join(ROOT, 'VERSION'))) {
    add({
      id: 'version:missing',
      severity: 'medium',
      title: 'فایل VERSION وجود ندارد',
      detail: 'patch-android و CI به VERSION وابسته‌اند.',
      fix: 'echo "1.2.0" > VERSION',
    });
  }

  // --- 8) Required docs presence ---
  const requiredDocs = [
    'README.md',
    'CONTRIBUTING.md',
    'CHANGELOG.md',
    'SCORECARD.md',
    'GodClub-AI-HANDOFF.md',
    'docs/AI-WORKFLOW.md',
    'docs/BACKUP-SHARING.md',
    'docs/SMS-TEST.md',
    'docs/REPO-HYGIENE.md',
    'docs/DOCS-INDEX.md',
  ];
  for (const d of requiredDocs) {
    if (!(await exists(join(ROOT, d)))) {
      add({
        id: `docs:missing:${d}`,
        severity: d.startsWith('docs/REPO') || d.startsWith('docs/DOCS') ? 'low' : 'medium',
        title: `مستند غایب: ${d}`,
        detail: 'فهرست اسناد یا handoff ناقص است.',
        fix: 'از بسته hygiene اضافه کنید یا از روی قالب بسازید',
      });
    }
  }

  // --- 9) Wave / handoff doc sprawl (info) ---
  const waveDocs = files.filter(
    (f) =>
      /^docs\/(WAVE|HANDOFF|README-WAVE)/i.test(f) ||
      /^README-WAVE/i.test(f)
  );
  if (waveDocs.length > 8) {
    add({
      id: 'docs:sprawl',
      severity: 'low',
      title: `تعداد زیاد سند موج/handoff (${waveDocs.length})`,
      detail: waveDocs.slice(0, 12).join(', ') + (waveDocs.length > 12 ? '…' : ''),
      fix: 'خلاصه را در GodClub-AI-HANDOFF.md نگه دارید؛ موج‌های قدیمی را به docs/archive/ منتقل کنید',
    });
  }

  // --- 10) .gitignore coverage ---
  let gi = '';
  if (await exists(join(ROOT, '.gitignore'))) {
    gi = await readFile(join(ROOT, '.gitignore'), 'utf8');
  }
  const wantIgnore = [
    { pattern: '*.keystore', hint: 'keystore' },
    { pattern: 'ai-packages/', hint: 'بسته‌های موقت AI' },
    { pattern: 'android/', hint: 'خروجی Capacitor محلی (اگر commit نمی‌کنید)' },
    { pattern: '.idea/', hint: 'IDE' },
    { pattern: '*.jks', hint: 'keystore جایگزین' },
  ];
  for (const w of wantIgnore) {
    if (!gi.includes(w.pattern.replace('*', '')) && !gi.includes(w.pattern)) {
      add({
        id: `gitignore:${w.pattern}`,
        severity: 'low',
        title: `.gitignore فاقد قاعده: ${w.pattern}`,
        detail: w.hint,
        fix: `به .gitignore اضافه کنید: ${w.pattern}`,
      });
    }
  }

  // --- Report ---
  const order = { high: 0, medium: 1, low: 2, info: 3 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = { high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) counts[f.severity]++;

  if (asJson) {
    console.log(JSON.stringify({ root: ROOT, counts, findings }, null, 2));
  } else {
    console.log('══ GodClub repo health ══');
    console.log(`files scanned: ${files.length}`);
    console.log(`high=${counts.high} medium=${counts.medium} low=${counts.low} info=${counts.info}\n`);
    for (const f of findings) {
      const badge = f.severity.toUpperCase().padEnd(6);
      console.log(`[${badge}] ${f.title}`);
      console.log(`         ${f.detail}`);
      if (f.fix) console.log(`         → ${f.fix}`);
      console.log('');
    }
    console.log('Run: npm run repo:cleanup -- --dry-run');
    console.log('Docs: docs/REPO-HYGIENE.md');
  }

  if (failOn) {
    const level = failOn === 'any' ? ['high', 'medium', 'low'] : failOn === 'medium' ? ['high', 'medium'] : ['high'];
    const bad = findings.some((f) => level.includes(f.severity));
    if (bad) process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
