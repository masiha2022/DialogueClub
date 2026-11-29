import { CafeMember } from '../types/game';

interface AvatarPalette {
  bg1: string;
  bg2: string;
  skin: string;
  hair: string;
  shirt: string;
  style: 'short' | 'wavy' | 'hijab' | 'beard' | 'glasses' | 'bun';
}

const AVATAR_PALETTES: AvatarPalette[] = [
  { bg1: '#1E293B', bg2: '#334155', skin: '#F1C29B', hair: '#1F1A17', shirt: '#E5A93C', style: 'beard' },
  { bg1: '#312E81', bg2: '#4F46E5', skin: '#F5CBA7', hair: '#2C1E16', shirt: '#F43F5E', style: 'hijab' },
  { bg1: '#064E3B', bg2: '#059669', skin: '#E6B18A', hair: '#241C18', shirt: '#3B82F6', style: 'glasses' },
  { bg1: '#701A75', bg2: '#A21CAF', skin: '#F7D3B5', hair: '#3B2314', shirt: '#F59E0B', style: 'wavy' },
  { bg1: '#7C2D12', bg2: '#C2410C', skin: '#DDA67D', hair: '#1A1715', shirt: '#10B981', style: 'short' },
  { bg1: '#134E4A', bg2: '#0F766E', skin: '#F3C8A4', hair: '#2A1B12', shirt: '#8B5CF6', style: 'bun' },
  { bg1: '#1E3A8A', bg2: '#2563EB', skin: '#E5AF88', hair: '#1C1917', shirt: '#EF4444', style: 'beard' },
  { bg1: '#881337', bg2: '#BE123C', skin: '#F6CFB0', hair: '#311E14', shirt: '#06B6D4', style: 'wavy' },
  { bg1: '#365314', bg2: '#4D7C0F', skin: '#E8B892', hair: '#211B18', shirt: '#F97316', style: 'short' },
  { bg1: '#4C1D95', bg2: '#6D28D9', skin: '#F4C9A8', hair: '#2B1D14', shirt: '#EC4899', style: 'hijab' },
];

export function buildPortraitAvatarDataUrl(index: number): string {
  const p = AVATAR_PALETTES[((index % AVATAR_PALETTES.length) + AVATAR_PALETTES.length) % AVATAR_PALETTES.length];

  const hairBack =
    p.style === 'hijab'
      ? `<path d="M22 46 C22 22 74 22 74 46 L78 88 L18 88 Z" fill="${p.shirt}" opacity="0.92"/>`
      : p.style === 'wavy'
      ? `<path d="M24 44 C24 22 72 22 72 44 L74 68 C68 72 62 66 60 60 L36 60 C34 66 28 72 22 68 Z" fill="${p.hair}"/>`
      : p.style === 'bun'
      ? `<circle cx="48" cy="21" r="10" fill="${p.hair}"/><path d="M26 44 C26 24 70 24 70 44 Z" fill="${p.hair}"/>`
      : '';

  const hairFront =
    p.style === 'hijab'
      ? `<path d="M29 44 C29 27 67 27 67 44 C64 36 56 33 48 33 C40 33 32 36 29 44 Z" fill="${p.shirt}"/>`
      : `<path d="M29 43 C29 25 67 25 67 43 C62 34 54 32 48 32 C41 32 33 35 29 43 Z" fill="${p.hair}"/>`;

  const beard =
    p.style === 'beard'
      ? `<path d="M33 50 C33 63 40 69 48 69 C56 69 63 63 63 50 C60 56 54 59 48 59 C42 59 36 56 33 50 Z" fill="${p.hair}" opacity="0.88"/>`
      : '';

  const glasses =
    p.style === 'glasses'
      ? `<g stroke="#1E293B" stroke-width="2" fill="rgba(255,255,255,0.22)">
           <rect x="33" y="42" width="12" height="9" rx="3"/>
           <rect x="51" y="42" width="12" height="9" rx="3"/>
           <line x1="45" y1="46" x2="51" y2="46"/>
         </g>`
      : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="96" height="96" fill="url(#g)"/>
    <circle cx="76" cy="20" r="22" fill="rgba(255,255,255,0.06)"/>
    ${hairBack}
    <path d="M20 96 C22 75 34 69 48 69 C62 69 74 75 76 96 Z" fill="${p.shirt}"/>
    <rect x="42" y="61" width="12" height="12" rx="5" fill="${p.skin}"/>
    <ellipse cx="48" cy="47" rx="16" ry="19" fill="${p.skin}"/>
    <circle cx="42" cy="46.5" r="2" fill="#1E293B"/>
    <circle cx="54" cy="46.5" r="2" fill="#1E293B"/>
    <path d="M43 55 Q48 59 53 55" fill="none" stroke="#9A5B42" stroke-width="2" stroke-linecap="round"/>
    ${beard}
    ${hairFront}
    ${glasses}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_CAFE_MEMBERS: CafeMember[] = [
  {
    id: 'cafe-member-1',
    name: 'علی محمدی',
    phone: '09123451001',
    gender: 'male',
    birthDate: '1375/09/08',
    avatarUrl: buildPortraitAvatarDataUrl(0),
    createdAt: 1700000000001,
  },
  {
    id: 'cafe-member-2',
    name: 'سارا رضایی',
    phone: '09123451002',
    gender: 'female',
    birthDate: '1378/03/15',
    avatarUrl: buildPortraitAvatarDataUrl(1),
    createdAt: 1700000000002,
  },
  {
    id: 'cafe-member-3',
    name: 'امیرحسین کریمی',
    phone: '09123451003',
    gender: 'male',
    birthDate: '1373/11/22',
    avatarUrl: buildPortraitAvatarDataUrl(2),
    createdAt: 1700000000003,
  },
  {
    id: 'cafe-member-4',
    name: 'نیلوفر مرادی',
    phone: '09123451004',
    gender: 'female',
    birthDate: '1379/07/04',
    avatarUrl: buildPortraitAvatarDataUrl(3),
    createdAt: 1700000000004,
  },
  {
    id: 'cafe-member-5',
    name: 'رضا احمدی',
    phone: '09123451005',
    gender: 'male',
    birthDate: '1371/01/19',
    avatarUrl: buildPortraitAvatarDataUrl(4),
    createdAt: 1700000000005,
  },
  {
    id: 'cafe-member-6',
    name: 'مریم حسینی',
    phone: '09123451006',
    gender: 'female',
    birthDate: '1377/09/25',
    avatarUrl: buildPortraitAvatarDataUrl(5),
    createdAt: 1700000000006,
  },
  {
    id: 'cafe-member-7',
    name: 'حسین جعفری',
    phone: '09123451007',
    gender: 'male',
    birthDate: '1374/05/12',
    avatarUrl: buildPortraitAvatarDataUrl(6),
    createdAt: 1700000000007,
  },
  {
    id: 'cafe-member-8',
    name: 'نازنین کاظمی',
    phone: '09123451008',
    gender: 'female',
    birthDate: '1380/02/08',
    avatarUrl: buildPortraitAvatarDataUrl(7),
    createdAt: 1700000000008,
  },
  {
    id: 'cafe-member-9',
    name: 'مهدی صادقی',
    phone: '09123451009',
    gender: 'male',
    birthDate: '1376/08/18',
    avatarUrl: buildPortraitAvatarDataUrl(8),
    createdAt: 1700000000009,
  },
  {
    id: 'cafe-member-10',
    name: 'پریسا نوری',
    phone: '09123451010',
    gender: 'female',
    birthDate: '1378/12/10',
    avatarUrl: buildPortraitAvatarDataUrl(9),
    createdAt: 1700000000010,
  },
];
