import { buildOfflineQrSvgDataUrl } from './offlineQr';
/**
 * Compact shareable backup tokens + QR image URL helpers.
 * Large full-club JSON is not QR-friendly; we support:
 *  - short scenario-style tokens (already RN2:)
 *  - compact members snapshot (GCMB1:)
 *  - full backup: prefer file/Share; QR only when under size budget after compression
 */

const MEMBERS_PREFIX = 'GCMB1:';
const FULL_PREFIX = 'GCFB1:';
const QR_MAX_CHARS = 1800; // practical phone-camera limit for dense QR

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const b64 = padded + pad;
  const binary =
    typeof atob === 'function'
      ? atob(b64)
      : Buffer.from(b64, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export type QrBuildResult =
  | { ok: true; token: string; qrImageUrl: string; chars: number; kind: 'members' | 'full' }
  | { ok: false; reason: string; chars: number };

export function buildQrImageUrl(data: string, size = 280): string {
  const offline = buildOfflineQrSvgDataUrl(data);
  if (offline) return offline;
  // Online fallback only if offline SVG unavailable
  const encoded = encodeURIComponent(data);
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encoded}`;
}

/** Compact members list for QR (id, name, phones only). */
export function buildMembersQrToken(
  members: Array<{ id?: string; name: string; phone?: string; phones?: string[] }>
): QrBuildResult {
  const slim = members.map((m) => ({
    n: m.name,
    p: [m.phone, ...(m.phones ?? [])].filter(Boolean).slice(0, 3),
  }));
  const json = JSON.stringify({ v: 1, m: slim });
  const token = MEMBERS_PREFIX + utf8ToBase64Url(json);
  if (token.length > QR_MAX_CHARS) {
    return {
      ok: false,
      reason: `لیست اعضا برای QR خیلی بزرگ است (${token.length} نویسه). از فایل یا لینک استفاده کنید.`,
      chars: token.length,
    };
  }
  return {
    ok: true,
    token,
    qrImageUrl: buildQrImageUrl(token),
    chars: token.length,
    kind: 'members',
  };
}

/** Try full backup JSON as QR only if small enough. */
export function buildFullBackupQrToken(jsonText: string): QrBuildResult {
  const token = FULL_PREFIX + utf8ToBase64Url(jsonText);
  if (token.length > QR_MAX_CHARS) {
    return {
      ok: false,
      reason:
        'بکاپ کامل برای QR مناسب نیست. فایل را Share کنید یا روی Drive با لینک Anyone بگذارید.',
      chars: token.length,
    };
  }
  return {
    ok: true,
    token,
    qrImageUrl: buildQrImageUrl(token),
    chars: token.length,
    kind: 'full',
  };
}

export function tryParseQrToken(raw: string): { kind: 'members' | 'full'; json: string } | null {
  const t = raw.trim();
  if (t.startsWith(MEMBERS_PREFIX)) {
    return { kind: 'members', json: base64UrlToUtf8(t.slice(MEMBERS_PREFIX.length)) };
  }
  if (t.startsWith(FULL_PREFIX)) {
    return { kind: 'full', json: base64UrlToUtf8(t.slice(FULL_PREFIX.length)) };
  }
  return null;
}


/** Prefer sharing the raw token offline (no network QR image). */
export async function copyQrTokenToClipboard(token: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(token);
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}
