import { describe, expect, it } from 'vitest';
import type { Stats } from '@label/shared-types';
import {
  BALANCE,
  buildGroupChemistry,
  calculateSigningBonus,
  createRng,
  generateCandidatePool,
  generateMarketTrend,
  productionCost,
  releaseMarketMultiplier,
  resolveReleaseOutcome,
  resolveScheduledEvent,
  rollReleaseQuality,
  socialPromotionOutcome,
  tickCompanyWeek,
} from '../src';

function averageStats(stats: Stats[]): Stats {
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

interface SimResult {
  survived: boolean;
  finalCash: number;
  lowestCash: number;
  releases: number;
}

/**
 * "Good player" policy for the balance pass:
 * - sign four artists and form a group
 * - run a fan meeting every week
 * - run a social campaign every 4 weeks
 * - release an aligned single every 4 weeks when affordable
 * - do not train or hire beyond the initial roster
 */
function simulateGoodPlayer(seed: number): SimResult {
  const pool = generateCandidatePool({
    seed: `balance-${seed}`,
    focus: 'VOCAL',
    genre: 'POP',
    difficulty: 'NORMAL',
    week: 1,
    count: 4,
  });
  const rng = createRng(`balance-sim-${seed}`);
  void rng;
  const members: {
    id: string;
    salary: number;
    stamina: number;
    morale: number;
    loyalty: number;
  }[] = pool.map((candidate, index) => ({
    id: `m${index}`,
    salary: candidate.salary,
    stamina: BALANCE.member.staminaStart as number,
    morale: BALANCE.member.moraleStart as number,
    loyalty: BALANCE.member.loyaltyStart as number,
  }));
  let cash: number = BALANCE.company.startingCash.NORMAL;
  for (const candidate of pool) {
    cash -= calculateSigningBonus(candidate.stats, 'NORMAL', createRng(`sign-${seed}-${candidate.name}`));
  }
  const groupStats = averageStats(pool.map((candidate) => candidate.stats));
  const group: {
    name: string;
    chemistry: number;
    fandom: number;
    hype: number;
    image: number;
  } = {
    name: 'Sim Group',
    chemistry: buildGroupChemistry(
      pool.map((candidate) => ({ stats: candidate.stats, traits: candidate.traits })),
      'COED',
    ),
    fandom: BALANCE.group.fandomStart,
    hype: BALANCE.group.hypeStart,
    image: 50,
  };
  let pendingRelease:
    | {
        quality: number;
        releaseWeek: number;
        genre: 'POP' | 'HIPHOP' | 'RNB' | 'ROCK' | 'EDM' | 'BALLAD';
        concept: 'BRIGHT' | 'DARK' | 'RETRO' | 'FUTURISTIC' | 'EMOTIONAL' | 'REBEL';
      }
    | null = null;
  let releases = 0;
  let lowestCash: number = cash;
  let bankruptWeeks = 0;
  let reputation: number = 10;

  for (let week = 1; week <= 104; week += 1) {
    const trend = generateMarketTrend(`balance-world-${seed}`, week);

    if (pendingRelease && pendingRelease.releaseWeek <= week) {
      const outcome = resolveReleaseOutcome(
        {
          release: { type: 'SINGLE', quality: pendingRelease.quality },
          group,
          marketMultiplier: releaseMarketMultiplier(
            trend,
            pendingRelease.genre,
            pendingRelease.concept,
          ),
        },
        createRng(`release-outcome-${seed}-${week}`),
      );
      cash += outcome.revenue;
      group.fandom += outcome.fandomGain;
      group.hype = Math.min(100, group.hype + outcome.hypeGain);
      reputation = Math.round((reputation + outcome.reputationGain) * 100) / 100;
      pendingRelease = null;
      releases += 1;
    }

    const event = resolveScheduledEvent(
      {
        type: 'FANMEETING',
        startWeek: week,
        group,
        memberStamina: members.map((member) => member.stamina),
      },
      createRng(`event-${seed}-${week}`),
    );
    cash += event.reward - event.cost;
    group.fandom += event.fandomGain;
    group.hype = Math.min(100, group.hype + event.hypeGain);
    reputation = Math.max(0, reputation + event.reputationGain);
    for (const member of members) {
      member.stamina = Math.max(0, member.stamina - event.staminaCost);
      member.morale = Math.max(0, Math.min(100, member.morale + event.moraleDelta));
    }

    if (week % 4 === 0) {
      const social = socialPromotionOutcome(
        { spend: 800, chemistry: group.chemistry, groupHype: group.hype },
        createRng(`social-${seed}-${week}`),
      );
      cash -= 800;
      group.hype = Math.min(100, group.hype + social.hypeGain);
      group.fandom += social.fandomGain;
      reputation = Math.max(0, reputation + social.reputationDelta);
    }

    if (week % 4 === 1 && cash > 18_000 && !pendingRelease) {
      const quality = rollReleaseQuality(
        {
          type: 'SINGLE',
          budget: 9_000,
          producerLevel: 2,
          groupStats,
          chemistry: group.chemistry,
          genre: trend.dominantGenre,
          focus: 'VOCAL',
          concept: trend.dominantConcept,
          trend,
        },
        createRng(`quality-${seed}-${week}`),
      );
      const cost = productionCost('SINGLE', 9_000, 2);
      cash -= cost;
      pendingRelease = {
        quality: quality.quality,
        releaseWeek: week + 1,
        genre: trend.dominantGenre,
        concept: trend.dominantConcept,
      };
    }

    const tick = tickCompanyWeek(
      {
        cash,
        reputation,
        week,
        bankruptWeeks,
        members,
      },
      createRng(`tick-${seed}-${week}`),
    );
    cash = tick.cash;
    reputation = tick.reputation;
    bankruptWeeks = tick.bankruptWeeks;
    for (const updated of tick.members) {
      const member = members.find((item) => item.id === updated.id)!;
      member.stamina = updated.stamina;
      member.morale = updated.morale;
      member.loyalty = updated.loyalty;
    }
    lowestCash = Math.min(lowestCash, cash);
    if (tick.gameOver) {
      return { survived: false, finalCash: cash, lowestCash, releases };
    }
  }
  return { survived: true, finalCash: cash, lowestCash, releases };
}

describe('two-year balance simulation', () => {
  it('a competent player survives 104 weeks in 20 out of 20 seeded games', () => {
    const results = Array.from({ length: 20 }, (_, seed) => simulateGoodPlayer(seed));
    const survivors = results.filter((result) => result.survived);
    const summary = {
      survived: survivors.length,
      averageCash: Math.round(
        results.reduce((total, result) => total + result.finalCash, 0) / results.length,
      ),
      worstCash: Math.min(...results.map((result) => result.lowestCash)),
      averageReleases: Math.round(
        results.reduce((total, result) => total + result.releases, 0) / results.length,
      ),
    };
    console.log('Balance simulation:', summary);
    expect(results).toHaveLength(20);
    expect(summary.survived).toBe(20);
    expect(summary.averageReleases).toBeGreaterThan(10);
  });
});
