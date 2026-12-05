import { CAFE_MENU_CATEGORIES } from '../data/defaultCafeMenu';
import { CafeMenuCategory, CafeMenuItem } from '../types/game';
import { generateLocalId, toEnglishDigits } from './persian';
import { normalizeCafeMenuItems } from './storage';

const CATEGORY_LABEL_BY_ID = new Map<CafeMenuCategory, string>(
  CAFE_MENU_CATEGORIES.map((c) => [c.id, c.label])
);

function parseCategoryToken(raw: string): CafeMenuCategory {
  const clean = raw.trim().toLowerCase();
  if (clean === 'hot' || clean.includes('گرم')) return 'hot';
  if (clean === 'cold' || clean.includes('سرد')) return 'cold';
  if (clean === 'ice-cream' || clean === 'icecream' || clean.includes('بستنی')) {
    return 'ice-cream';
  }
  if (clean === 'hookah' || clean.includes('قلیان') || clean.includes('قلیون')) {
    return 'hookah';
  }
  if (clean === 'food' || clean.includes('غذا') || clean.includes('ساندویچ') || clean.includes('پیتزا')) {
    return 'food';
  }
  return 'hot';
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

export function serializeCafeMenuCsv(items: CafeMenuItem[]): string {
  const lines = [
    'دسته,نام,قیمت',
    ...items.map((item) =>
      [
        escapeCsvCell(CATEGORY_LABEL_BY_ID.get(item.category) ?? item.category),
        escapeCsvCell(item.name),
        String(Math.max(0, Math.round(item.price))),
      ].join(',')
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCafeMenuCsv(items: CafeMenuItem[]): void {
  const csv = serializeCafeMenuCsv(items);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dialogue-cafe-menu-${datePart}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseCafeMenuImport(rawText: string): CafeMenuItem[] {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('فایل منو خالی است.');
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const rawArray = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object'
      ? ((parsed as Record<string, unknown>).cafeMenu ??
          (parsed as Record<string, unknown>).items ??
          ((parsed as Record<string, unknown>).data as Record<string, unknown> | undefined)
            ?.cafeMenu)
      : null;

    if (!Array.isArray(rawArray)) {
      throw new Error('فرمت فایل منو معتبر نیست.');
    }
    const items = normalizeCafeMenuItems(rawArray);
    if (items.length === 0) {
      throw new Error('آیتم معتبری در فایل یافت نشد.');
    }
    return items;
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    throw new Error('فایل منو خالی است.');
  }

  const firstLine = lines[0];
  const delimiter = firstLine.includes(',')
    ? ','
    : firstLine.includes(';')
    ? ';'
    : firstLine.includes('\t')
    ? '\t'
    : '،';

  const result: CafeMenuItem[] = [];
  lines.forEach((line, idx) => {
    const cells = splitDelimitedLine(line, delimiter);
    if (idx === 0) {
      const joined = cells.join(' ').toLowerCase();
      if (
        (joined.includes('نام') || joined.includes('name')) &&
        (joined.includes('دسته') || joined.includes('category') || joined.includes('قیمت') || joined.includes('price'))
      ) {
        return;
      }
    }

    let category: CafeMenuCategory = 'hot';
    let name = '';
    let priceRaw = '';

    if (cells.length >= 3) {
      category = parseCategoryToken(cells[0]);
      name = cells[1].trim();
      priceRaw = cells[2];
    } else if (cells.length === 2) {
      name = cells[0].trim();
      priceRaw = cells[1];
    } else {
      name = cells[0].trim();
    }

    if (!name) return;
    const digits = toEnglishDigits(priceRaw).replace(/\D/g, '');
    const parsedPrice = digits ? Number.parseInt(digits, 10) : 0;
    result.push({
      id: generateLocalId('menu'),
      name,
      category,
      price: Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : 0,
    });
  });

  if (result.length === 0) {
    throw new Error('آیتم معتبری در فایل یافت نشد.');
  }

  return result;
}
