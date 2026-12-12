/**
 * مسیر استاندارد تصاویر کارت سناریو (سرو از public/)
 *
 * public/assets/scenarios/<scenarioId>/card-back.png
 * public/assets/scenarios/<scenarioId>/roles/<roleSlug>.png
 */

export function scenarioCardBackPath(scenarioId: string): string {
  return `/assets/scenarios/${scenarioId}/card-back.png`;
}

export function scenarioRoleFacePath(scenarioId: string, roleSlug: string): string {
  return `/assets/scenarios/${scenarioId}/roles/${roleSlug}.png`;
}

/** نگاشت نام/شناسه نقش فارسی-انگلیسی به slug فایل */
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
  // id like bp-a-nato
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
