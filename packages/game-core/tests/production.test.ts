import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  createRng,
  productionCost,
  projectedReleaseWeek,
  resolveReleaseOutcome,
  rollReleaseQuality,
  validateReleaseBudget,
  validateReleaseTitle,
  vocalFit,
} from '../src';

const stats = { vocal: 60, dance: 55, rap: 50, visual: 65, charisma: 62 };
const qualityInput = {
  type: 'SINGLE' as const,
  budget: 9_000,
  producerLevel: 3,
  groupStats: stats,
  chemistry: 65,
  genre: 'POP' as const,
  focus: 'VOCAL' as const,
  concept: 'BRIGHT' as const,
};

describe('release production', () => {
  it('validates budgets against configured ranges', () => {
    expect(validateReleaseBudget('SINGLE', 4_000)).not.toBeNull();
    expect(validateReleaseBudget('SINGLE', 9_000)).toBeNull();
    expect(validateReleaseBudget('ALBUM', 60_001)).not.toBeNull();
    expect(validateReleaseBudget('ALBUM', 32_000)).toBeNull();
  });

  it('adds the producer fee to the production cost', () => {
    const tier = BALANCE.production.producerTiers[2]!;
    expect(productionCost('SINGLE', 9_000, tier.level)).toBe(9_000 + tier.fee);
  });

  it('rolls deterministic quality in the configured range', () => {
    const first = rollReleaseQuality(qualityInput, createRng('quality-1'));
    const second = rollReleaseQuality(qualityInput, createRng('quality-1'));
    expect(first).toEqual(second);
    expect(first.quality).toBeGreaterThanOrEqual(BALANCE.production.quality.min);
    expect(first.quality).toBeLessThanOrEqual(BALANCE.production.quality.max);
    expect(first.vocalFit).toBeGreaterThan(0);
  });

  it('rewards a bigger budget with better quality on average', () => {
    const low = Array.from({ length: 30 }, (_, index) =>
      rollReleaseQuality({ ...qualityInput, budget: 5_000 }, createRng(`low-${index}`)),
    );
    const high = Array.from({ length: 30 }, (_, index) =>
      rollReleaseQuality({ ...qualityInput, budget: 15_000 }, createRng(`high-${index}`)),
    );
    const average = (values: { quality: number }[]) =>
      values.reduce((total, item) => total + item.quality, 0) / values.length;
    expect(average(high)).toBeGreaterThan(average(low));
  });

  it('values genre-appropriate vocalists', () => {
    expect(vocalFit({ ...stats, vocal: 90 }, 'BALLAD')).toBeGreaterThan(
      vocalFit({ ...stats, vocal: 90 }, 'EDM'),
    );
  });

  it('schedules a single in one week and an album in two', () => {
    expect(projectedReleaseWeek(3, 'SINGLE')).toBe(4);
    expect(projectedReleaseWeek(3, 'ALBUM')).toBe(5);
  });

  it('generates positive streams, revenue and audience growth', () => {
    const outcome = resolveReleaseOutcome(
      { release: { type: 'SINGLE', quality: 60 }, group: { fandom: 10, hype: 20 } },
      createRng('release-1'),
    );
    expect(outcome.streams).toBeGreaterThan(0);
    expect(outcome.revenue).toBeGreaterThan(0);
    expect(outcome.fandomGain).toBeGreaterThan(0);
    expect(outcome.reputationGain).toBeGreaterThan(0);
  });

  it('validates release titles', () => {
    expect(validateReleaseTitle('A')).not.toBeNull();
    expect(validateReleaseTitle('Supernova')).toBeNull();
  });
});
