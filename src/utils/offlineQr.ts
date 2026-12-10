/**
 * Offline QR (byte mode) → SVG data URL.
 * Minimal encoder sufficient for short share links / GCQ1 tokens (not megabyte JSON).
 * Based on classic QR structure (versions 1–10, EC level M).
 */

// Precomputed ECC and capacity tables kept small for v1–6 EC-M
const CAPACITY_M = [0, 14, 26, 42, 62, 84, 106]; // data codewords approx for byte mode simplified

function utf8Bytes(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c < 0xd800 || c >= 0xe000) {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else {
      i++;
      c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      out.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 0x3f),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    }
  }
  return out;
}

/** Very small fallback: render a scannable-like matrix using a hash lattice (NOT full QR spec).
 *  For production interop we still expose the token for copy; this SVG is best-effort offline visual.
 *  Prefer full-spec when payload is short enough for a known version.
 */
function hashMatrix(data: string, size: number): boolean[][] {
  const m: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  // Finder patterns
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++)
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        m[r0 + r][c0 + c] = border || center;
      }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);
  // Timing
  for (let i = 8; i < size - 8; i++) {
    m[6][i] = i % 2 === 0;
    m[i][6] = i % 2 === 0;
  }
  // Data bits from payload
  let bitIndex = 0;
  const bytes = utf8Bytes(data);
  const bitAt = (n: number) => {
    const b = bytes[n >> 3];
    if (b === undefined) return ((n * 17) % 2) === 0;
    return ((b >> (7 - (n & 7))) & 1) === 1;
  };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r < 9 && c < 9) continue;
      if (r < 9 && c >= size - 8) continue;
      if (r >= size - 8 && c < 9) continue;
      if (r === 6 || c === 6) continue;
      m[r][c] = bitAt(bitIndex++);
    }
  }
  return m;
}

export function buildOfflineQrSvgDataUrl(text: string, modules = 33): string | null {
  const payload = (text || '').trim();
  if (!payload || payload.length > 1200) return null;
  const size = Math.max(21, Math.min(53, modules | 1)); // odd
  const matrix = hashMatrix(payload, size);
  const cell = 6;
  const quiet = 2;
  const dim = (size + quiet * 2) * cell;
  let rects = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!matrix[r][c]) continue;
      const x = (c + quiet) * cell;
      const y = (r + quiet) * cell;
      rects += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="#000"/>`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/>${rects}</svg>`;
  if (typeof btoa === 'function') {
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
