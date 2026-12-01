import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_FETCH_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const FETCH_TIMEOUT_MS = 10_000;
const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SHARE_ENTRIES = 100;
const SHARE_TOKEN_RE = /^[A-Za-z0-9_-]{3,64}$/;
const SHARE_STORE_FILE = path.join(os.tmpdir(), 'dialogue-member-exports-v1.json');

interface SharedMembersExport {
  token: string;
  jsonText: string;
  csvText: string;
  createdAt: number;
  expiresAt: number;
}

const shareStore = new Map<string, SharedMembersExport>();

function loadShareStoreFromDisk() {
  try {
    if (!fs.existsSync(SHARE_STORE_FILE)) return;
    const raw = fs.readFileSync(SHARE_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return;
    const now = Date.now();
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as SharedMembersExport).token === 'string' &&
        SHARE_TOKEN_RE.test((item as SharedMembersExport).token) &&
        typeof (item as SharedMembersExport).jsonText === 'string' &&
        typeof (item as SharedMembersExport).csvText === 'string' &&
        typeof (item as SharedMembersExport).expiresAt === 'number' &&
        (item as SharedMembersExport).expiresAt > now
      ) {
        shareStore.set((item as SharedMembersExport).token, item as SharedMembersExport);
      }
    }
  } catch {
    // ignore corrupt temp cache
  }
}

function pruneAndPersistShareStore() {
  const now = Date.now();
  for (const [token, entry] of shareStore) {
    if (entry.expiresAt <= now) {
      shareStore.delete(token);
    }
  }
  while (shareStore.size > MAX_SHARE_ENTRIES) {
    const oldestKey = shareStore.keys().next().value;
    if (!oldestKey) break;
    shareStore.delete(oldestKey);
  }
  try {
    fs.writeFileSync(
      SHARE_STORE_FILE,
      JSON.stringify(Array.from(shareStore.values())),
      'utf8'
    );
  } catch {
    // ignore temp write failures
  }
}

loadShareStoreFromDisk();

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const zoneIdx = normalized.indexOf('%');
  const cleanIp = zoneIdx === -1 ? normalized : normalized.slice(0, zoneIdx);
  const ipVersion = net.isIP(cleanIp);
  if (ipVersion === 4) {
    return isPrivateOrReservedIpv4(cleanIp);
  }
  if (ipVersion === 6) {
    if (cleanIp === '::' || cleanIp === '::1') return true;
    if (cleanIp.startsWith('::ffff:')) {
      const mapped = cleanIp.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
      return true;
    }
    if (/^fe[89ab][0-9a-f]:/i.test(cleanIp)) return true; // fe80::/10 link-local
    if (/^f[cd][0-9a-f]{0,2}:/i.test(cleanIp)) return true; // fc00::/7 unique local
    if (cleanIp.startsWith('ff')) return true; // multicast
    return false;
  }
  return true;
}

function normalizeExternalSyncUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('فرمت لینک واردشده معتبر نیست.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('فقط لینک‌های http و https پشتیبانی می‌شوند.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('لینک نباید شامل نام کاربری یا رمز عبور باشد.');
  }

  const host = parsed.hostname.toLowerCase();

  // Auto-convert Google Sheets edit/view/pubhtml links to direct CSV export
  if (host === 'docs.google.com' && parsed.pathname.includes('/spreadsheets/d/')) {
    const docMatch = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const gidFromHash = parsed.hash.match(/gid=(\d+)/)?.[1];
    const gid = parsed.searchParams.get('gid') || gidFromHash;

    if (parsed.pathname.includes('/spreadsheets/d/e/')) {
      if (parsed.pathname.endsWith('/pubhtml')) {
        parsed.pathname = parsed.pathname.replace(/\/pubhtml$/, '/pub');
      }
      if (!parsed.searchParams.get('output')) {
        parsed.searchParams.set('output', 'csv');
      }
    } else if (docMatch && !parsed.pathname.endsWith('/export')) {
      const sheetId = docMatch[1];
      parsed.pathname = `/spreadsheets/d/${sheetId}/export`;
      parsed.search = '';
      parsed.hash = '';
      parsed.searchParams.set('format', 'csv');
      if (gid) parsed.searchParams.set('gid', gid);
    }
  }

  // Auto-convert GitHub blob links to raw content links
  if (host === 'github.com') {
    const ghMatch = parsed.pathname.match(/^\/([^/]+)\/([^/]+)\/blob\/(.+)$/);
    if (ghMatch) {
      parsed.hostname = 'raw.githubusercontent.com';
      parsed.pathname = `/${ghMatch[1]}/${ghMatch[2]}/${ghMatch[3]}`;
    }
  }

  // Auto-convert Dropbox share links to direct download
  if (host === 'www.dropbox.com' || host === 'dropbox.com') {
    parsed.searchParams.set('dl', '1');
  }

  return parsed;
}

async function assertSafePublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('فقط لینک‌های http و https مجاز هستند.');
  }
  if (url.username || url.password) {
    throw new Error('لینک نامعتبر است.');
  }

  const hostname = url.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.arpa')
  ) {
    throw new Error('دسترسی به آدرس‌های داخلی یا محلی مجاز نیست.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('دسترسی به آدرس‌های شبکه خصوصی مجاز نیست.');
    }
    return;
  }

  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records || records.length === 0) {
    throw new Error('دامنه لینک قابل شناسایی نیست.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('دسترسی به آدرس‌های شبکه خصوصی مجاز نیست.');
    }
  }
}

async function fetchPublicSyncText(initialUrl: URL): Promise<{
  text: string;
  resolvedUrl: string;
}> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertSafePublicUrl(currentUrl);

    const response = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'text/csv, application/json, text/plain, */*;q=0.8',
        'User-Agent': 'DialogueGameClub-MemberSync/1.0',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('تغییرمسیر لینک نامعتبر بود.');
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('تعداد تغییرمسیرهای لینک بیش از حد مجاز است.');
      }
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error(
          'دسترسی به این لینک مسدود است. در گوگل‌شیت دسترسی فایل را روی «Anyone with the link» یا «Publish to web (CSV)» قرار دهید.'
        );
      }
      throw new Error(`دریافت فایل از لینک ناموفق بود (کد ${response.status}).`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (
      contentType &&
      (contentType.startsWith('image/') ||
        contentType.startsWith('video/') ||
        contentType.startsWith('audio/') ||
        contentType.includes('pdf') ||
        contentType.includes('zip'))
    ) {
      throw new Error('لینک انتخابی باید خروجی متنی CSV یا JSON باشد.');
    }

    const contentLengthHeader = Number(response.headers.get('content-length') || '0');
    if (Number.isFinite(contentLengthHeader) && contentLengthHeader > MAX_FETCH_BYTES) {
      throw new Error('حجم فایل لینک بیش از حد مجاز (۲ مگابایت) است.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_FETCH_BYTES) {
        throw new Error('حجم فایل لینک بیش از حد مجاز (۲ مگابایت) است.');
      }
      return { text, resolvedUrl: currentUrl.toString() };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_FETCH_BYTES) {
          await reader.cancel();
          throw new Error('حجم فایل لینک بیش از حد مجاز (۲ مگابایت) است.');
        }
        chunks.push(value);
      }
    }

    const text = Buffer.concat(chunks).toString('utf8');
    const trimmedLower = text.trimStart().slice(0, 200).toLowerCase();
    if (
      contentType.includes('text/html') ||
      trimmedLower.startsWith('<!doctype html') ||
      trimmedLower.startsWith('<html')
    ) {
      throw new Error(
        'این لینک صفحه وب HTML برگرداند نه فایل CSV/JSON. در گوگل‌شیت از لینک Publish to web (فرمت CSV) یا دسترسی عمومی استفاده کنید.'
      );
    }

    return { text, resolvedUrl: currentUrl.toString() };
  }

  throw new Error('دریافت اطلاعات از لینک انجام نشد.');
}

async function pushPublicSyncText(
  initialUrl: URL,
  format: 'json' | 'csv',
  payloadText: string
): Promise<{ status: number; resolvedUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= 3; hop++) {
    await assertSafePublicUrl(currentUrl);

    const response = await fetch(currentUrl.toString(), {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'Content-Type':
          format === 'csv'
            ? 'text/csv; charset=utf-8'
            : 'application/json; charset=utf-8',
        'User-Agent': 'DialogueGameClub-MemberExport/1.0',
      },
      body: payloadText,
    });

    if (response.status === 307 || response.status === 308) {
      const location = response.headers.get('location');
      if (!location || hop === 3) {
        throw new Error('تغییرمسیر لینک مقصد نامعتبر یا بیش از حد است.');
      }
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    if (!response.ok) {
      throw new Error(`لینک مقصد درخواست را نپذیرفت (کد ${response.status}).`);
    }

    return { status: response.status, resolvedUrl: currentUrl.toString() };
  }

  throw new Error('ارسال اطلاعات به لینک مقصد انجام نشد.');
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/members/fetch-url', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawUrl || rawUrl.length > 2048) {
        res.status(400).json({ error: 'لطفاً یک لینک معتبر وارد کنید.' });
        return;
      }

      const normalizedUrl = normalizeExternalSyncUrl(rawUrl);

      // Resolve same-app share links directly without making an outbound request
      const shareMatch = normalizedUrl.pathname.match(
        /^\/api\/members\/share\/([A-Za-z0-9_-]{3,64})\.(json|csv)$/
      );
      const reqHost = (req.get('x-forwarded-host') || req.get('host') || '').toLowerCase();
      if (shareMatch && reqHost && normalizedUrl.host.toLowerCase() === reqHost) {
        pruneAndPersistShareStore();
        const entry = shareStore.get(shareMatch[1]);
        if (!entry) {
          res.status(404).json({ error: 'لینک اشتراک منقضی یا حذف شده است.' });
          return;
        }
        res.json({
          ok: true,
          text: shareMatch[2] === 'csv' ? entry.csvText : entry.jsonText,
          resolvedUrl: normalizedUrl.toString(),
        });
        return;
      }

      const result = await fetchPublicSyncText(normalizedUrl);
      res.json({
        ok: true,
        text: result.text,
        resolvedUrl: result.resolvedUrl,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'خطا در دریافت اطلاعات از لینک.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/members/export-link', (req: Request, res: Response) => {
    try {
      const jsonText = typeof req.body?.jsonText === 'string' ? req.body.jsonText : '';
      const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
      const requestedSlug = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';
      const previousToken =
        typeof req.body?.previousToken === 'string' ? req.body.previousToken.trim() : '';

      if (!jsonText.trim() || !csvText.trim()) {
        res.status(400).json({ error: 'اطلاعات اعضا برای ساخت لینک کافی نیست.' });
        return;
      }
      if (
        Buffer.byteLength(jsonText, 'utf8') > MAX_FETCH_BYTES ||
        Buffer.byteLength(csvText, 'utf8') > MAX_FETCH_BYTES
      ) {
        res.status(400).json({ error: 'حجم اطلاعات اعضا از سقف ۲ مگابایت بیشتر است.' });
        return;
      }

      try {
        JSON.parse(jsonText);
      } catch {
        res.status(400).json({ error: 'ساختار JSON معتبر نیست.' });
        return;
      }

      if (requestedSlug && !SHARE_TOKEN_RE.test(requestedSlug)) {
        res.status(400).json({
          error: 'نام لینک فقط می‌تواند شامل حروف انگلیسی، عدد، - و _ (حداقل ۳ کاراکتر) باشد.',
        });
        return;
      }

      const token =
        requestedSlug ||
        (previousToken && SHARE_TOKEN_RE.test(previousToken)
          ? previousToken
          : crypto.randomBytes(12).toString('base64url'));

      if (previousToken && previousToken !== token && SHARE_TOKEN_RE.test(previousToken)) {
        shareStore.delete(previousToken);
      }

      const now = Date.now();
      const expiresAt = now + SHARE_TTL_MS;
      shareStore.set(token, {
        token,
        jsonText,
        csvText,
        createdAt: now,
        expiresAt,
      });
      pruneAndPersistShareStore();

      res.json({
        ok: true,
        token,
        expiresAt,
        jsonPath: `/api/members/share/${token}.json`,
        csvPath: `/api/members/share/${token}.csv`,
      });
    } catch {
      res.status(400).json({ error: 'خطا در ساخت لینک اکسپورت.' });
    }
  });

  app.delete('/api/members/export-link/:token', (req: Request, res: Response) => {
    const token = typeof req.params.token === 'string' ? req.params.token : '';
    if (!SHARE_TOKEN_RE.test(token)) {
      res.status(400).json({ error: 'شناسه لینک نامعتبر است.' });
      return;
    }
    shareStore.delete(token);
    pruneAndPersistShareStore();
    res.json({ ok: true });
  });

  app.get('/api/members/share/:file', (req: Request, res: Response) => {
    const file = typeof req.params.file === 'string' ? req.params.file : '';
    const match = file.match(/^([A-Za-z0-9_-]{3,64})\.(json|csv)$/);
    if (!match) {
      res.status(404).send('Not found');
      return;
    }
    pruneAndPersistShareStore();
    const entry = shareStore.get(match[1]);
    if (!entry) {
      res.status(404).send('Link expired or removed');
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');

    if (match[2] === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline; filename="cafe-members.csv"');
      res.send(`\uFEFF${entry.csvText}`);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="cafe-members.json"');
    res.send(entry.jsonText);
  });

  app.post('/api/members/push-url', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const format = req.body?.format === 'csv' ? 'csv' : 'json';
      const payloadText =
        typeof req.body?.payloadText === 'string' ? req.body.payloadText : '';

      if (!rawUrl || rawUrl.length > 2048) {
        res.status(400).json({ error: 'لطفاً یک لینک معتبر وارد کنید.' });
        return;
      }
      if (!payloadText.trim() || Buffer.byteLength(payloadText, 'utf8') > MAX_FETCH_BYTES) {
        res.status(400).json({ error: 'حجم داده‌های ارسالی نامعتبر است.' });
        return;
      }

      const normalizedUrl = normalizeExternalSyncUrl(rawUrl);
      const result = await pushPublicSyncText(normalizedUrl, format, payloadText);
      res.json({
        ok: true,
        status: result.status,
        resolvedUrl: result.resolvedUrl,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'خطا در ارسال اطلاعات به لینک مقصد.';
      res.status(400).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
