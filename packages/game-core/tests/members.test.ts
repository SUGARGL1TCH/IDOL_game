import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  applyTraining,
  calculateSalary,
  calculateSigningBonus,
  chemistryFromMembers,
  createRng,
  generateCandidatePool,
  getTrainingQuote,
  overallRating,
  validateCompanyName,
} from '../src';
import type { Stats } from '@label/shared-types';

const stats: Stats = { vocal: 60, dance: 55, rap: 40, visual: 65, charisma: 58 };

describe('member formulas', () => {
  it('keeps signing bonuses within the documented range', () => {
    for (let index = 0; index < 50; index += 1) {
      const bonus = calculateSigningBonus(stats, 'NORMAL', createRng(`bonus-${index}`));
      expect(bonus).toBeGreaterThanOrEqual(BALANCE.member.signingBonus.floor);
      expect(bonus).toBeLessThanOrEqual(BALANCE.member.signingBonus.ceiling);
    }
  });

  it('keeps salaries within the documented range', () => {
    const salary = calculateSalary(stats, ['LEADER'], 'NORMAL');
    expect(salary).toBeGreaterThanOrEqual(BALANCE.member.salary.floor);
    expect(salary).toBeLessThanOrEqual(BALANCE.member.salary.ceiling);
  });

  it('generates deterministic candidate pools', () => {
    const input = {
      seed: 'world-a',
      focus: 'VOCAL' as const,
      genre: 'POP' as const,
      difficulty: 'NORMAL' as const,
      week: 3,
    };
    const first = generateCandidatePool(input);
    const second = generateCandidatePool(input);
    expect(first).toEqual(second);
    expect(first).toHaveLength(BALANCE.member.candidatePoolSize);
    expect(new Set(first.map((candidate) => candidate.name)).size).toBe(first.length);
    for (const candidate of first) {
      expect(candidate.overall).toBe(overallRating(candidate.stats));
      expect(candidate.stats.vocal).toBeGreaterThanOrEqual(BALANCE.member.statMin);
      expect(candidate.stats.charisma).toBeLessThanOrEqual(BALANCE.member.statMax);
    }
  });

  it('applies a focus discount to matching training', () => {
    const vocal = getTrainingQuote('VOCAL', 'VOCAL', 'COED', 'NORMAL');
    const dance = getTrainingQuote('DANCE', 'VOCAL', 'COED', 'NORMAL');
    const matchingBase = BALANCE.training.VOCAL.cost;
    expect(vocal.cost).toBeLessThan(matchingBase);
    expect(vocal.cost).toBeLessThan(dance.cost);
  });

  it('never reduces a stat when training', () => {
    const result = applyTraining(
      { stats, traits: [], stamina: 100, morale: 70 },
      'VOCAL',
      'VOCAL',
      'COED',
      'NORMAL',
      createRng('training'),
    );
    expect(result.newValue).toBeGreaterThan(stats.vocal);
    expect(result.staminaCost).toBeGreaterThan(0);
    expect(result.cost).toBeGreaterThan(0);
  });

  it('computes chemistry in a sane range', () => {
    const members = Array.from({ length: 5 }, (_, index) => ({
      stats: { ...stats, charisma: 50 + index },
      traits: index === 0 ? ['LEADER'] : [],
    }));
    const chemistry = chemistryFromMembers(members, 'COED');
    expect(chemistry).toBeGreaterThanOrEqual(10);
    expect(chemistry).toBeLessThanOrEqual(98);
  });

  it('validates company names', () => {
    expect(validateCompanyName('Aurora Sound')).toBeNull();
    expect(validateCompanyName('AB')).not.toBeNull();
    expect(validateCompanyName('   ')).not.toBeNull();
    expect(validateCompanyName('Bad<script>')).not.toBeNull();
  });
});
