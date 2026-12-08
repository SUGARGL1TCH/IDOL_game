import type { Concept, Genre, MarketTrendView } from '@label/shared-types';
import { CONCEPTS, GENRES } from '@label/shared-types';
// Re-exported types are declared in shared-types.
import { BALANCE } from './balance.config';
import { createRng, round } from './rng';

/** Deterministic weekly genre/concept rotation for a world. */
export function generateMarketTrend(worldSeed: string, week: number): MarketTrendView {
  const rng = createRng(`${worldSeed}:market:${week}`);
  return {
    week,
    dominantGenre: rng.pick(GENRES) as Genre,
    dominantConcept: rng.pick(CONCEPTS) as Concept,
    modifier: Math.round(rng.range(BALANCE.market.modifierMin, BALANCE.market.modifierMax) * 100) / 100,
  };
}

export interface MarketAlignment {
  genreAligned: boolean;
  conceptAligned: boolean;
  qualityBonus: number;
  revenueMultiplier: number;
  awardBonus: number;
}

export function marketAlignment(
  trend: Pick<MarketTrendView, 'dominantGenre' | 'dominantConcept' | 'modifier'>,
  genre: Genre,
  concept: Concept,
): MarketAlignment {
  const config = BALANCE.market.alignment;
  const genreAligned = genre === trend.dominantGenre;
  const conceptAligned = concept === trend.dominantConcept;
  return {
    genreAligned,
    conceptAligned,
    qualityBonus: (genreAligned ? config.genreQualityBonus : 0) + (conceptAligned ? config.conceptQualityBonus : 0),
    revenueMultiplier:
      (genreAligned ? config.genreRevenueBonus : 0) +
      (conceptAligned ? config.conceptRevenueBonus : 0),
    awardBonus:
      (genreAligned ? config.genreAwardBonus : 0) + (conceptAligned ? config.conceptAwardBonus : 0),
  };
}

export function releaseMarketMultiplier(
  trend: Pick<MarketTrendView, 'dominantGenre' | 'dominantConcept' | 'modifier'>,
  genre: Genre,
  concept: Concept,
): number {
  return round((1 + marketAlignment(trend, genre, concept).revenueMultiplier) * trend.modifier * 100) / 100;
}

export function marketLabel(trend: Pick<MarketTrendView, 'dominantGenre' | 'dominantConcept'>): string {
  return `${trend.dominantGenre} / ${trend.dominantConcept}`;
}
