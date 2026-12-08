import type {
  Concept,
  Focus,
  Genre,
  GroupView,
  MarketTrendView,
  ReleaseType,
  ReleaseView,
  Stats,
} from '@label/shared-types';
import { BALANCE } from './balance.config';
import { marketAlignment } from './market';
import { clamp, round, type Rng } from './rng';

export type ReleaseTypeConfig = (typeof BALANCE.production.types)[ReleaseType];
export type ProducerTier = (typeof BALANCE.production.producerTiers)[number];

export function getProducerTier(level: number): ProducerTier {
  const tier = BALANCE.production.producerTiers.find((item) => item.level === level);
  if (!tier) throw new Error(`Unknown producer tier: ${level}`);
  return tier;
}

export function getReleaseTypeConfig(type: ReleaseType): ReleaseTypeConfig {
  return BALANCE.production.types[type];
}

export function productionCost(type: ReleaseType, budget: number, producerLevel: number): number {
  const typeConfig = getReleaseTypeConfig(type);
  if (!Number.isFinite(budget) || budget < typeConfig.minBudget || budget > typeConfig.maxBudget) {
    throw new Error(
      `Budget must be between ${typeConfig.minBudget.toLocaleString()} and ${typeConfig.maxBudget.toLocaleString()} Cr for a ${typeConfig.label.toLowerCase()}.`,
    );
  }
  return budget + getProducerTier(producerLevel).fee;
}

export function validateReleaseBudget(type: ReleaseType, budget: number): string | null {
  const typeConfig = getReleaseTypeConfig(type);
  if (!Number.isFinite(budget) || Math.round(budget) !== budget) return 'Budget must be a whole number.';
  if (budget < typeConfig.minBudget || budget > typeConfig.maxBudget) {
    return `A ${typeConfig.label.toLowerCase()} budget must be ${typeConfig.minBudget.toLocaleString()}–${typeConfig.maxBudget.toLocaleString()} Cr.`;
  }
  return null;
}

export function validateReleaseTitle(title: string): string | null {
  const trimmed = title.trim();
  if (trimmed.length < 2) return 'Release title must be at least 2 characters.';
  if (trimmed.length > BALANCE.production.titleMaxLength) {
    return `Release title must be ${BALANCE.production.titleMaxLength} characters or fewer.`;
  }
  return null;
}

export function vocalFit(stats: Stats, genre: Genre): number {
  const weights = BALANCE.production.genreWeights[genre];
  return round(
    stats.vocal * weights.vocal +
      stats.dance * weights.dance +
      stats.rap * weights.rap +
      stats.visual * weights.visual +
      stats.charisma * weights.charisma,
  );
}

export interface QualityInput {
  type: ReleaseType;
  budget: number;
  producerLevel: number;
  groupStats: Stats;
  chemistry: number;
  genre: Genre;
  focus: Focus;
  concept: Concept;
  trend?: Pick<MarketTrendView, 'dominantGenre' | 'dominantConcept' | 'modifier'>;
}

export interface QualityResult {
  quality: number;
  vocalFit: number;
  budgetRatio: number;
  producerSkill: number;
}

/**
 * Quality = f(composer skill, vocal fit, budget, chemistry, type) + RNG swing.
 * The result is clamped to the configured quality range.
 */
export function rollReleaseQuality(input: QualityInput, rng: Rng): QualityResult {
  const typeConfig = getReleaseTypeConfig(input.type);
  const q = BALANCE.production.quality;
  const tier = getProducerTier(input.producerLevel);
  const fit = vocalFit(input.groupStats, input.genre);
  const budgetRatio = clamp(
    (input.budget - typeConfig.minBudget) / (typeConfig.maxBudget - typeConfig.minBudget),
    0,
    1,
  );
  const focusBonus = BALANCE.focus[input.focus].trainingStat === 'charisma' ? 2 : 1;
  const trendBonus = input.trend
    ? marketAlignment(input.trend, input.genre, input.concept).qualityBonus
    : 0;
  const raw =
    q.base +
    tier.skill * q.skillWeight +
    budgetRatio * q.budgetWeight +
    fit * q.vocalFitWeight +
    input.chemistry * q.chemistryWeight +
    typeConfig.qualityBonus +
    focusBonus +
    trendBonus +
    rng.range(-q.rngSwing, q.rngSwing);
  return {
    quality: round(clamp(raw, q.min, q.max)),
    vocalFit: fit,
    budgetRatio: round(budgetRatio * 100),
    producerSkill: tier.skill,
  };
}

export interface ReleaseOutcome {
  streams: number;
  revenue: number;
  fandomGain: number;
  hypeGain: number;
  reputationGain: number;
  moraleGain: number;
}

export interface ReleaseResolutionInput {
  release: Pick<ReleaseView, 'type' | 'quality'>;
  group: Pick<GroupView, 'fandom' | 'hype'>;
  marketMultiplier?: number;
}

/** Pure release economics. Called on the authoritative weekly tick. */
export function resolveReleaseOutcome(input: ReleaseResolutionInput, rng: Rng): ReleaseOutcome {
  const typeConfig = getReleaseTypeConfig(input.release.type);
  const stream = BALANCE.production.streamFormula;
  const release = BALANCE.production.release;
  const marketMultiplier = input.marketMultiplier ?? 1;
  const swing = rng.range(1 - stream.rngSwing, 1 + stream.rngSwing);
  const effectiveFandom = Math.min(input.group.fandom, stream.fandomCap);
  const effectiveHype = Math.min(input.group.hype, stream.hypeCap);
  const streams = Math.max(
    0,
    Math.round(
      input.release.quality *
        (stream.base + effectiveFandom * stream.fandomWeight + effectiveHype * stream.hypeWeight) *
        typeConfig.streamMultiplier *
        marketMultiplier *
        swing,
    ),
  );
  return {
    streams,
    revenue: Math.round(streams * typeConfig.revenuePerStream),
    fandomGain: round(input.release.quality * release.fandomGainPerQuality),
    hypeGain: round(input.release.quality * release.hypeGainPerQuality),
    reputationGain: Math.round(input.release.quality * release.reputationGainPerQuality * 100) / 100,
    moraleGain: release.moraleGain,
  };
}

export function projectedReleaseWeek(currentWeek: number, type: ReleaseType): number {
  return currentWeek + getReleaseTypeConfig(type).productionWeeks;
}

export function producerLabel(level: number): string {
  return getProducerTier(level).label;
}
