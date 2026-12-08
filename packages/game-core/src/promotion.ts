import type {
  BrandOfferView,
  GroupView,
  PerformanceVenue,
  Stats,
} from '@label/shared-types';
import { BALANCE } from './balance.config';
import { clamp, createRng, round, type Rng } from './rng';

const BRAND_NAMES = [
  'Nocturne Audio',
  'Aster Drinks',
  'Mono Athletics',
  'Prism Beauty',
  'Orbit Mobile',
  'Velvet Coffee',
  'Studio Nine',
  'Circuit Sneakers',
  'Lumen Cosmetics',
  'Paper Plane',
  'Northstar Hotels',
  'Cherry Arcade',
];

export interface SocialPromotionInput {
  spend: number;
  chemistry: number;
  groupHype: number;
}

export interface SocialPromotionOutcome {
  hypeGain: number;
  fandomGain: number;
  scandal: boolean;
  reputationDelta: number;
  moraleDelta: number;
  message: string;
}

export function socialPromotionOutcome(input: SocialPromotionInput, rng: Rng): SocialPromotionOutcome {
  const social = BALANCE.promotion.social;
  const spend = clamp(input.spend, social.minSpend, social.maxSpend);
  let hypeGain = round(spend * social.hypePerCr * 10) / 10;
  let fandomGain = round(spend * social.fandomPerCr * 10) / 10;
  const scandalChance = clamp(
    social.baseScandalChance +
      (spend / social.maxSpend) * social.spendScandalChance -
      input.chemistry * social.chemistryScandalReduction,
    0,
    0.2,
  );
  const scandal = rng.chance(scandalChance);
  if (scandal) {
    hypeGain = round(hypeGain * social.scandalHypeMultiplier * 10) / 10;
    fandomGain = round(fandomGain * social.scandalFandomMultiplier * 10) / 10;
  }
  return {
    hypeGain,
    fandomGain,
    scandal,
    reputationDelta: scandal ? -social.scandalReputationPenalty : 0,
    moraleDelta: scandal ? -social.scandalMoralePenalty : 0,
    message: scandal
      ? 'A backlash spilled across social feeds. The campaign still landed, but reputations took a hit.'
      : 'The campaign landed cleanly across social feeds.',
  };
}

export interface BrandOfferInput {
  group: Pick<GroupView, 'id' | 'image' | 'fandom' | 'hype'>;
  week: number;
}

/** Deterministic weekly brand offers. The server regenerates these to validate acceptance. */
export function generateBrandOffers(input: BrandOfferInput): BrandOfferView[] {
  const brand = BALANCE.promotion.brand;
  const rng = createRng(`${input.group.id}:brand:${input.week}`);
  const chosen: string[] = [];
  return Array.from({ length: brand.offerCount }, (_, index) => {
    let brandName = '';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = brandName = rng.pick(BRAND_NAMES);
      if (!chosen.includes(candidate)) {
        brandName = candidate;
        break;
      }
    }
    chosen.push(brandName);
    const value = round(
      clamp(
        brand.minValue +
          input.group.image * brand.imageWeight +
          input.group.fandom * brand.fandomWeight +
          input.group.hype * brand.hypeWeight +
          rng.range(0, brand.randomWeight),
        brand.minValue,
        brand.maxValue,
      ),
    );
    return {
      id: `offer:${input.week}:${input.group.id}:${index}`,
      brandName,
      value,
      durationWeeks: rng.int(brand.minDurationWeeks, brand.maxDurationWeeks),
      imageFit: round(clamp(input.group.image * 0.55 + rng.range(0, 55), 0, 100)),
    };
  });
}

export function brandDealIsAcceptable(offer: BrandOfferView): boolean {
  return offer.imageFit >= BALANCE.promotion.brand.minImageFit;
}

export function brandDealAudienceGains(
  offer: Pick<BrandOfferView, 'value' | 'imageFit'>,
): { hype: number; fandom: number; reputation: number } {
  const brand = BALANCE.promotion.brand;
  return {
    hype: round((offer.value / brand.hypeDivisor) * 10) / 10,
    fandom: round((offer.value / brand.fandomDivisor) * 10) / 10,
    reputation: Math.round((offer.value / brand.reputationDivisor) * 100) / 100,
  };
}

export interface PerformanceProjection {
  venue: PerformanceVenue;
  liveSkill: number;
  staminaCost: number;
  cost: number;
  estimatedRevenue: number;
  fandomGain: number;
  hypeGain: number;
  reputationGain: number;
}

export function liveSkill(stats: Stats): number {
  const weights = BALANCE.promotion.performance.liveSkillWeights;
  return round(stats.dance * weights.dance + stats.vocal * weights.vocal + stats.charisma * weights.charisma);
}

export function projectPerformance(
  venue: PerformanceVenue,
  stats: Stats,
  group: Pick<GroupView, 'fandom' | 'hype'>,
): PerformanceProjection {
  const config = BALANCE.promotion.performance;
  const venueConfig = config.venues[venue];
  const skill = liveSkill(stats);
  const revenueFactor = 1 + skill / 100 + group.fandom / 300 + group.hype / 150;
  return {
    venue,
    liveSkill: skill,
    staminaCost: venueConfig.staminaCost,
    cost: venueConfig.cost,
    estimatedRevenue: round(venueConfig.baseRevenue * revenueFactor),
    fandomGain: round(venueConfig.baseFandom * (0.75 + skill / 150 + group.hype / 300)),
    hypeGain: round(venueConfig.baseHype * (0.8 + skill / 100)),
    reputationGain: venueConfig.reputation,
  };
}

export interface PerformanceOutcome extends PerformanceProjection {
  revenue: number;
}

export function resolvePerformance(
  venue: PerformanceVenue,
  stats: Stats,
  group: Pick<GroupView, 'fandom' | 'hype'>,
  rng: Rng,
): PerformanceOutcome {
  const projection = projectPerformance(venue, stats, group);
  const swing = BALANCE.promotion.performance.revenueRngSwing;
  return {
    ...projection,
    revenue: Math.max(
      0,
      round(projection.estimatedRevenue * rng.range(1 - swing, 1 + swing)),
    ),
  };
}

export function decayGroupHype(hype: number): number {
  const kept = 1 - BALANCE.promotion.weeklyHypeDecay;
  return Math.max(0, Math.round(hype * kept * 10) / 10);
}
