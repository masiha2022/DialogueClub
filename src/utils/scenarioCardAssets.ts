/**
 * مسیر و چرخه حیات تصاویر کارت سناریو
 *
 * فایل‌های استاتیک ریپو: public/assets/scenarios/<id>/...
 * کپی/حذف در runtime فقط روی فیلدهای Scenario و نقش‌ها اعمال می‌شود
 * (فایل‌های public از کلاینت قابل ساخت/حذف در git نیستند).
 */

import type { Scenario, RoleDefinition } from '../types/game';

export function scenarioCardBackPath(scenarioId: string): string {
  return `/assets/scenarios/${scenarioId}/card-back.png`;
}

export function scenarioRoleFacePath(scenarioId: string, roleSlug: string): string {
  return `/assets/scenarios/${scenarioId}/roles/${roleSlug}.png`;
}

export function roleNameToCardSlug(roleNameOrId: string): string {
  const raw = roleNameOrId.trim().toLowerCase();
  const map: Record<string, string> = {
    بازپرس: 'interrogator',
    interrogator: 'interrogator',
    'محقق (هانتر)': 'hunter',
    محقق: 'hunter',
    هانتر: 'hunter',
    hunter: 'hunter',
    'رئیس مافیا': 'godfather',
    پدرخوانده: 'godfather',
    godfather: 'godfather',
    boss: 'godfather',
    شیاد: 'fraud',
    fraud: 'fraud',
    deceiver: 'fraud',
    'مافیای ساده': 'mafia',
    مافیا: 'mafia',
    mafia: 'mafia',
    کارآگاه: 'detective',
    detective: 'detective',
    پزشک: 'doctor',
    'پزشک شهر': 'doctor',
    doctor: 'doctor',
    'شهروند ساده': 'citizen',
    شهروند: 'citizen',
    citizen: 'citizen',
    ناتو: 'nato',
    nato: 'nato',
    'تک‌تیرانداز': 'sniper',
    تکتیرانداز: 'sniper',
    sniper: 'sniper',
    روئین‌تن: 'roointan',
    'روئین تن': 'roointan',
    roointan: 'roointan',
  };
  if (map[roleNameOrId.trim()]) return map[roleNameOrId.trim()];
  if (map[raw]) return map[raw];
  const parts = raw.split('-');
  const last = parts[parts.length - 1];
  if (map[last]) return map[last];
  if (last === 'boss') return 'godfather';
  if (last === 'deceiver') return 'fraud';
  return last.replace(/[^a-z0-9]+/g, '') || 'role';
}

export function defaultFaceForRole(
  scenarioId: string,
  role: { id: string; name: string; cardFaceImage?: string }
): string | undefined {
  if (role.cardFaceImage) return role.cardFaceImage;
  const slug = roleNameToCardSlug(role.name) || roleNameToCardSlug(role.id);
  return scenarioRoleFacePath(scenarioId, slug);
}

/** آیا URL مربوط به پوشه کارت همین سناریو است؟ */
export function isScenarioBundledCardPath(url: string | undefined, scenarioId: string): boolean {
  if (!url) return false;
  return url.includes(`/assets/scenarios/${scenarioId}/`);
}

function remapScenarioPath(url: string | undefined, fromId: string, toId: string): string | undefined {
  if (!url) return undefined;
  if (url.includes(`/assets/scenarios/${fromId}/`)) {
    return url.split(`/assets/scenarios/${fromId}/`).join(`/assets/scenarios/${toId}/`);
  }
  // data URL یا مسیر خارجی: همان را نگه دار (کپی منطقی)
  return url;
}

function remapRoleImages(roles: RoleDefinition[], fromId: string, toId: string): RoleDefinition[] {
  return roles.map((r) => ({
    ...r,
    cardFaceImage: remapScenarioPath(r.cardFaceImage, fromId, toId),
  }));
}

/**
 * هنگام ساخت سناریوی خالی: مسیرهای استاندارد را به‌صورت اختیاری پیش‌فرض نگذار
 * (تا وقتی فایل نباشد 404 ندهد) — فقط ساختار منطقی.
 */
export function onScenarioCreated(scenario: Scenario): Scenario {
  return {
    ...scenario,
    // عمداً خالی؛ کاربر از تنظیمات/ویرایشگر مسیر یا فایل می‌دهد
    roleCardBackImage: scenario.roleCardBackImage,
  };
}

/**
 * کپی سناریو: مسیرهای bundled به id جدید remap می‌شوند.
 * اگر فایل فیزیکی فقط برای id قدیم در public باشد، تا کپی فیزیکی در ریپو
 * همان مسیرهای جدید 404 می‌دهند مگر فایل‌ها هم کپی شوند.
 */
export function onScenarioDuplicated(source: Scenario, newId: string): Scenario {
  const fromId = source.id;
  const tiers = { ...source.tiers };
  (['basic', 'advanced', 'expert'] as const).forEach((key) => {
    const tier = tiers[key];
    if (!tier) return;
    tiers[key] = {
      ...tier,
      roles: remapRoleImages(tier.roles, fromId, newId),
    };
  });
  return {
    ...source,
    id: newId,
    roleCardBackImage: remapScenarioPath(source.roleCardBackImage, fromId, newId),
    roleCardFaceImage: remapScenarioPath(source.roleCardFaceImage, fromId, newId),
    tiers,
  };
}

/**
 * حذف سناریو: ارجاعات تصویر را پاک می‌کند (برای جلوگیری از نشت data URL در بکاپ‌های بعدی).
 * فایل‌های public باید دستی در ریپو حذف شوند.
 */
export function onScenarioDeleted(scenario: Scenario): Scenario {
  const tiers = { ...scenario.tiers };
  (['basic', 'advanced', 'expert'] as const).forEach((key) => {
    const tier = tiers[key];
    if (!tier) return;
    tiers[key] = {
      ...tier,
      roles: tier.roles.map((r) => {
        const { cardFaceImage: _c, ...rest } = r as RoleDefinition & { cardFaceImage?: string };
        return rest as RoleDefinition;
      }),
    };
  });
  const { roleCardBackImage: _b, roleCardFaceImage: _f, ...rest } = scenario;
  return { ...rest, tiers } as Scenario;
}

/** لیست مسیرهای نسبی پیشنهادی برای مستندسازی / اسکریپت ریپو */
export function listExpectedAssetPaths(scenarioId: string, roleNames: string[]): string[] {
  const paths = [
    `public/assets/scenarios/${scenarioId}/card-back.png`,
  ];
  for (const name of roleNames) {
    const slug = roleNameToCardSlug(name);
    paths.push(`public/assets/scenarios/${scenarioId}/roles/${slug}.png`);
  }
  return paths;
}

/**
 * اگر ترجیح فعال باشد و مسیر تصویر موجود باشد از آن استفاده کن.
 * وجود فایل با img onError در UI چک می‌شود؛ اینجا فقط تصمیم منطقی است.
 */
export function resolveCardFaceSrc(opts: {
  enabled: boolean;
  scenarioId: string;
  role: { id: string; name: string; cardFaceImage?: string };
}): string | null {
  if (!opts.enabled) return null;
  if (opts.role.cardFaceImage) return opts.role.cardFaceImage;
  return defaultFaceForRole(opts.scenarioId, opts.role) ?? null;
}

export function resolveCardBackSrc(opts: {
  enabled: boolean;
  scenarioId: string;
  scenarioBack?: string;
}): string | null {
  if (!opts.enabled) return null;
  return opts.scenarioBack || scenarioCardBackPath(opts.scenarioId);
}
