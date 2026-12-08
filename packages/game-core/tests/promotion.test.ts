import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  brandDealAudienceGains,
  brandDealIsAcceptable,
  createRng,
  decayGroupHype,
  generateBrandOffers,
  projectPerformance,
  resolvePerformance,
  socialPromotionOutcome,
} from '../src';

const group = { id: 'g1', image: 65, fandom: 20, hype: 30 };
const stats = { vocal: 60, dance: 65, rap: 40, visual: 60, charisma: 55 };

describe('social promotion', () => {
  it('turns spend into hype and fandom', () => {
    const outcome = socialPromotionOutcome(
      { spend: 1_000, chemistry: 60, groupHype: 20 },
      createRng('social-1'),
    );
    expect(outcome.hypeGain).toBeGreaterThan(0);
    expect(outcome.fandomGain).toBeGreaterThan(0);
    expect(outcome.hypeGain).toBeLessThanOrEqual(24);
  });

  it('can trigger a scandal with reputation and morale penalties', () => {
    const hasScandal = Array.from({ length: 50 }, (_, index) =>
      socialPromotionOutcome({ spend: 2_000, chemistry: 10, groupHype: 0 }, createRng(`scandal-${index}`)),
    ).some((outcome) => outcome.scandal);
    expect(hasScandal).toBe(true);
  });
});

describe('brand deals', () => {
  it('generates deterministic offers in configured ranges', () => {
    const first = generateBrandOffers({ group, week: 4 });
    const second = generateBrandOffers({ group, week: 4 });
    expect(first).toEqual(second);
    expect(first).toHaveLength(BALANCE.promotion.brand.offerCount);
    for (const offer of first) {
      expect(offer.value).toBeGreaterThanOrEqual(BALANCE.promotion.brand.minValue);
      expect(offer.value).toBeLessThanOrEqual(BALANCE.promotion.brand.maxValue);
      expect(offer.imageFit).toBeGreaterThanOrEqual(0);
      expect(offer.imageFit).toBeLessThanOrEqual(100);
    }
  });

  it('checks image fit and translates payouts into audience gains', () => {
    expect(brandDealIsAcceptable({ ...generateBrandOffers({ group, week: 4 })[0]!, imageFit: 90 })).toBe(true);
    expect(
      brandDealIsAcceptable({
        ...generateBrandOffers({ group, week: 4 })[0]!,
        imageFit: BALANCE.promotion.brand.minImageFit - 1,
      }),
    ).toBe(false);
    const gains = brandDealAudienceGains({ value: 20_000, imageFit: 70 });
    expect(gains.hype).toBeGreaterThan(0);
    expect(gains.fandom).toBeGreaterThan(0);
    expect(gains.reputation).toBeGreaterThan(0);
  });
});

describe('performances and decay', () => {
  it('projects live-skill revenue for each venue', () => {
    for (const venue of ['INTIMATE', 'THEATER', 'ARENA'] as const) {
      const projection = projectPerformance(venue, stats, group);
      expect(projection.estimatedRevenue).toBeGreaterThan(projection.cost);
      expect(projection.liveSkill).toBeGreaterThan(0);
    }
  });

  it('resolves deterministic revenue within the swing', () => {
    const first = resolvePerformance('THEATER', stats, group, createRng('performance-1'));
    const second = resolvePerformance('THEATER', stats, group, createRng('performance-1'));
    expect(first).toEqual(second);
    expect(first.revenue).toBeGreaterThan(0);
  });

  it('decays hype each week but never below zero', () => {
    expect(decayGroupHype(100)).toBe(92);
    expect(decayGroupHype(0)).toBe(0);
  });
});
