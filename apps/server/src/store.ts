import { randomUUID } from 'node:crypto';
import type {
  CompanyCreateInput,
  CompanyView,
  EventLogEntry,
  MemberView,
  Program,
  Stats,
  TalentCandidate,
} from '@label/shared-types';
import {
  BALANCE,
  applyTraining,
  createRng,
  generateCandidatePool,
  getTrainingQuote,
  tickCompanyWeek,
  validateCompanyName,
} from '@label/game-core';
import { GameError } from './errors';
import { SERVER_VERSION } from './config';

interface StoredCompany extends Omit<CompanyView, 'members' | 'groups'> {
  members: MemberView[];
}

interface StoreState {
  company: StoredCompany | null;
  eventLog: EventLogEntry[];
  gameOver: boolean;
  hiredTalent: Set<string>;
}

function initialState(): StoreState {
  return {
    company: null,
    eventLog: [],
    gameOver: false,
    hiredTalent: new Set(),
  };
}

export class GameStore {
  private state: StoreState = initialState();

  reset(): void {
    this.state = initialState();
  }

  createCompany(input: CompanyCreateInput): CompanyView {
    if (this.state.company) {
      throw new GameError('COMPANY_EXISTS', 'A company already exists. Reset the demo to start again.');
    }
    const nameError = validateCompanyName(input.name);
    if (nameError) throw new GameError('INVALID_NAME', nameError);

    const now = new Date().toISOString();
    const company: StoredCompany = {
      id: randomUUID(),
      name: input.name.trim(),
      emblem: input.emblem,
      focus: input.focus,
      genre: input.genre,
      archetype: input.archetype,
      difficulty: input.difficulty,
      cash: BALANCE.company.startingCash[input.difficulty],
      reputation:
        BALANCE.company.startingReputation + BALANCE.focus[input.focus].reputationBonus,
      week: 1,
      bankruptWeeks: 0,
      members: [],
    };
    this.state.company = company;
    this.addLog('company', `Founded ${company.name} with ${company.cash.toLocaleString()} Cr.`, now);
    return this.toCompanyView(company);
  }

  getState() {
    const company = this.state.company;
    return {
      company: company ? this.toCompanyView(company) : null,
      eventLog: this.state.eventLog.slice(-20).reverse(),
      upkeep: company ? this.calculateUpkeep(company) : 0,
      gameOver: this.state.gameOver,
      serverVersion: SERVER_VERSION,
    };
  }

  hireRandomMember(): { company: CompanyView; hired: TalentCandidate } {
    const company = this.requireCompany();
    if (this.state.gameOver) throw new GameError('GAME_OVER', 'The label is bankrupt.');
    if (company.members.length >= BALANCE.company.rosterCap) {
      throw new GameError('ROSTER_FULL', `Your roster is full (${BALANCE.company.rosterCap} members).`);
    }

    const pool = generateCandidatePool({
      seed: company.id,
      focus: company.focus,
      genre: company.genre,
      difficulty: company.difficulty,
      week: company.week,
    });
    const candidate = pool.find((item) => !this.state.hiredTalent.has(item.id));
    if (!candidate) {
      throw new GameError('NO_TALENT', 'No new candidates this week. Advance a week to refresh the pool.');
    }
    if (company.cash < candidate.signingBonus) {
      throw new GameError(
        'INSUFFICIENT_FUNDS',
        `Signing ${candidate.name} costs ${candidate.signingBonus.toLocaleString()} Cr.`,
      );
    }

    company.cash -= candidate.signingBonus;
    this.state.hiredTalent.add(candidate.id);
    company.members.push(this.memberFromCandidate(company.id, candidate, company.week));
    this.addLog(
      'hire',
      `Signed ${candidate.name} (OVR ${candidate.overall}) for a ${candidate.signingBonus.toLocaleString()} Cr signing bonus.`,
    );
    return { company: this.toCompanyView(company), hired: candidate };
  }

  trainMember(memberId: string, program: Program): { company: CompanyView; message: string } {
    const company = this.requireCompany();
    if (this.state.gameOver) throw new GameError('GAME_OVER', 'The label is bankrupt.');
    const member = company.members.find((item) => item.id === memberId);
    if (!member) throw new GameError('MEMBER_NOT_FOUND', 'Member not found.');
    if (member.lastTrainedWeek >= company.week) {
      throw new GameError('ALREADY_TRAINED', `${member.name} has already trained this week.`);
    }

    const quote = getTrainingQuote(program, company.focus, company.archetype, company.difficulty);
    if (company.cash < quote.cost) {
      throw new GameError(
        'INSUFFICIENT_FUNDS',
        `${quote.label} costs ${quote.cost.toLocaleString()} Cr.`,
      );
    }

    const rng = createRng(`${company.id}:${member.id}:${company.week}:${randomUUID()}`);
    const result = applyTraining(member, program, company.focus, company.archetype, company.difficulty, rng);
    if (member.stamina < result.staminaCost) {
      throw new GameError(
        'INSUFFICIENT_STAMINA',
        `${member.name} needs ${result.staminaCost} stamina but only has ${member.stamina}.`,
      );
    }

    company.cash -= result.cost;
    member.stats[result.stat] = result.newValue;
    member.stamina = Math.max(0, member.stamina - result.staminaCost);
    member.morale = Math.max(0, Math.min(100, member.morale + result.moraleDelta));
    member.lastTrainedWeek = company.week;
    const message = `${member.name} trained ${statLabel(result.stat)} +${result.gain} for ${result.cost.toLocaleString()} Cr.`;
    this.addLog('training', message);
    return { company: this.toCompanyView(company), message };
  }

  advanceWeek(): { company: CompanyView; message: string; gameOver: boolean } {
    const company = this.requireCompany();
    if (this.state.gameOver) throw new GameError('GAME_OVER', 'The label is bankrupt. Reset to play again.');

    const currentWeek = company.week;
    const result = tickCompanyWeek(
      {
        cash: company.cash,
        reputation: company.reputation,
        week: currentWeek,
        bankruptWeeks: company.bankruptWeeks,
        members: company.members,
      },
      createRng(`${company.id}:week:${currentWeek}`),
    );

    for (const updated of result.members) {
      const member = company.members.find((item) => item.id === updated.id);
      if (!member) continue;
      member.stamina = updated.stamina;
      member.morale = updated.morale;
      member.loyalty = updated.loyalty;
    }
    company.cash = result.cash;
    company.reputation = result.reputation;
    company.bankruptWeeks = result.bankruptWeeks;
    company.week = currentWeek + 1;
    this.state.gameOver = result.gameOver;
    for (const entry of result.log) this.addLog(entry.kind, entry.message);
    if (!result.gameOver) {
      this.addLog('week', `Advanced to week ${company.week}.`);
    }

    return {
      company: this.toCompanyView(company),
      message: `Week ${currentWeek} closed. Upkeep ${result.upkeep.toLocaleString()} Cr.`,
      gameOver: result.gameOver,
    };
  }

  private calculateUpkeep(company: StoredCompany): number {
    return (
      BALANCE.company.facilityCostPerWeek +
      company.members.reduce((total, member) => total + member.salary, 0)
    );
  }

  private memberFromCandidate(companyId: string, candidate: TalentCandidate, week: number): MemberView {
    return {
      id: randomUUID(),
      companyId,
      name: candidate.name,
      stats: { ...candidate.stats } as Stats,
      stamina: BALANCE.member.staminaStart,
      morale: BALANCE.member.moraleStart,
      loyalty: BALANCE.member.loyaltyStart,
      traits: [...candidate.traits],
      salary: candidate.salary,
      groupId: null,
      lastTrainedWeek: week - 1,
    };
  }

  private requireCompany(): StoredCompany {
    if (!this.state.company) {
      throw new GameError('NO_COMPANY', 'Create a company first.', 404);
    }
    return this.state.company;
  }

  private addLog(kind: string, message: string, createdAt = new Date().toISOString()): void {
    this.state.eventLog.push({
      id: randomUUID(),
      week: this.state.company?.week ?? 1,
      kind,
      message,
      createdAt,
    });
    if (this.state.eventLog.length > 100) this.state.eventLog.splice(0, this.state.eventLog.length - 100);
  }

  private toCompanyView(company: StoredCompany): CompanyView {
    return {
      ...company,
      members: company.members.map((member) => ({
        ...member,
        stats: { ...member.stats },
        traits: [...member.traits],
      })),
      groups: [],
    };
  }
}

function statLabel(stat: string): string {
  return stat.charAt(0).toUpperCase() + stat.slice(1);
}

export const gameStore = new GameStore();
