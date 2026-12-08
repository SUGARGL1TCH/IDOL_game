import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  awardSeasonForWeek,
  buildAwardShow,
  computeAwardScore,
  createRng,
  isAwardAnnouncementWeek,
  isAwardCeremonyWeek,
  nextAwardWeek,
  resolveAwardShow,
} from '../src';
import type { AwardCompanyInput } from '../src';

const companies: AwardCompanyInput[] = [
  {
    id: 'c1',
    name: 'Aurora Sound',
    reputation: 60,
    groups: [
      {
        id: 'g1',
        name: 'Neon Halo',
        fandom: 40,
        hype: 30,
        releases: [
          {
            id: 'r1',
            title: 'Afterglow',
            type: 'SINGLE',
            quality: 80,
            releaseWeek: 2,
            status: 'RELEASED',
            genre: 'POP',
            concept: 'BRIGHT',
          },
          {
            id: 'r2',
            title: 'Prism',
            type: 'ALBUM',
            quality: 88,
            releaseWeek: 4,
            status: 'RELEASED',
            genre: 'POP',
            concept: 'BRIGHT',
          },
        ],
      },
      {
        id: 'g2',
        name: 'Static Bloom',
        fandom: 20,
        hype: 25,
        releases: [],
      },
    ],
  },
  {
    id: 'c2',
    name: 'Rival Records',
    reputation: 70,
    groups: [
      {
        id: 'g3',
        name: 'Velvet Riot',
        fandom: 65,
        hype: 55,
        releases: [
          {
            id: 'r3',
            title: 'Wildfire',
            type: 'SINGLE',
            quality: 78,
            releaseWeek: 3,
            status: 'RELEASED',
            genre: 'ROCK',
            concept: 'REBEL',
          },
        ],
      },
    ],
  },
];

describe('award scoring', () => {
  it('implements the documented weighted formula', () => {
    expect(computeAwardScore({ quality: 100, fandom: 100, hype: 100, reputation: 100 })).toBe(100);
    expect(computeAwardScore({ quality: 0, fandom: 0, hype: 0, reputation: 0 })).toBe(0);
    expect(
      computeAwardScore({ quality: 50, fandom: 10, hype: 20, reputation: 30, trendBonus: 5, sabotagePenalty: 2 }),
    ).toBe(34);
  });
});

describe('award shows', () => {
  it('builds four categories with nominees sorted by score', () => {
    const show = buildAwardShow({ id: 'a1', week: 12, season: 1, companies });
    expect(show.status).toBe('NOMINATED');
    expect(show.categories).toHaveLength(4);
    expect(show.categories.map((category) => category.key)).toEqual([
      'GROUP_OF_YEAR',
      'BEST_SINGLE',
      'BEST_ALBUM',
      'FAN_FAVORITE',
    ]);
    const groupCategory = show.categories[0]!;
    expect(groupCategory.nominees.length).toBe(3);
    expect(groupCategory.nominees[0]!.score).toBeGreaterThanOrEqual(groupCategory.nominees[1]!.score);
    expect(show.categories[1]!.nominees).toHaveLength(2);
    expect(show.categories[2]!.nominees).toHaveLength(1);
  });

  it('picks winners with a deterministic RNG swing and pays rewards', () => {
    const show = buildAwardShow({ id: 'a2', week: 12, season: 1, companies });
    const first = resolveAwardShow(show, createRng('awards-1'), new Set(['g1']));
    const second = resolveAwardShow(show, createRng('awards-1'), new Set(['g1']));
    expect(first.show).toEqual(second.show);
    expect(first.show.status).toBe('COMPLETED');
    expect(first.show.categories.every((category) => category.winnerId === null || typeof category.winnerId === 'string')).toBe(true);
    const winners = first.rewards.filter((reward) => reward.place === 'winner');
    const nominees = first.rewards.filter((reward) => reward.place === 'nominee');
    expect(winners.length).toBeGreaterThan(0);
    expect(winners[0]!.cash).toBeGreaterThan(nominees[0]!.cash);
    const attendedWinner = winners.find((reward) => reward.groupId === 'g1');
    if (attendedWinner) {
      expect(attendedWinner.attended).toBe(true);
      expect(attendedWinner.cash).toBe(
        BALANCE.awards.rewards.winner.cash * BALANCE.awards.attendanceRewardMultiplier,
      );
    }
  });

  it('handles categories with no nominees', () => {
    const empty = buildAwardShow({
      id: 'a3',
      week: 12,
      season: 1,
      companies: [{ id: 'c', name: 'Empty', reputation: 0, groups: [] }],
    });
    const resolved = resolveAwardShow(empty, createRng('empty'));
    expect(resolved.rewards).toHaveLength(0);
    expect(resolved.show.categories.every((category) => category.winnerId === null)).toBe(true);
  });
});

describe('award calendar', () => {
  it('announces one week before and resolves every twelve weeks', () => {
    expect(isAwardAnnouncementWeek(11)).toBe(true);
    expect(isAwardCeremonyWeek(12)).toBe(true);
    expect(isAwardCeremonyWeek(24)).toBe(true);
    expect(nextAwardWeek(1)).toBe(12);
    expect(nextAwardWeek(12)).toBe(24);
    expect(awardSeasonForWeek(12)).toBe(1);
    expect(awardSeasonForWeek(13)).toBe(2);
  });
});
