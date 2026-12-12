#!/usr/bin/env node
/**
 * Regenerates docs/DOCS-INDEX.md from known paths + scan of docs/*.md
 * Does not delete handoff logs; lists them under Archive candidates.
 */
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

const CANONICAL = [
  ['README.md', 'معرفی محصول و نصب'],
  ['CONTRIBUTING.md', 'مشارکت و PR'],
  ['CHANGELOG.md', 'تاریخچه انتشار'],
  ['SCORECARD.md', 'امتیاز کیفیت و اهداف'],
  ['VERSION', 'منبع حقیقت نسخه'],
  ['GodClub-AI-HANDOFF.md', 'handoff اصلی AI/انسان — لاگ و اولویت'],
  ['AGENTS.md', 'اصول و قوانین عامل‌ها (اگر موجود)'],
  ['docs/AI-WORKFLOW.md', 'گردش‌کار توسعه با AI'],
  ['docs/BACKUP-SHARING.md', 'قرارداد بکاپ و اشتراک همکاران'],
  ['docs/SMS-TEST.md', 'ماتریس تست SMS'],
  ['docs/ANDROID-SIGNING.md', 'امضا و Secrets اندروید'],
  ['docs/REPO-HYGIENE.md', 'پاکسازی و بهینه‌سازی ریپو'],
  ['docs/DOCS-INDEX.md', 'همین فهرست'],
  ['docs/MOBILE-10.md', 'چک‌لیست موبایل'],
  ['docs/CAPACITOR7-EVAL.md', 'ارزیابی Capacitor 7'],
];

async function main() {
  const docsDir = join(ROOT, 'docs');
  let extra = [];
  try {
    const names = await readdir(docsDir);
    extra = names
      .filter((n) => n.endsWith('.md'))
      .map((n) => `docs/${n}`)
      .filter((p) => !CANONICAL.some(([c]) => c === p));
  } catch {
    /* no docs dir yet */
  }

  const lines = [
    '# فهرست مستندات GodClub',
    '',
    `> تولید/به‌روزرسانی خودکار: \`npm run docs:index\` — ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## اسناد اصلی (منبع حقیقت)',
    '',
    '| فایل | نقش |',
    '|------|-----|',
  ];

  for (const [path, role] of CANONICAL) {
    const ok = await exists(join(ROOT, path));
    lines.push(`| \`${path}\` | ${role}${ok ? '' : ' ⚠️ غایب'} |`);
  }

  if (extra.length) {
    lines.push('', '## سایر فایل‌های docs/', '');
    for (const p of extra.sort()) {
      lines.push(`- \`${p}\``);
    }
    lines.push(
      '',
      '### پیشنهاد آرشیو',
      'لاگ‌های موج قدیمی (`HANDOFF-LOG-*`, `WAVE-*` تکراری، `README-WAVE*`) را پس از ادغام خلاصه در `GodClub-AI-HANDOFF.md` به `docs/archive/` منتقل کنید.',
      ''
    );
  }

  lines.push(
    '',
    '## دستورهای مرتبط',
    '',
    '```bash',
    'npm run repo:health      # ممیزی ریپو',
    'npm run repo:cleanup    # پاکسازی امن (dry-run)',
    'npm run docs:index      # بازتولید همین فهرست',
    'npm run version:sync    # VERSION → package.json',
    '```',
    ''
  );

  await writeFile(join(ROOT, 'docs/DOCS-INDEX.md'), lines.join('\n'), 'utf8');
  console.log('wrote docs/DOCS-INDEX.md');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
