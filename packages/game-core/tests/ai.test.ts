import { describe, expect, it } from 'vitest';
import { BALANCE, simulateAiWeek } from '../src';

const input = {
  companyId: 'ai-1',
  name: 'Velvet Riot',
  genre: 'POP' as const,
  focus: 'DANCE' as const,
  reputation: 20,
  cash: 50_000,
  week: 3,
  aggression: 1,
  groups: [
    {
      id: 'g1',
      name: 'Velvet Riot',
      chemistry: 60,
      hype: 20,
      fandom: 10,
      memberStats: [
        { vocal: 60, dance: 65, rap: 40, visual: 70, charisma: 60 },
        { vocal: 55, dance: 70, rap: 45, visual: 65, charisma: 58 },
      ],
    },
  ],
};

describe('rival AI policy', () => {
  it('is deterministic for a given seed', () => {
    expect(simulateAiWeek(input, 'ai-seed')).toEqual(simulateAiWeek(input, 'ai-seed'));
  });

  it('earns income and promotes hype every week', () => {
    const result = simulateAiWeek(input, 'ai-income');
    expect(result.cash).not.toBe(input.cash);
    expect(result.groups[0]!.hype).toBeGreaterThan(0);
    expect(result.log.length).toBeGreaterThan(0);
  });

  it('releases a single on the configured cadence', () => {
    const week = BALANCE.ai.releaseEveryWeeks;
    const result = simulateAiWeek({ ...input, week }, `ai-release-${week}`);
    expect(result.release).not.toBeNull();
    expect(result.release!.quality).toBeGreaterThanOrEqual(BALANCE.production.quality.min);
    expect(result.release!.streams).toBeGreaterThan(0);
    expect(result.release!.releaseWeek).toBe(week);
  });

  it('does nothing creative without a group', () => {
    const result = simulateAiWeek({ ...input, groups: [] }, 'ai-empty');
    expect(result.release).toBeNull();
  });
});
