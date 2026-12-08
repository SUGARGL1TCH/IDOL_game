import { describe, expect, it } from 'vitest';
import { BALANCE, createRng, tickCompanyWeek, weeklyUpkeep } from '../src';

const members = [
  { id: 'm1', salary: 800, stamina: 80, morale: 70, loyalty: 50 },
  { id: 'm2', salary: 1200, stamina: 30, morale: 65, loyalty: 50 },
];

describe('weekly economy', () => {
  it('calculates upkeep from salaries plus facilities', () => {
    expect(weeklyUpkeep(members)).toBe(2_000 + BALANCE.company.facilityCostPerWeek);
  });

  it('deducts upkeep and recovers stamina', () => {
    const result = tickCompanyWeek(
      { cash: 100_000, reputation: 10, week: 1, bankruptWeeks: 0, members },
      createRng('tick-1'),
    );
    expect(result.upkeep).toBe(5_500);
    expect(result.cash).toBe(94_500);
    expect(result.gameOver).toBe(false);
    expect(result.members[1]?.stamina).toBeGreaterThan(members[1]!.stamina);
  });

  it('declares bankruptcy after two consecutive negative weeks', () => {
    const first = tickCompanyWeek(
      { cash: 1_000, reputation: 10, week: 1, bankruptWeeks: 0, members },
      createRng('tick-2'),
    );
    expect(first.cash).toBeLessThan(0);
    expect(first.bankruptWeeks).toBe(1);
    expect(first.gameOver).toBe(false);

    const second = tickCompanyWeek(
      { cash: first.cash, reputation: first.reputation, week: 2, bankruptWeeks: first.bankruptWeeks, members },
      createRng('tick-3'),
    );
    expect(second.bankruptWeeks).toBe(2);
    expect(second.gameOver).toBe(true);
  });

  it('is deterministic for a given seed', () => {
    const input = { cash: 100_000, reputation: 10, week: 1, bankruptWeeks: 0, members };
    expect(tickCompanyWeek(input, createRng('same'))).toEqual(tickCompanyWeek(input, createRng('same')));
  });
});
