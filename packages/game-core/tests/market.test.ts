import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  generateMarketTrend,
  marketAlignment,
  releaseMarketMultiplier,
} from '../src';

describe('market trends', () => {
  it('generates deterministic weekly trends inside the configured range', () => {
    const first = generateMarketTrend('world-1', 7);
    const second = generateMarketTrend('world-1', 7);
    expect(first).toEqual(second);
    expect(first.week).toBe(7);
    expect(first.modifier).toBeGreaterThanOrEqual(BALANCE.market.modifierMin);
    expect(first.modifier).toBeLessThanOrEqual(BALANCE.market.modifierMax);
  });

  it('rewards genre and concept alignment', () => {
    const trend = { dominantGenre: 'POP' as const, dominantConcept: 'BRIGHT' as const, modifier: 1.1 };
    const aligned = marketAlignment(trend, 'POP', 'BRIGHT');
    const partial = marketAlignment(trend, 'POP', 'DARK');
    const off = marketAlignment(trend, 'ROCK', 'DARK');
    expect(aligned.qualityBonus).toBe(
      BALANCE.market.alignment.genreQualityBonus + BALANCE.market.alignment.conceptQualityBonus,
    );
    expect(aligned.revenueMultiplier).toBeGreaterThan(partial.revenueMultiplier);
    expect(partial.revenueMultiplier).toBeGreaterThan(off.revenueMultiplier);
  });

  it('applies the weekly modifier to release revenue', () => {
    const trend = { dominantGenre: 'POP' as const, dominantConcept: 'BRIGHT' as const, modifier: 1.2 };
    const aligned = releaseMarketMultiplier(trend, 'POP', 'BRIGHT');
    const off = releaseMarketMultiplier(trend, 'ROCK', 'DARK');
    expect(aligned).toBeGreaterThan(off);
    expect(aligned).toBeGreaterThan(1.2);
  });

  it('rotates between weeks', () => {
    const trends = Array.from({ length: 12 }, (_, index) => generateMarketTrend('world-rotate', index + 1));
    expect(new Set(trends.map((trend) => `${trend.dominantGenre}/${trend.dominantConcept}`)).size).toBeGreaterThan(1);
  });
});
