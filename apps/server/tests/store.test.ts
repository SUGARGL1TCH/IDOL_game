import { GameStore } from '../src/store';

const companyInput = {
  name: 'Test Label',
  emblem: 'star',
  focus: 'VOCAL' as const,
  genre: 'POP' as const,
  archetype: 'COED' as const,
  difficulty: 'NORMAL' as const,
};

describe('in-memory game store', () => {
  it('creates a normal company with 100,000 Cr', () => {
    const store = new GameStore();
    const company = store.createCompany(companyInput);
    expect(company.cash).toBe(100_000);
    expect(company.week).toBe(1);
    expect(company.members).toEqual([]);
  });

  it('hires and trains a member, deducting cash', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    const hired = store.hireRandomMember();
    expect(hired.company.members).toHaveLength(1);
    expect(hired.company.cash).toBeLessThan(100_000);
    const member = hired.company.members[0]!;
    const trained = store.trainMember(member.id, 'VOCAL');
    expect(trained.company.cash).toBeLessThan(hired.company.cash);
    expect(trained.company.members[0]!.lastTrainedWeek).toBe(1);
    expect(trained.company.members[0]!.stamina).toBeLessThan(100);
  });

  it('advances five weeks and pays upkeep', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    const hired = store.hireRandomMember();
    for (let index = 0; index < 5; index += 1) {
      store.advanceWeek();
    }
    const state = store.getState();
    expect(state.company?.week).toBe(6);
    expect(state.company!.cash).toBeLessThan(hired.company.cash);
    expect(state.eventLog.length).toBeGreaterThan(0);
  });

  it('prevents a second company in the memory slot', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    expect(() => store.createCompany(companyInput)).toThrow('already exists');
  });

  it('forms a group and releases a single on the next weekly tick', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    const first = store.hireRandomMember();
    store.hireRandomMember();
    const memberIds = store.getState().company!.members.map((member) => member.id);
    const grouped = store.createGroup('Nova', memberIds);
    expect(grouped.groups).toHaveLength(1);
    expect(grouped.groups[0]!.chemistry).toBeGreaterThan(0);
    expect(grouped.members.every((member) => member.groupId === grouped.groups[0]!.id)).toBe(true);

    const group = grouped.groups[0]!;
    const produced = store.produceRelease({
      groupId: group.id,
      title: 'First Light',
      type: 'SINGLE',
      genre: 'POP',
      concept: 'BRIGHT',
      budget: 9_000,
      producerLevel: 2,
    });
    expect(produced.release.status).toBe('SCHEDULED');
    expect(produced.release.releaseWeek).toBe(2);
    expect(produced.company.cash).toBeLessThan(first.company.cash);

    const advanced = store.advanceWeek();
    const released = advanced.company.releases[0]!;
    expect(released.status).toBe('RELEASED');
    expect(released.streams).toBeGreaterThan(0);
    expect(released.revenue).toBeGreaterThan(0);
    expect(advanced.company.groups[0]!.fandom).toBeGreaterThan(3);
  });

  it('runs social campaigns, brand offers and paid performances', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    store.hireRandomMember();
    store.hireRandomMember();
    store.hireRandomMember();
    const memberIds = store.getState().company!.members.map((member) => member.id);
    const grouped = store.createGroup('Nova', memberIds);
    const group = grouped.groups[0]!;
    const start = grouped.groups[0]!.hype;

    const promoted = store.socialPromote(group.id, 1_000);
    expect(promoted.groups[0]!.hype).toBeGreaterThan(start);
    expect(() => store.socialPromote(group.id, 1_000)).not.toThrow();
    expect(() => store.socialPromote(group.id, 1_000)).toThrow();

    const offers = store.getBrandOffers(group.id);
    expect(offers).toHaveLength(3);
    const acceptable = offers.find((offer) => offer.imageFit >= 35);
    if (acceptable) {
      const dealState = store.acceptBrandDeal(group.id, acceptable.id);
      expect(dealState.brandDeals.some((deal) => deal.status === 'ACTIVE')).toBe(true);
    }

    const performed = store.bookPerformance(group.id, 'INTIMATE');
    expect(performed.groups[0]!.fandom).toBeGreaterThan(promoted.groups[0]!.fandom);
    expect(() => store.bookPerformance(group.id, 'INTIMATE')).toThrow();
  });

  it('books, validates and resolves schedule events', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    store.hireRandomMember();
    store.hireRandomMember();
    store.hireRandomMember();
    const memberIds = store.getState().company!.members.map((member) => member.id);
    const group = store.createGroup('Nova', memberIds).groups[0]!;

    const booked = store.bookScheduleEvent({ groupId: group.id, type: 'FESTIVAL', startWeek: 2 });
    expect(booked.event.status).toBe('BOOKED');
    expect(booked.company.scheduleEvents).toHaveLength(1);

    expect(() =>
      store.bookScheduleEvent({ groupId: group.id, type: 'BRAND_PROMO', startWeek: 2 }),
    ).toThrow('major event');
    expect(() =>
      store.bookScheduleEvent({ groupId: group.id, type: 'REHEARSAL', startWeek: 2 }),
    ).not.toThrow();

    const advanced = store.advanceWeek();
    const completed = advanced.company.scheduleEvents.filter((event) => event.startWeek === 2);
    expect(completed.every((event) => event.status === 'COMPLETED')).toBe(true);
    expect(advanced.company.cash).not.toBe(booked.company.cash);
  });

  it('auto-schedules fan meetings into free weeks', () => {
    const store = new GameStore();
    store.createCompany(companyInput);
    store.hireRandomMember();
    store.hireRandomMember();
    const memberIds = store.getState().company!.members.map((member) => member.id);
    const group = store.createGroup('Nova', memberIds).groups[0]!;
    const result = store.autoSchedule(group.id, 4);
    expect(result.created).toBeGreaterThan(0);
    expect(result.company.scheduleEvents.every((event) => event.type === 'FANMEETING')).toBe(true);
  });

  it('announces and resolves an awards ceremony with red-carpet attendance', () => {
    const store = new GameStore();
    store.createCompany({ ...companyInput, difficulty: 'EASY' });
    store.hireRandomMember();
    store.hireRandomMember();
    const ids = store.getState().company!.members.map((member) => member.id);
    const group = store.createGroup('Nova', ids).groups[0]!;
    store.produceRelease({
      groupId: group.id,
      title: 'Aurora',
      type: 'SINGLE',
      genre: 'POP',
      concept: 'BRIGHT',
      budget: 5_000,
      producerLevel: 1,
    });

    for (let index = 0; index < 10; index += 1) store.advanceWeek();
    const before = store.getState();
    expect(before.company!.week).toBe(11);
    expect(before.awards).toHaveLength(1);
    expect(before.awards[0]!.status).toBe('NOMINATED');
    expect(before.awards[0]!.categories.some((category) => category.nominees.length > 0)).toBe(true);

    store.bookScheduleEvent({ groupId: group.id, type: 'AWARDS', startWeek: 12 });
    store.advanceWeek();
    const after = store.getState();
    expect(after.company!.week).toBe(12);
    expect(after.awards[0]!.status).toBe('COMPLETED');
    expect(after.awards[0]!.categories.some((category) => category.winnerId !== null)).toBe(true);
    expect(after.eventLog.some((entry) => entry.message.includes('won'))).toBe(true);
    expect(after.company!.scheduleEvents.some((event) => event.type === 'AWARDS' && event.status === 'COMPLETED')).toBe(true);
  });
});
