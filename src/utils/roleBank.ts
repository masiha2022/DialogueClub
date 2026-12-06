import {
  RoleBankItem,
  RoleDefinition,
  RoleScenarioVariant,
  RoleTeam,
  Scenario,
  ScenarioTierKey,
} from '../types/game';
import { inferRoleTeam } from './persian';

export interface RoleBankDefaultProfile {
  id: string;
  name: string;
  counterpartRole: string;
  alternateNames: string[];
  scenarioVariants: RoleScenarioVariant[];
}

export const DEFAULT_ROLE_BANK_PROFILES: RoleBankDefaultProfile[] = [
  {
    id: 'default-profile-godfather',
    name: 'رئیس مافیا',
    counterpartRole: 'کارآگاه · تکاور',
    alternateNames: ['پدرخوانده', 'آل کاپون'],
    scenarioVariants: [
      {
        scenarioId: 'classic-thief-mafia',
        scenarioName: 'مافیای کلاسیک و دزد (استاندارد جمعی)',
        specialAbility: 'دارای جلیقه محافظ در برابر اولین شلیک.',
      },
      {
        scenarioId: 'godfather-show',
        scenarioName: 'پدرخوانده (Godfather)',
        aliasName: 'پدرخوانده',
        specialAbility:
          'دارای زره شبانه در برابر اولین شلیک و قابلیت «حس ششم» روی نقش‌های کلیدی.',
      },
      {
        scenarioId: 'zodiac-killer',
        scenarioName: 'زودیاک (Zodiac)',
        aliasName: 'آل کاپون',
      },
      {
        scenarioId: 'interrogator-bazpors',
        scenarioName: 'بازپرس (Interrogator)',
        specialAbility:
          'یک بار قابلیت «سوداگری» (قربانی کردن یک هم‌تیمی مافیا برای خرید یک شهروند ساده).',
      },
    ],
  },
  {
    id: 'default-profile-doctor',
    name: 'پزشک',
    counterpartRole: 'مافیا (شلیک شب) · دکتر لکتر',
    alternateNames: ['پزشک شهر', 'دکتر شهر'],
    scenarioVariants: [
      {
        scenarioId: 'classic-thief-mafia',
        scenarioName: 'مافیای کلاسیک و دزد (استاندارد جمعی)',
        aliasName: 'پزشک شهر',
      },
      {
        scenarioId: 'godfather-show',
        scenarioName: 'پدرخوانده (Godfather)',
        aliasName: 'دکتر شهر',
        specialAbility:
          'تا پیش از رسیدن بازیکنان به ۸ نفر می‌تواند دو نفر را هم‌زمان درمان کند.',
      },
    ],
  },
  {
    id: 'default-profile-sniper',
    name: 'حرفه‌ای (تک‌تیرانداز)',
    counterpartRole: 'مافیا · دکتر لکتر · زودیاک',
    alternateNames: ['حرفه‌ای', 'تک‌تیرانداز'],
    scenarioVariants: [
      {
        scenarioId: 'godfather-show',
        scenarioName: 'پدرخوانده (Godfather)',
        aliasName: 'حرفه‌ای',
      },
      {
        scenarioId: 'zodiac-killer',
        scenarioName: 'زودیاک (Zodiac)',
        aliasName: 'حرفه‌ای',
        specialAbility:
          'شلیک به زودیاک (مستقل) اثری ندارد و هیچ‌کس کشته نمی‌شود.',
      },
      {
        scenarioId: 'interrogator-bazpors',
        scenarioName: 'بازپرس (Interrogator)',
        aliasName: 'تک‌تیرانداز',
      },
    ],
  },
  {
    id: 'default-profile-diehard',
    name: 'جان‌سخت',
    counterpartRole: 'مافیا (شلیک شب) · سوداگری',
    alternateNames: ['زره‌پوش (جان‌سخت)', 'روئین‌تن'],
    scenarioVariants: [
      {
        scenarioId: 'classic-thief-mafia',
        scenarioName: 'مافیای کلاسیک و دزد (استاندارد جمعی)',
        aliasName: 'زره‌پوش (جان‌سخت)',
        specialAbility: 'امکان درخواست استعلام تعداد مافیای خروجی را دارد.',
      },
      {
        scenarioId: 'godfather-show',
        scenarioName: 'پدرخوانده (Godfather)',
        aliasName: 'جان‌سخت',
        specialAbility:
          'در طول بازی ۲ بار می‌تواند استعلام وضعیت مافیای خروجی بگیرد.',
      },
      {
        scenarioId: 'interrogator-bazpors',
        scenarioName: 'بازپرس (Interrogator)',
        aliasName: 'روئین‌تن',
        specialAbility:
          'علاوه بر زره اول، در سوداگری مافیا هم قابل خریداری است.',
      },
    ],
  },
  {
    id: 'default-profile-mayor',
    name: 'شهردار',
    counterpartRole: 'مافیا / گرگینه (رأی‌گیری روز)',
    alternateNames: ['کدخدا (شهردار)'],
    scenarioVariants: [
      {
        scenarioId: 'classic-thief-mafia',
        scenarioName: 'مافیای کلاسیک و دزد (استاندارد جمعی)',
        specialAbility:
          'یک بار در بازی می‌تواند رأی اخراج روز را با افشای نقش خود لغو کند.',
      },
      {
        scenarioId: 'werewolf-village',
        scenarioName: 'گرگینه و دهکده (Werewolf)',
        aliasName: 'کدخدا (شهردار)',
        specialAbility: 'رأی او در رأی‌گیری روز دو رأی محاسبه می‌شود.',
      },
    ],
  },
  {
    id: 'default-profile-citizen',
    name: 'شهروند ساده',
    counterpartRole: 'مافیا / گرگینه',
    alternateNames: ['روستایی'],
    scenarioVariants: [
      {
        scenarioId: 'interrogator-bazpors',
        scenarioName: 'بازپرس (Interrogator)',
        specialAbility:
          'در صورت هدف قرار گرفتن در سوداگری مافیا، به تیم مافیا می‌پیوندد.',
      },
      {
        scenarioId: 'werewolf-village',
        scenarioName: 'گرگینه و دهکده (Werewolf)',
        aliasName: 'روستایی',
      },
    ],
  },
];

const DEFAULT_COUNTERPART_BY_ROLE_NAME: Record<string, string> = {
  'مافیای ساده': 'شهروند ساده · کارآگاه',
  'دکتر لکتر': 'پزشک شهر · حرفه‌ای (تک‌تیرانداز)',
  'دزد': 'کارآگاه · نگهبان',
  'ناتو': 'نقش‌های کلیدی شهر (در برابر نجات پزشک)',
  'مذاکره‌کننده': 'شهروند ساده (هدف مذاکره)',
  'گروگان‌گیر': 'نگهبان',
  'بمب‌گذار': 'محافظ',
  'شعبده‌باز': 'محافظ · نقش‌های دارای قابلیت شبانه',
  'شیاد': 'کارآگاه',
  'زودیاک (مستقل)': 'مافیا · حرفه‌ای · بمب‌گذار',
  'کارآگاه': 'رئیس مافیا · شیاد · دزد',
  'نگهبان': 'گروگان‌گیر · دزد',
  'محافظ': 'بمب‌گذار · شعبده‌باز · گرگینه',
  'تکاور': 'تیم مافیا (به‌ویژه رئیس مافیا)',
  'تفنگدار': 'مافیا و زودیاک (هدف تیر جنگی در روز)',
  'همشهری کین (کنستانتین)': 'بازیکنان اخراج‌شده (مافیا و شهر)',
  'اوشن (فراخوان)': 'مافیا (هم‌فکری شبانه شهروندان)',
  'بازپرس': 'مافیا (چالش میز بازپرسی)',
  'محقق (هانتر)': 'مافیا (شلیک شب)',
  'گرگینه': 'پیشگو · محافظ · شکارچی',
  'گرگینه آلفا': 'پیشگو · محافظ · شکارچی',
  'پیشگو': 'گرگینه · گرگینه آلفا',
  'جادوگر': 'گرگینه (نجات قربانی یا مسموم‌سازی)',
  'شکارچی': 'گرگینه (شلیک انتقامی هنگام خروج)',
};

export function lookupDefaultCounterpartRole(
  roleName: string,
  alternateNames: string[] = []
): string | undefined {
  const candidates = [roleName, ...alternateNames]
    .map((n) => n.trim())
    .filter(Boolean);

  for (const candidate of candidates) {
    const profile = DEFAULT_ROLE_BANK_PROFILES.find(
      (p) =>
        p.name === candidate ||
        p.alternateNames.includes(candidate) ||
        p.scenarioVariants.some((v) => v.aliasName === candidate)
    );
    if (profile?.counterpartRole) return profile.counterpartRole;
    if (DEFAULT_COUNTERPART_BY_ROLE_NAME[candidate]) {
      return DEFAULT_COUNTERPART_BY_ROLE_NAME[candidate];
    }
  }
  return undefined;
}

export function normalizePersianCompareText(text: string): string {
  return text
    .replace(/[ي]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ة]/g, 'ه')
    .replace(/[،؛:.!?؟«»()\[\]\-—–/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Returns true if `candidate` repeats or substantially overlaps with any text in `againstTexts`.
 */
export function isRedundantText(
  candidate: string | undefined,
  againstTexts: Array<string | undefined>
): boolean {
  const normCand = normalizePersianCompareText(candidate ?? '');
  if (!normCand) return true;

  const candWords = normCand.split(' ').filter((w) => w.length >= 2);

  for (const rawBase of againstTexts) {
    const normBase = normalizePersianCompareText(rawBase ?? '');
    if (!normBase) continue;
    if (normBase === normCand || normBase.includes(normCand)) {
      return true;
    }
    if (candWords.length >= 3) {
      const baseWordSet = new Set(normBase.split(' ').filter((w) => w.length >= 2));
      let overlap = 0;
      for (const word of candWords) {
        if (baseWordSet.has(word)) overlap += 1;
      }
      if (overlap / candWords.length >= 0.78) {
        return true;
      }
    }
  }

  return false;
}

export function sanitizeAlternateNames(
  raw: unknown,
  primaryName?: string
): string[] {
  if (!Array.isArray(raw)) return [];
  const primaryTrimmed = primaryName?.trim() ?? '';
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed === primaryTrimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function sanitizeScenarioVariants(raw: unknown): RoleScenarioVariant[] {
  if (!Array.isArray(raw)) return [];
  const result: RoleScenarioVariant[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const scenarioId =
      typeof obj.scenarioId === 'string' && obj.scenarioId.trim()
        ? obj.scenarioId.trim()
        : undefined;
    const scenarioName =
      typeof obj.scenarioName === 'string' ? obj.scenarioName.trim() : '';
    const aliasName =
      typeof obj.aliasName === 'string' && obj.aliasName.trim()
        ? obj.aliasName.trim()
        : undefined;
    const specialAbility =
      typeof obj.specialAbility === 'string' && obj.specialAbility.trim()
        ? obj.specialAbility.trim()
        : undefined;

    if (!scenarioName && !scenarioId) continue;
    if (!aliasName && !specialAbility) continue;

    const dedupeKey = scenarioId || scenarioName;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    result.push({
      ...(scenarioId ? { scenarioId } : {}),
      scenarioName: scenarioName || scenarioId || '',
      ...(aliasName ? { aliasName } : {}),
      ...(specialAbility ? { specialAbility } : {}),
    });
  }
  return result;
}

export function variantMatchesScenario(
  variant: RoleScenarioVariant,
  scenarioId?: string,
  scenarioName?: string
): boolean {
  if (
    scenarioId &&
    variant.scenarioId &&
    variant.scenarioId.trim() === scenarioId.trim()
  ) {
    return true;
  }
  if (
    scenarioName &&
    variant.scenarioName.trim() &&
    variant.scenarioName.trim() === scenarioName.trim()
  ) {
    return true;
  }
  return false;
}

export interface RoleUsageEntry {
  scenarioId: string;
  scenarioName: string;
  roleNamesInScenario: string[];
  specialAbility?: string;
  updatedAt: number;
}

export interface RoleScenarioDisplayItem {
  scenarioId?: string;
  scenarioName: string;
  aliasName?: string;
  specialAbility?: string;
  hasVariation: boolean;
}

export interface AggregatedRoleEntry {
  key: string;
  role: RoleDefinition;
  team: RoleTeam;
  bankItemId?: string;
  counterpartRole?: string;
  alternateNames: string[];
  scenarioVariants: RoleScenarioVariant[];
  usages: RoleUsageEntry[];
  scenarioDisplayItems: RoleScenarioDisplayItem[];
  latestUpdatedAt: number;
}

export function aggregateRoleBankEntries(
  scenarios: Scenario[],
  customBankRoles: RoleBankItem[]
): AggregatedRoleEntry[] {
  const entries: AggregatedRoleEntry[] = [];

  const userClaimedNames = new Set<string>();
  for (const item of customBankRoles) {
    const primary = item.name.trim();
    if (primary) userClaimedNames.add(primary);
    for (const alt of sanitizeAlternateNames(item.alternateNames, primary)) {
      userClaimedNames.add(alt);
    }
    for (const v of sanitizeScenarioVariants(item.scenarioVariants)) {
      if (v.aliasName) userClaimedNames.add(v.aliasName);
    }
  }

  const createEntryFromBankItem = (
    item: RoleBankItem,
    isUserBankItem: boolean
  ): AggregatedRoleEntry | null => {
    const primaryName = item.name.trim();
    if (!primaryName) return null;
    const scenarioVariants = sanitizeScenarioVariants(item.scenarioVariants);
    const alternateNames = sanitizeAlternateNames(
      [
        ...(item.alternateNames ?? []),
        ...scenarioVariants
          .map((v) => v.aliasName)
          .filter((n): n is string => Boolean(n)),
      ],
      primaryName
    );
    const counterpartRole =
      item.counterpartRole?.trim() ||
      lookupDefaultCounterpartRole(primaryName, alternateNames);

    const roleDef: RoleDefinition = {
      id: item.id,
      name: primaryName,
      count: 1,
      description: item.description ?? '',
      roleplayTip: item.roleplayTip,
      counterpartRole,
      alternateNames,
      scenarioVariants,
      color: item.color,
      icon: item.icon,
      team: item.team,
      inquiryOverride: item.inquiryOverride,
    };

    return {
      key: isUserBankItem ? `bank:${item.id}` : `profile:${primaryName}`,
      role: roleDef,
      team: inferRoleTeam(roleDef),
      bankItemId: isUserBankItem ? item.id : undefined,
      counterpartRole,
      alternateNames,
      scenarioVariants,
      usages: [],
      scenarioDisplayItems: [],
      latestUpdatedAt: item.updatedAt,
    };
  };

  // 1. Seed from user's saved RoleBankItems
  const sortedCustom = [...customBankRoles].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const item of sortedCustom) {
    const entry = createEntryFromBankItem(item, true);
    if (entry) entries.push(entry);
  }

  // 2. Seed built-in cross-scenario profiles when not claimed by user items
  for (const profile of DEFAULT_ROLE_BANK_PROFILES) {
    const profileAllNames = [
      profile.name,
      ...profile.alternateNames,
      ...profile.scenarioVariants
        .map((v) => v.aliasName)
        .filter((n): n is string => Boolean(n)),
    ].map((n) => n.trim());
    if (profileAllNames.some((n) => userClaimedNames.has(n))) {
      continue;
    }

    let baseRole: RoleDefinition | undefined;
    outer: for (const scenario of scenarios) {
      for (const tierKey of ['basic', 'advanced', 'expert'] as ScenarioTierKey[]) {
        for (const r of scenario.tiers[tierKey].roles) {
          if (profileAllNames.includes(r.name.trim())) {
            baseRole = r;
            break outer;
          }
        }
      }
    }
    if (!baseRole) continue;

    const seeded: RoleBankItem = {
      id: profile.id,
      name: profile.name,
      description: baseRole.description,
      roleplayTip: baseRole.roleplayTip,
      counterpartRole: baseRole.counterpartRole?.trim() || profile.counterpartRole,
      alternateNames: profile.alternateNames,
      scenarioVariants: profile.scenarioVariants,
      color: baseRole.color,
      icon: baseRole.icon,
      team: baseRole.team,
      inquiryOverride: baseRole.inquiryOverride,
      updatedAt: 0,
    };
    const entry = createEntryFromBankItem(seeded, false);
    if (entry) entries.push(entry);
  }

  const findMatchingEntry = (
    role: RoleDefinition,
    scenario: Scenario
  ): AggregatedRoleEntry | undefined => {
    const roleName = role.name.trim();
    if (!roleName) return undefined;

    const variantMatch = entries.find((entry) =>
      entry.scenarioVariants.some(
        (v) =>
          variantMatchesScenario(v, scenario.id, scenario.name) &&
          v.aliasName?.trim() === roleName
      )
    );
    if (variantMatch) return variantMatch;

    const primaryMatch = entries.find((entry) => entry.role.name.trim() === roleName);
    if (primaryMatch) return primaryMatch;

    const altMatch = entries.find((entry) =>
      entry.alternateNames.some((alt) => alt.trim() === roleName)
    );
    if (altMatch) return altMatch;

    const roleAlts = sanitizeAlternateNames(role.alternateNames, roleName);
    if (roleAlts.length > 0) {
      const reverseMatch = entries.find(
        (entry) =>
          roleAlts.includes(entry.role.name.trim()) ||
          entry.alternateNames.some((alt) => roleAlts.includes(alt.trim()))
      );
      if (reverseMatch) return reverseMatch;
    }

    return undefined;
  };

  // 3. Aggregate scenario roles (strictly at the SCENARIO level, never tier-by-tier)
  const tiers: ScenarioTierKey[] = ['basic', 'advanced', 'expert'];
  for (const scenario of scenarios) {
    for (const tierKey of tiers) {
      const tier = scenario.tiers[tierKey];
      for (const role of tier.roles) {
        const roleName = role.name.trim();
        if (!roleName) continue;

        let entry = findMatchingEntry(role, scenario);
        if (!entry) {
          const roleAlts = sanitizeAlternateNames(role.alternateNames, roleName);
          const roleVariants = sanitizeScenarioVariants(role.scenarioVariants);
          const counterpart =
            role.counterpartRole?.trim() ||
            lookupDefaultCounterpartRole(roleName, roleAlts);
          entry = {
            key: `role:${roleName}`,
            role: {
              ...role,
              counterpartRole: counterpart,
              alternateNames: roleAlts,
              scenarioVariants: roleVariants,
            },
            team: inferRoleTeam(role),
            counterpartRole: counterpart,
            alternateNames: roleAlts,
            scenarioVariants: roleVariants,
            usages: [],
            scenarioDisplayItems: [],
            latestUpdatedAt: scenario.updatedAt,
          };
          entries.push(entry);
        }

        const roleSpecial = role.specialAbility?.trim() || undefined;
        let usage = entry.usages.find((u) => u.scenarioId === scenario.id);
        if (!usage) {
          usage = {
            scenarioId: scenario.id,
            scenarioName: scenario.name,
            roleNamesInScenario: [roleName],
            specialAbility: roleSpecial,
            updatedAt: scenario.updatedAt,
          };
          entry.usages.push(usage);
        } else {
          if (!usage.roleNamesInScenario.includes(roleName)) {
            usage.roleNamesInScenario.push(roleName);
          }
          if (!usage.specialAbility && roleSpecial) {
            usage.specialAbility = roleSpecial;
          }
        }

        if (!entry.role.description.trim() && role.description.trim()) {
          entry.role = { ...entry.role, description: role.description };
        }
        if (!entry.role.roleplayTip?.trim() && role.roleplayTip?.trim()) {
          entry.role = { ...entry.role, roleplayTip: role.roleplayTip };
        }
        if (!entry.counterpartRole && role.counterpartRole?.trim()) {
          entry.counterpartRole = role.counterpartRole.trim();
          entry.role = { ...entry.role, counterpartRole: entry.counterpartRole };
        }
        for (const alt of sanitizeAlternateNames(role.alternateNames, entry.role.name)) {
          if (!entry.alternateNames.includes(alt)) {
            entry.alternateNames.push(alt);
          }
        }
        if (roleName !== entry.role.name.trim() && !entry.alternateNames.includes(roleName)) {
          entry.alternateNames.push(roleName);
        }
        if (roleSpecial) {
          const hasVar = entry.scenarioVariants.some((v) =>
            variantMatchesScenario(v, scenario.id, scenario.name)
          );
          if (!hasVar) {
            entry.scenarioVariants.push({
              scenarioId: scenario.id,
              scenarioName: scenario.name,
              ...(roleName !== entry.role.name.trim() ? { aliasName: roleName } : {}),
              specialAbility: roleSpecial,
            });
          }
        }
        if (scenario.updatedAt > entry.latestUpdatedAt) {
          entry.latestUpdatedAt = scenario.updatedAt;
        }
      }
    }
  }

  // 4. Finalize clean, non-repetitive scenarioDisplayItems (by scenario only)
  for (const entry of entries) {
    const primaryName = entry.role.name.trim();
    entry.alternateNames = sanitizeAlternateNames(
      [
        ...entry.alternateNames,
        ...entry.scenarioVariants
          .map((v) => v.aliasName)
          .filter((n): n is string => Boolean(n)),
        ...entry.usages.flatMap((u) => u.roleNamesInScenario),
      ],
      primaryName
    );
    entry.counterpartRole =
      entry.counterpartRole?.trim() ||
      lookupDefaultCounterpartRole(primaryName, entry.alternateNames);
    entry.role = {
      ...entry.role,
      counterpartRole: entry.counterpartRole,
      alternateNames: entry.alternateNames,
      scenarioVariants: entry.scenarioVariants,
    };

    const displayItems: RoleScenarioDisplayItem[] = [];
    const handledVariantIdx = new Set<number>();

    for (const usage of entry.usages) {
      const matchedVariantIdx = entry.scenarioVariants.findIndex((v) =>
        variantMatchesScenario(v, usage.scenarioId, usage.scenarioName)
      );
      const matchedVariant =
        matchedVariantIdx !== -1 ? entry.scenarioVariants[matchedVariantIdx] : undefined;
      if (matchedVariantIdx !== -1) handledVariantIdx.add(matchedVariantIdx);

      const distinctScenarioNames = usage.roleNamesInScenario.filter(
        (n) => n !== primaryName
      );
      const aliasName =
        matchedVariant?.aliasName && matchedVariant.aliasName !== primaryName
          ? matchedVariant.aliasName
          : distinctScenarioNames[0];

      const rawSpecial =
        matchedVariant?.specialAbility?.trim() || usage.specialAbility;
      const specialAbility =
        rawSpecial && !isRedundantText(rawSpecial, [entry.role.description])
          ? rawSpecial
          : undefined;

      const hasVariation = Boolean(aliasName || specialAbility);
      displayItems.push({
        scenarioId: usage.scenarioId,
        scenarioName: usage.scenarioName,
        aliasName,
        specialAbility,
        hasVariation,
      });
    }

    entry.scenarioVariants.forEach((variant, idx) => {
      if (handledVariantIdx.has(idx)) return;
      const aliasName =
        variant.aliasName && variant.aliasName !== primaryName
          ? variant.aliasName
          : undefined;
      const rawSpecial = variant.specialAbility?.trim();
      const specialAbility =
        rawSpecial && !isRedundantText(rawSpecial, [entry.role.description])
          ? rawSpecial
          : undefined;
      displayItems.push({
        scenarioId: variant.scenarioId,
        scenarioName: variant.scenarioName,
        aliasName,
        specialAbility,
        hasVariation: Boolean(aliasName || specialAbility),
      });
    });

    entry.scenarioDisplayItems = displayItems;
  }

  return entries.sort((a, b) => a.role.name.localeCompare(b.role.name, 'fa'));
}

export interface ResolvedRoleCardMeta {
  alternateNames: string[];
  specialAbility?: string;
  scenarioAliasName?: string;
  counterpartRole?: string;
}

/**
 * Resolves non-redundant alternate names, scenario special ability, and counterpart role
 * for any RoleDefinition card.
 */
export function resolveRoleCardMeta(
  role: RoleDefinition,
  scenarioId: string | undefined,
  scenarioName: string | undefined,
  customBankRoles: RoleBankItem[]
): ResolvedRoleCardMeta {
  const roleName = role.name.trim();

  const matchFromBank = customBankRoles.find((item) => {
    if (item.name.trim() === roleName) return true;
    if (sanitizeAlternateNames(item.alternateNames).includes(roleName)) return true;
    const vars = sanitizeScenarioVariants(item.scenarioVariants);
    return vars.some((v) => v.aliasName?.trim() === roleName);
  });

  const userClaimed = new Set<string>();
  for (const item of customBankRoles) {
    if (item.name.trim()) userClaimed.add(item.name.trim());
    for (const a of sanitizeAlternateNames(item.alternateNames)) userClaimed.add(a);
    for (const v of sanitizeScenarioVariants(item.scenarioVariants)) {
      if (v.aliasName) userClaimed.add(v.aliasName);
    }
  }

  const matchFromDefault = !matchFromBank
    ? DEFAULT_ROLE_BANK_PROFILES.find((profile) => {
        const allNames = [
          profile.name,
          ...profile.alternateNames,
          ...profile.scenarioVariants
            .map((v) => v.aliasName)
            .filter((n): n is string => Boolean(n)),
        ].map((n) => n.trim());
        if (allNames.some((n) => userClaimed.has(n))) return false;
        return allNames.includes(roleName);
      })
    : undefined;

  const variants = sanitizeScenarioVariants([
    ...(role.scenarioVariants ?? []),
    ...(matchFromBank?.scenarioVariants ?? []),
    ...(matchFromDefault?.scenarioVariants ?? []),
  ]);

  const matchedVariant = variants.find((v) =>
    variantMatchesScenario(v, scenarioId, scenarioName)
  );

  const allAlternateNames = sanitizeAlternateNames(
    [
      ...(role.alternateNames ?? []),
      ...(matchFromBank ? [matchFromBank.name, ...(matchFromBank.alternateNames ?? [])] : []),
      ...(matchFromDefault
        ? [matchFromDefault.name, ...matchFromDefault.alternateNames]
        : []),
      ...variants.map((v) => v.aliasName).filter((n): n is string => Boolean(n)),
    ],
    roleName
  );

  const rawSpecial =
    role.specialAbility?.trim() ||
    matchedVariant?.specialAbility?.trim() ||
    undefined;
  const specialAbility =
    rawSpecial && !isRedundantText(rawSpecial, [role.description])
      ? rawSpecial
      : undefined;

  const scenarioAliasName =
    matchedVariant?.aliasName && matchedVariant.aliasName.trim() !== roleName
      ? matchedVariant.aliasName.trim()
      : undefined;

  const counterpartRole =
    role.counterpartRole?.trim() ||
    matchFromBank?.counterpartRole?.trim() ||
    matchFromDefault?.counterpartRole ||
    lookupDefaultCounterpartRole(roleName, allAlternateNames);

  return {
    alternateNames: allAlternateNames,
    specialAbility,
    scenarioAliasName,
    counterpartRole,
  };
}
