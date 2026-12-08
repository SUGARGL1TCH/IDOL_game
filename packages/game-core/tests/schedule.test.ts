import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  createRng,
  isMajorEvent,
  planAutoFanMeetings,
  quoteScheduleEvent,
  resolveScheduledEvent,
  validateScheduleBooking,
} from '../src';

const group = { chemistry: 60, fandom: 20, hype: 30 };
const baseInput = {
  startWeek: 2,
  currentWeek: 1,
  group,
  memberStamina: [100, 100, 100],
  cash: 50_000,
  existingEvents: [] as {
    type: 'FESTIVAL' | 'REHEARSAL';
    startWeek: number;
    durationWeeks: number;
    status: 'BOOKED';
  }[],
};

describe('schedule booking validation', () => {
  it('accepts a valid future booking and rejects the past/horizon', () => {
    expect(validateScheduleBooking({ ...baseInput, type: 'FESTIVAL' }).ok).toBe(true);
    expect(validateScheduleBooking({ ...baseInput, type: 'FESTIVAL', startWeek: 1 }).ok).toBe(false);
    expect(
      validateScheduleBooking({
        ...baseInput,
        type: 'FESTIVAL',
        startWeek: 1 + BALANCE.schedule.horizonWeeks + 1,
      }).ok,
    ).toBe(false);
  });

  it('enforces cash, chemistry and stamina requirements', () => {
    expect(validateScheduleBooking({ ...baseInput, type: 'FESTIVAL', cash: 10 }).ok).toBe(false);
    expect(validateScheduleBooking({ ...baseInput, type: 'FESTIVAL', group: { chemistry: 5 } }).ok).toBe(false);
    expect(
      validateScheduleBooking({ ...baseInput, type: 'FESTIVAL', memberStamina: [100, 2, 100] }).ok,
    ).toBe(false);
  });

  it('allows one major plus one rehearsal per group per week', () => {
    const withMajor = [
      { type: 'FESTIVAL' as const, startWeek: 2, durationWeeks: 1, status: 'BOOKED' as const },
    ];
    expect(
      validateScheduleBooking({ ...baseInput, type: 'BRAND_PROMO', existingEvents: withMajor }).ok,
    ).toBe(false);
    expect(
      validateScheduleBooking({ ...baseInput, type: 'REHEARSAL', existingEvents: withMajor }).ok,
    ).toBe(true);
    expect(
      validateScheduleBooking({
        ...baseInput,
        type: 'REHEARSAL',
        existingEvents: [
          ...withMajor,
          { type: 'REHEARSAL', startWeek: 2, durationWeeks: 1, status: 'BOOKED' },
        ],
      }).ok,
    ).toBe(false);
  });
});

describe('schedule quotes and resolution', () => {
  it('quotes expected rewards and labels majors', () => {
    const quote = quoteScheduleEvent('FESTIVAL', group);
    expect(quote.expectedReward).toBeGreaterThan(BALANCE.schedule.types.FESTIVAL.cost);
    expect(quote.major).toBe(true);
    expect(isMajorEvent('REHEARSAL')).toBe(false);
  });

  it('completes an event with cost, reward and audience gains', () => {
    const outcome = resolveScheduledEvent(
      { type: 'FESTIVAL', startWeek: 2, group: { name: 'Neon Halo', ...group }, memberStamina: [80, 80] },
      createRng('event-1'),
    );
    expect(outcome.status).toBe('COMPLETED');
    expect(outcome.cost).toBe(BALANCE.schedule.types.FESTIVAL.cost);
    expect(outcome.reward).toBeGreaterThan(0);
    expect(outcome.fandomGain).toBeGreaterThan(0);
  });

  it('marks an event missed when stamina is too low', () => {
    const outcome = resolveScheduledEvent(
      { type: 'FESTIVAL', startWeek: 2, group: { name: 'Neon Halo', ...group }, memberStamina: [5] },
      createRng('event-2'),
    );
    expect(outcome.status).toBe('MISSED');
    expect(outcome.reward).toBe(0);
    expect(outcome.moraleDelta).toBeLessThan(0);
  });

  it('plans fan meetings into empty weeks within cash limits', () => {
    const weeks = planAutoFanMeetings({
      currentWeek: 1,
      weeks: 4,
      group,
      memberStamina: [100],
      cash: 3_000,
      existingEvents: [],
    });
    expect(weeks.length).toBeGreaterThan(0);
    expect(weeks.every((week) => week > 1)).toBe(true);
  });
});
