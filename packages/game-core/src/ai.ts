import type { Concept, Focus, Genre, MarketTrendView, Stats } from '@label/shared-types';
import { BALANCE } from './balance.config';
import { releaseMarketMultiplier } from './market';
import { createRng, round, type Rng } from './rng';
import { rollReleaseQuality, resolveReleaseOutcome } from './production';

const AI_TITLES = [
  'Neon Weather',
  'Slow Motion',
  'Glass Parade',
  'Midnight Static',
  'Paper Crown',
  'Wild Signal',
  'Golden Hour',
  'Afterimage',
  'Satellite Heart',
  'Electric Bloom',
  'No Reply',
  'Velvet Noise',
];

const AI_CONCEPTS: Concept[] = ['BRIGHT', 'DARK', 'RETRO', 'FUTURISTIC', 'EMOTIONAL', 'REBEL'];

export interface AiGroupInput {
  id: string;
  name: string;
  chemistry: number;
  hype: number;
  fandom: number;
  memberStats: Stats[];
}

export interface AiWeekInput {
  companyId: string;
  name: string;
  genre: Genre;
  focus: Focus;
  reputation: number;
  cash: number;
  week: number;
  aggression: number;
  groups: AiGroupInput[];
  marketTrend?: MarketTrendView;
}

export interface AiProducedRelease {
  groupId: string;
  title: string;
  type: 'SINGLE';
  genre: Genre;
  concept: Concept;
  quality: number;
  budget: number;
  releaseWeek: number;
  streams: number;
  revenue: number;
  status: 'RELEASED';
}

export interface AiWeekResult {
  cash: number;
  reputation: number;
  groups: { id: string; hype: number; fandom: number }[];
  release: AiProducedRelease | null;
  log: string[];
}

function averageStats(stats: Stats[]): Stats {
  if (stats.length === 0) return { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 };
  const total = stats.reduce(
    (sum, item) => ({
      vocal: sum.vocal + item.vocal,
      dance: sum.dance + item.dance,
      rap: sum.rap + item.rap,
      visual: sum.visual + item.visual,
      charisma: sum.charisma + item.charisma,
    }),
    { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 },
  );
  return {
    vocal: Math.round(total.vocal / stats.length),
    dance: Math.round(total.dance / stats.length),
    rap: Math.round(total.rap / stats.length),
    visual: Math.round(total.visual / stats.length),
    charisma: Math.round(total.charisma / stats.length),
  };
}

/** Simple, deterministic rival-label policy evaluated on every world tick. */
export function simulateAiWeek(input: AiWeekInput, seed: string): AiWeekResult {
  const rng = createRng(seed);
  const config = BALANCE.ai;
  const groups = input.groups.map((group) => {
    const promotion = rng.range(config.promotionHypeMin, config.promotionHypeMax) * input.aggression;
    return {
      ...group,
      hype: Math.min(
        BALANCE.promotion.social.hypeCap,
        Math.round((group.hype + promotion) * (1 - BALANCE.promotion.weeklyHypeDecay) * 10) / 10,
      ),
    };
  });
  const averageHype = groups.length
    ? groups.reduce((total, group) => total + group.hype, 0) / groups.length
    : 0;
  const income = round(
    (config.baseIncome + input.reputation * config.incomePerReputation + averageHype * config.incomePerHype) *
      input.aggression,
  );
  let cash = input.cash + income - config.operatingCost;
  let reputation = Math.round((input.reputation + config.baseReputationGain * input.aggression) * 100) / 100;
  let release: AiProducedRelease | null = null;
  const log: string[] = [];

  const shouldRelease = groups.length > 0 && input.week % config.releaseEveryWeeks === 0;
  if (shouldRelease) {
    const group = [...groups].sort((a, b) => b.hype - a.hype)[0]!;
    const stats = averageStats(group.memberStats);
    const producerLevel = Math.max(1, Math.min(5, Math.round(1 + input.aggression * 2)));
    const producer = BALANCE.production.producerTiers[producerLevel - 1]!;
    const concept = rng.pick(AI_CONCEPTS);
    const quality = rollReleaseQuality(
      {
        type: 'SINGLE',
        budget: config.releaseBudget,
        producerLevel,
        groupStats: stats,
        chemistry: group.chemistry,
        genre: input.genre,
        focus: input.focus,
        concept,
        trend: input.marketTrend,
      },
      rng,
    );
    const cost = config.releaseBudget + producer.fee;
    const marketMultiplier = input.marketTrend
      ? releaseMarketMultiplier(input.marketTrend, input.genre, concept)
      : 1;
    const revenueOutcome = resolveReleaseOutcome(
      { release: { type: 'SINGLE', quality: quality.quality }, group, marketMultiplier },
      rng,
    );
    cash += revenueOutcome.revenue - cost;
    const updated = groups.find((item) => item.id === group.id)!;
    updated.fandom += revenueOutcome.fandomGain;
    updated.hype = Math.min(
      BALANCE.promotion.social.hypeCap,
      updated.hype + revenueOutcome.hypeGain,
    );
    reputation = Math.round((reputation + revenueOutcome.reputationGain) * 100) / 100;
    release = {
      groupId: group.id,
      title: rng.pick(AI_TITLES),
      type: 'SINGLE',
      genre: input.genre,
      concept,
      quality: quality.quality,
      budget: cost,
      releaseWeek: input.week,
      streams: revenueOutcome.streams,
      revenue: revenueOutcome.revenue,
      status: 'RELEASED',
    };
    log.push(
      `${input.name} released “${release.title}” by ${group.name} (Q${release.quality}); ${release.streams.toLocaleString()} streams.`,
    );
  }

  return {
    cash,
    reputation,
    groups: groups.map((group) => ({
      id: group.id,
      hype: group.hype,
      fandom: Math.round(group.fandom * 10) / 10,
    })),
    release,
    log: [
      `${input.name} earned ${income.toLocaleString()} Cr in weekly business.`,
      ...log,
    ],
  };
}

export function aiQualityRange(): { min: number; max: number } {
  return {
    min: BALANCE.production.quality.min,
    max: BALANCE.production.quality.max,
  };
}

export const AI_RELEASE_TYPE_BUDGET = BALANCE.ai.releaseBudget;

export function aiRng(seed: string): Rng {
  return createRng(seed);
}
