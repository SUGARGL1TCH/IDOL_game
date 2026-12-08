import type {
  GroupView,
  MemberView,
  ScheduleEventStatus,
  ScheduleEventType,
  ScheduleEventView,
} from '@label/shared-types';
import { BALANCE } from './balance.config';
import { clamp, round, type Rng } from './rng';

export type ScheduleTypeConfig = (typeof BALANCE.schedule.types)[ScheduleEventType];

export function getScheduleTypeConfig(type: ScheduleEventType): ScheduleTypeConfig {
  return BALANCE.schedule.types[type];
}

export function isMajorEvent(type: ScheduleEventType): boolean {
  return getScheduleTypeConfig(type).major;
}

export interface ScheduleQuote {
  type: ScheduleEventType;
  label: string;
  cost: number;
  expectedReward: number;
  staminaCost: number;
  chemistryMin: number;
  major: boolean;
}

export function quoteScheduleEvent(
  type: ScheduleEventType,
  group: Pick<GroupView, 'chemistry' | 'fandom' | 'hype'>,
): ScheduleQuote {
  const config = getScheduleTypeConfig(type);
  const factors = BALANCE.schedule.rewardFactor;
  const expectedReward = round(
    config.baseReward *
      (1 +
        group.hype / factors.hypeDivisor +
        group.fandom / factors.fandomDivisor +
        group.chemistry / factors.chemistryDivisor),
  );
  return {
    type,
    label: config.label,
    cost: config.cost,
    expectedReward,
    staminaCost: config.staminaCost,
    chemistryMin: config.chemistryMin,
    major: config.major,
  };
}

export interface BookingValidationInput {
  type: ScheduleEventType;
  startWeek: number;
  currentWeek: number;
  group: Pick<GroupView, 'chemistry'>;
  memberStamina: number[];
  cash: number;
  existingEvents: Pick<ScheduleEventView, 'type' | 'startWeek' | 'durationWeeks' | 'status'>[];
}

export interface BookingValidationResult {
  ok: boolean;
  error: string | null;
  quote: ScheduleQuote;
}

/** Pure schedule conflict validation used by the authoritative booking endpoint. */
export function validateScheduleBooking(input: BookingValidationInput): BookingValidationResult {
  const config = getScheduleTypeConfig(input.type);
  const quote: ScheduleQuote = {
    type: input.type,
    label: config.label,
    cost: config.cost,
    expectedReward: 0,
    staminaCost: config.staminaCost,
    chemistryMin: config.chemistryMin,
    major: config.major,
  };
  const fail = (error: string): BookingValidationResult => ({ ok: false, error, quote });

  if (input.startWeek <= input.currentWeek) {
    return fail('Events must be booked for a future week.');
  }
  if (input.startWeek > input.currentWeek + BALANCE.schedule.horizonWeeks) {
    return fail(`You can only book ${BALANCE.schedule.horizonWeeks} weeks ahead.`);
  }
  if (input.cash < config.cost) {
    return fail(
      `${config.label} costs ${config.cost.toLocaleString()} Cr, but the label only has ${input.cash.toLocaleString()} Cr.`,
    );
  }
  if (input.group.chemistry < config.chemistryMin) {
    return fail(`${config.label} requires at least ${config.chemistryMin} chemistry.`);
  }
  const minStamina = input.memberStamina.length ? Math.min(...input.memberStamina) : 0;
  if (minStamina < config.staminaCost) {
    return fail(
      `Every member needs ${config.staminaCost} stamina for ${config.label.toLowerCase()}; lowest is ${minStamina}.`,
    );
  }

  const overlapping = input.existingEvents.filter(
    (event) =>
      event.status === 'BOOKED' &&
      event.startWeek <= input.startWeek &&
      input.startWeek <= event.startWeek + event.durationWeeks - 1,
  );
  if (config.major) {
    const majors = overlapping.filter((event) => isMajorEvent(event.type));
    if (majors.length >= BALANCE.schedule.majorPerWeek) {
      return fail(`This group already has a major event in week ${input.startWeek}.`);
    }
  } else {
    const rehearsals = overlapping.filter((event) => !isMajorEvent(event.type));
    if (rehearsals.length >= BALANCE.schedule.rehearsalPerWeek) {
      return fail(`This group already has a rehearsal in week ${input.startWeek}.`);
    }
  }

  return { ok: true, error: null, quote };
}

export interface ScheduledEventOutcome {
  status: ScheduleEventStatus;
  cost: number;
  reward: number;
  staminaCost: number;
  fandomGain: number;
  hypeGain: number;
  reputationGain: number;
  chemistryDelta: number;
  moraleDelta: number;
  message: string;
}

export interface ScheduledEventResolutionInput {
  type: ScheduleEventType;
  startWeek: number;
  group: Pick<GroupView, 'name' | 'chemistry' | 'fandom' | 'hype'>;
  memberStamina: number[];
  rehearsalBonus?: number;
}

/** Pure resolution of one booked event during the weekly tick. */
export function resolveScheduledEvent(
  input: ScheduledEventResolutionInput,
  rng: Rng,
): ScheduledEventOutcome {
  const config = getScheduleTypeConfig(input.type);
  const factors = BALANCE.schedule.rewardFactor;
  const minStamina = input.memberStamina.length ? Math.min(...input.memberStamina) : 0;
  const canPerform = minStamina >= config.staminaCost;

  if (!canPerform) {
    return {
      status: 'MISSED',
      cost: config.cost,
      reward: 0,
      staminaCost: 0,
      fandomGain: 0,
      hypeGain: 0,
      reputationGain: -1,
      chemistryDelta: -2,
      moraleDelta: -factors.missedMoralePenalty,
      message: `${input.group.name} missed ${config.label.toLowerCase()}: not enough stamina. The booking fee was still paid.`,
    };
  }

  const chemistryFactor = 0.8 + input.group.chemistry / 250;
  const rewardSwing = rng.range(1 - factors.rewardRngSwing, 1 + factors.rewardRngSwing);
  const rehearsalMultiplier = 1 + (input.rehearsalBonus ?? 0);
  const expected = quoteScheduleEvent(input.type, input.group).expectedReward;
  return {
    status: 'COMPLETED',
    cost: config.cost,
    reward: round(expected * rewardSwing * rehearsalMultiplier),
    staminaCost: config.staminaCost,
    fandomGain: round(config.fandom * chemistryFactor * 10) / 10,
    hypeGain: round(config.hype * (0.85 + input.group.chemistry / 300) * 10) / 10,
    reputationGain: config.reputation,
    chemistryDelta: config.chemistryDelta,
    moraleDelta: config.morale,
    message: `${input.group.name} completed ${config.label.toLowerCase()} in week ${input.startWeek}: +${round(expected * rewardSwing * rehearsalMultiplier).toLocaleString()} Cr, +${round(config.fandom * chemistryFactor * 10) / 10} fandom.`,
  };
}

export interface AutoScheduleInput {
  currentWeek: number;
  weeks: number;
  group: Pick<GroupView, 'chemistry'>;
  memberStamina: number[];
  cash: number;
  existingEvents: Pick<ScheduleEventView, 'type' | 'startWeek' | 'durationWeeks' | 'status'>[];
}

/** Plans low-risk fan meetings into empty future major-event slots. */
export function planAutoFanMeetings(input: AutoScheduleInput): number[] {
  const weeks = clamp(Math.round(input.weeks), 1, BALANCE.schedule.horizonWeeks);
  const planned: number[] = [];
  let remainingCash = input.cash;
  for (let offset = 1; offset <= weeks; offset += 1) {
    const startWeek = input.currentWeek + offset;
    const result = validateScheduleBooking({
      type: 'FANMEETING',
      startWeek,
      currentWeek: input.currentWeek,
      group: input.group,
      memberStamina: input.memberStamina,
      cash: remainingCash,
      existingEvents: input.existingEvents,
    });
    if (result.ok) {
      planned.push(startWeek);
      remainingCash -= result.quote.cost;
    }
  }
  return planned;
}

export function scheduleStatusLabel(status: ScheduleEventStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
