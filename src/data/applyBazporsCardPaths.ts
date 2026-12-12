import type { Scenario } from '../types/game';
import {
  roleNameToCardSlug,
  scenarioCardBackPath,
  scenarioRoleFacePath,
} from '../utils/scenarioCardAssets';

const SID = 'interrogator-bazpors';

/** پس از لود defaultScenarios، مسیر تصاویر ریپو را روی نقش‌های بازپرس می‌نشاند. */
export function applyBazporsCardPaths(scenario: Scenario): Scenario {
  if (scenario.id !== SID) return scenario;
  const nextTiers = { ...scenario.tiers };
  (Object.keys(nextTiers) as Array<keyof typeof nextTiers>).forEach((key) => {
    const tier = nextTiers[key];
    if (!tier) return;
    nextTiers[key] = {
      ...tier,
      roles: tier.roles.map((r) => ({
        ...r,
        cardFaceImage:
          r.cardFaceImage ||
          scenarioRoleFacePath(SID, roleNameToCardSlug(r.name) || roleNameToCardSlug(r.id)),
      })),
    };
  });
  return {
    ...scenario,
    roleCardBackImage: scenario.roleCardBackImage || scenarioCardBackPath(SID),
    tiers: nextTiers,
  };
}
