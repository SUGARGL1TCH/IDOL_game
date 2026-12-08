import type { Archetype, MemberView, Stats } from '@label/shared-types';
import { BALANCE } from './balance.config';
import { chemistryFromMembers } from './members';
import { clamp, round } from './rng';

export interface GroupFormationInput {
  memberIds: string[];
  roster: Pick<MemberView, 'id' | 'name' | 'groupId' | 'stats' | 'traits'>[];
  archetype: Archetype;
}

/** Returns a user-facing error, or null when the lineup is legal. */
export function validateGroupFormation(input: GroupFormationInput): string | null {
  const unique = new Set(input.memberIds);
  if (unique.size !== input.memberIds.length) return 'A member cannot appear twice in a group.';
  if (input.memberIds.length < BALANCE.group.minMembers) {
    return `A group needs at least ${BALANCE.group.minMembers} members.`;
  }
  if (input.memberIds.length > BALANCE.group.maxMembers) {
    return `A group can have at most ${BALANCE.group.maxMembers} members.`;
  }
  const found = input.memberIds.map((id) => input.roster.find((member) => member.id === id));
  if (found.some((member) => !member)) return 'One or more selected members no longer exist.';
  if (found.some((member) => member && member.groupId !== null)) {
    return 'One or more selected members already belong to a group.';
  }
  return null;
}

export function groupImage(stats: Stats[]): number {
  if (stats.length === 0) return 0;
  const weights = BALANCE.group.imageWeights;
  const average = stats.reduce(
    (total, memberStats) => total + memberStats.visual * weights.visual + memberStats.charisma * weights.charisma,
    0,
  ) / stats.length;
  return round(clamp(average, 0, 100));
}

export function buildGroupChemistry(
  members: Pick<MemberView, 'stats' | 'traits'>[],
  archetype: Archetype,
): number {
  return chemistryFromMembers(members, archetype);
}
