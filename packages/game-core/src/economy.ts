import type { MemberView } from '@label/shared-types';
import { BALANCE } from './balance.config';
import { clamp, round, type Rng } from './rng';

export function totalWeeklySalaries(members: Pick<MemberView, 'salary'>[]): number {
  return members.reduce((total, member) => total + member.salary, 0);
}

export function weeklyUpkeep(members: Pick<MemberView, 'salary'>[]): number {
  return BALANCE.company.facilityCostPerWeek + totalWeeklySalaries(members);
}

export interface WeekMemberResult {
  id: string;
  stamina: number;
  morale: number;
  loyalty: number;
}

export interface CompanyWeekInput {
  cash: number;
  reputation: number;
  week: number;
  bankruptWeeks: number;
  members: Pick<MemberView, 'id' | 'salary' | 'stamina' | 'morale' | 'loyalty'>[];
}

export interface CompanyWeekResult {
  cash: number;
  reputation: number;
  bankruptWeeks: number;
  gameOver: boolean;
  upkeep: number;
  salaries: number;
  facility: number;
  members: WeekMemberResult[];
  log: { kind: string; message: string }[];
}

/**
 * Pure weekly company tick: salaries, facilities, recovery, morale and bankruptcy.
 * Scheduled events, releases and awards extend this in later versions.
 */
export function tickCompanyWeek(input: CompanyWeekInput, rng: Rng): CompanyWeekResult {
  const salaries = totalWeeklySalaries(input.members);
  const facility = BALANCE.company.facilityCostPerWeek;
  const upkeep = salaries + facility;
  const cash = input.cash - upkeep;
  const broke = cash < 0;
  const bankruptWeeks = broke ? input.bankruptWeeks + 1 : 0;
  const gameOver = bankruptWeeks >= BALANCE.company.bankruptcyWeeks;

  const members = input.members.map((member) => {
    const stamina = clamp(
      member.stamina + BALANCE.member.staminaRecoveryPerWeek + rng.int(-3, 3),
      0,
      BALANCE.member.staminaMax,
    );
    const moraleDelta = (broke ? BALANCE.week.moralePenaltyWhenBroke : BALANCE.week.moraleRecovery) +
      (stamina < BALANCE.member.lowStaminaThreshold ? -2 : 0);
    const morale = clamp(member.morale + moraleDelta, 0, 100);
    const loyalty = clamp(member.loyalty + (broke ? -3 : 1), 0, 100);
    return { id: member.id, stamina, morale, loyalty };
  });

  const reputation = Math.max(
    0,
    round((input.reputation - BALANCE.week.reputationDecay + (broke ? -1 : 0)) * 100) / 100,
  );

  const log: { kind: string; message: string }[] = [
    {
      kind: 'finance',
      message: `Week ${input.week} upkeep paid: ${upkeep.toLocaleString()} Cr (${salaries.toLocaleString()} Cr salaries + ${facility.toLocaleString()} Cr facilities).`,
    },
  ];
  if (broke) {
    log.push({
      kind: 'warning',
      message: `Company is in the red by ${Math.abs(cash).toLocaleString()} Cr. Bankruptcy counter: ${bankruptWeeks}/${BALANCE.company.bankruptcyWeeks}.`,
    });
  }
  if (gameOver) {
    log.push({
      kind: 'bankruptcy',
      message: 'The label is insolvent. The bank has called in its loans.',
    });
  }

  return {
    cash,
    reputation,
    bankruptWeeks,
    gameOver,
    upkeep,
    salaries,
    facility,
    members,
    log,
  };
}
