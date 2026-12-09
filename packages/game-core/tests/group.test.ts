import { describe, expect, it } from 'vitest';
import type { MemberView } from '@label/shared-types';
import { BALANCE, groupImage, validateGroupFormation } from '../src';

const roster: MemberView[] = [
  {
    id: 'a',
    companyId: 'c',
    name: 'A',
    stats: { vocal: 60, dance: 50, rap: 40, visual: 70, charisma: 60 },
    stamina: 100,
    morale: 70,
    loyalty: 50,
    traits: [],
    salary: 500,
    groupId: null,
    lastTrainedWeek: 0,
    outfitId: 'BASIC',
  },
  {
    id: 'b',
    companyId: 'c',
    name: 'B',
    stats: { vocal: 50, dance: 65, rap: 55, visual: 60, charisma: 70 },
    stamina: 100,
    morale: 70,
    loyalty: 50,
    traits: [],
    salary: 500,
    groupId: null,
    lastTrainedWeek: 0,
    outfitId: 'BASIC',
  },
];

describe('group formation', () => {
  it('requires two to twenty-four unique, free members', () => {
    expect(validateGroupFormation({ memberIds: [], roster, archetype: 'COED' })).toContain('at least');
    expect(validateGroupFormation({ memberIds: ['a'], roster, archetype: 'COED' })).toContain('at least');
    expect(validateGroupFormation({ memberIds: ['a', 'a'], roster, archetype: 'COED' })).toContain('twice');
    const booked = [{ ...roster[0]!, groupId: 'existing' }, roster[1]!];
    expect(validateGroupFormation({ memberIds: ['a', 'b'], roster: booked, archetype: 'COED' })).toContain('already');
    expect(validateGroupFormation({ memberIds: ['a', 'b'], roster, archetype: 'COED' })).toBeNull();
  });

  it('derives image from visual and charisma', () => {
    expect(groupImage([roster[0]!.stats, roster[1]!.stats])).toBeGreaterThan(50);
  });

  it('respects the configured maximum group size', () => {
    const big = Array.from({ length: BALANCE.group.maxMembers + 1 }, (_, index) => ({
      ...roster[0]!,
      id: `m${index}`,
    }));
    expect(
      validateGroupFormation({
        memberIds: big.map((member) => member.id),
        roster: big,
        archetype: 'COED',
      }),
    ).toContain('at most');
  });
});
