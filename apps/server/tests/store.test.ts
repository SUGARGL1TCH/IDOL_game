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
});
