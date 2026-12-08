import type {
  AwardCategoryKey,
  AwardCategoryView,
  AwardNomineeView,
  AwardShowView,
  Concept,
  Genre,
  ReleaseStatus,
  ReleaseType,
} from '@label/shared-types';
import { BALANCE } from './balance.config';
import { marketAlignment } from './market';
import { clamp, createRng, round, type Rng } from './rng';

export interface AwardReleaseInput {
  id: string;
  title: string;
  type: ReleaseType;
  quality: number;
  releaseWeek: number;
  status: ReleaseStatus;
  genre: Genre;
  concept: Concept;
}

export interface AwardGroupInput {
  id: string;
  name: string;
  fandom: number;
  hype: number;
  releases: AwardReleaseInput[];
}

export interface AwardCompanyInput {
  id: string;
  name: string;
  reputation: number;
  groups: AwardGroupInput[];
}

export interface AwardScoreInput {
  quality: number;
  fandom: number;
  hype: number;
  reputation: number;
  trendBonus?: number;
  sabotagePenalty?: number;
}

/**
 * Spec formula:
 * quality*0.4 + fandom*0.25 + hype*0.2 + reputation*0.15
 * + trendBonus - sabotagePenalty
 *
 * Fandom, hype and reputation are clamped to 0–100 for award purposes.
 */
export function computeAwardScore(input: AwardScoreInput): number {
  const weights = BALANCE.awards.weights;
  return round(
    clamp(input.quality, 0, 100) * weights.quality +
      clamp(input.fandom, 0, 100) * weights.fandom +
      clamp(input.hype, 0, 100) * weights.hype +
      clamp(input.reputation, 0, 100) * weights.reputation +
      (input.trendBonus ?? 0) -
      (input.sabotagePenalty ?? 0),
  );
}

export interface AwardTrend {
  dominantGenre: Genre;
  dominantConcept: Concept;
  modifier: number;
}

export interface BuildAwardShowInput {
  id: string;
  week: number;
  season: number;
  companies: AwardCompanyInput[];
  trend?: AwardTrend;
}

function bestRelease(group: AwardGroupInput): AwardReleaseInput | null {
  const released = group.releases.filter((release) => release.status === 'RELEASED');
  return released.sort((a, b) => b.quality - a.quality)[0] ?? null;
}

function trendBonusFor(
  release: AwardReleaseInput | null,
  trend: AwardTrend | undefined,
): number {
  if (!trend || !release) return 0;
  const alignment = marketAlignment(trend, release.genre, release.concept);
  const bonus =
    alignment.awardBonus + (alignment.genreAligned ? BALANCE.awards.trendBonus : 0);
  return round(bonus * clamp(trend.modifier, 0.8, 1.3));
}

function seasonWindow(week: number, season: number): { start: number; end: number } {
  const interval = BALANCE.awards.intervalWeeks;
  return {
    start: (season - 1) * interval + 1,
    end: Math.max(week, season * interval),
  };
}

function groupNominees(
  companies: AwardCompanyInput[],
  category: AwardCategoryKey,
  trend?: AwardTrend,
): AwardNomineeView[] {
  return companies.flatMap((company) =>
    company.groups.map((group) => {
      const release = bestRelease(group);
      return {
        id: `${category}:${company.id}:${group.id}`,
        companyId: company.id,
        companyName: company.name,
        groupId: group.id,
        groupName: group.name,
        releaseId: release?.id,
        label: group.name,
        quality: release?.quality ?? BALANCE.awards.noReleaseQuality,
        score: computeAwardScore({
          quality: release?.quality ?? BALANCE.awards.noReleaseQuality,
          fandom: group.fandom,
          hype: group.hype,
          reputation: company.reputation,
          trendBonus: trendBonusFor(release, trend),
        }),
      };
    }),
  );
}

function releaseNominees(
  companies: AwardCompanyInput[],
  category: AwardCategoryKey,
  type: ReleaseType,
  season: number,
  showWeek: number,
  trend?: AwardTrend,
): AwardNomineeView[] {
  const window = seasonWindow(showWeek, season);
  return companies.flatMap((company) =>
    company.groups.flatMap((group) =>
      group.releases
        .filter(
          (release) =>
            release.status === 'RELEASED' &&
            release.type === type &&
            release.releaseWeek >= window.start &&
            release.releaseWeek <= window.end,
        )
        .map((release) => ({
          id: `${category}:${company.id}:${release.id}`,
          companyId: company.id,
          companyName: company.name,
          groupId: group.id,
          groupName: group.name,
          releaseId: release.id,
          label: release.title,
          quality: release.quality,
          score: computeAwardScore({
            quality: release.quality,
            fandom: group.fandom,
            hype: group.hype,
            reputation: company.reputation,
            trendBonus: trendBonusFor(release, trend),
          }),
        })),
    ),
  );
}

/** Builds nominee lists for all four categories. Deterministic, no winners yet. */
export function buildAwardShow(input: BuildAwardShowInput): AwardShowView {
  const categories: AwardCategoryView[] = [
    {
      key: 'GROUP_OF_YEAR',
      label: BALANCE.awards.categories.GROUP_OF_YEAR,
      nominees: topNominees(groupNominees(input.companies, 'GROUP_OF_YEAR', input.trend)),
      winnerId: null,
    },
    {
      key: 'BEST_SINGLE',
      label: BALANCE.awards.categories.BEST_SINGLE,
      nominees: topNominees(
        releaseNominees(input.companies, 'BEST_SINGLE', 'SINGLE', input.season, input.week, input.trend),
      ),
      winnerId: null,
    },
    {
      key: 'BEST_ALBUM',
      label: BALANCE.awards.categories.BEST_ALBUM,
      nominees: topNominees(
        releaseNominees(input.companies, 'BEST_ALBUM', 'ALBUM', input.season, input.week, input.trend),
      ),
      winnerId: null,
    },
    {
      key: 'FAN_FAVORITE',
      label: BALANCE.awards.categories.FAN_FAVORITE,
      nominees: topNominees(groupNominees(input.companies, 'FAN_FAVORITE', input.trend)),
      winnerId: null,
    },
  ];
  return {
    id: input.id,
    season: input.season,
    week: input.week,
    status: 'NOMINATED',
    categories,
  };
}

function topNominees(nominees: AwardNomineeView[]): AwardNomineeView[] {
  return [...nominees]
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, BALANCE.awards.maxNominees);
}

export interface AwardReward {
  category: AwardCategoryKey;
  companyId: string;
  groupId: string;
  place: 'winner' | 'nominee';
  cash: number;
  hype: number;
  fandom: number;
  reputation: number;
  morale: number;
  attended: boolean;
}

export interface AwardResolution {
  show: AwardShowView;
  rewards: AwardReward[];
}

/** Picks category winners with a ±10% RNG swing and computes category rewards. */
export function resolveAwardShow(
  show: AwardShowView,
  rng: Rng,
  attendedGroupIds: Set<string> = new Set(),
): AwardResolution {
  const categories = show.categories.map((category) => {
    if (category.nominees.length === 0) return { ...category };
    const ranked = category.nominees
      .map((nominee) => ({
        nominee,
        adjusted: nominee.score * (1 + rng.range(-BALANCE.awards.rngSwing, BALANCE.awards.rngSwing)),
      }))
      .sort((a, b) => b.adjusted - a.adjusted || a.nominee.id.localeCompare(b.nominee.id));
    return {
      ...category,
      winnerId: ranked[0]!.nominee.id,
    };
  });

  const rewards: AwardReward[] = [];
  for (const category of categories) {
    for (const nominee of category.nominees) {
      const winner = category.winnerId === nominee.id;
      const base = winner ? BALANCE.awards.rewards.winner : BALANCE.awards.rewards.nominee;
      const attended = attendedGroupIds.has(nominee.groupId);
      const multiplier = winner && attended ? BALANCE.awards.attendanceRewardMultiplier : 1;
      rewards.push({
        category: category.key,
        companyId: nominee.companyId,
        groupId: nominee.groupId,
        place: winner ? 'winner' : 'nominee',
        cash: round(base.cash * multiplier),
        hype: round(base.hype * multiplier),
        fandom: round(base.fandom * multiplier),
        reputation: round(base.reputation * multiplier * 100) / 100,
        morale: round(base.morale * multiplier),
        attended,
      });
    }
  }

  return {
    show: {
      ...show,
      status: 'COMPLETED',
      categories,
    },
    rewards,
  };
}

export function nextAwardWeek(currentWeek: number): number {
  const interval = BALANCE.awards.intervalWeeks;
  return Math.ceil((currentWeek + 1) / interval) * interval;
}

export function awardSeasonForWeek(week: number): number {
  return Math.max(1, Math.ceil(week / BALANCE.awards.intervalWeeks));
}

export function isAwardAnnouncementWeek(week: number): boolean {
  const interval = BALANCE.awards.intervalWeeks;
  return week % interval === interval - BALANCE.awards.announceWeeksBefore;
}

export function isAwardCeremonyWeek(week: number): boolean {
  return week % BALANCE.awards.intervalWeeks === 0;
}

/** Test/demo helper: build and immediately resolve a show. */
export function simulateAwardShow(
  input: BuildAwardShowInput,
  seed: string,
): AwardResolution {
  const show = buildAwardShow(input);
  return resolveAwardShow(show, createRng(seed));
}
