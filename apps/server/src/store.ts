import { randomUUID } from 'node:crypto';
import type {
  AwardShowView,
  BrandDealView,
  BrandOfferView,
  CompanyCreateInput,
  CompanyView,
  EventLogEntry,
  GroupView,
  MemberView,
  PerformanceVenue,
  Program,
  ReleaseInput,
  ReleaseView,
  ScheduleBookingInput,
  ScheduleEventView,
  Stats,
  TalentCandidate,
} from '@label/shared-types';
import {
  BALANCE,
  applyTraining,
  awardSeasonForWeek,
  brandDealAudienceGains,
  brandDealIsAcceptable,
  buildAwardShow,
  buildGroupChemistry,
  createRng,
  decayGroupHype,
  generateBrandOffers,
  generateCandidatePool,
  getProducerTier,
  getTrainingQuote,
  groupImage,
  isAwardAnnouncementWeek,
  isAwardCeremonyWeek,
  planAutoFanMeetings,
  productionCost,
  projectPerformance,
  projectedReleaseWeek,
  quoteScheduleEvent,
  resolveAwardShow,
  resolvePerformance,
  resolveReleaseOutcome,
  resolveScheduledEvent,
  rollReleaseQuality,
  socialPromotionOutcome,
  tickCompanyWeek,
  validateCompanyName,
  validateGroupFormation,
  validateReleaseBudget,
  validateReleaseTitle,
  validateScheduleBooking,
} from '@label/game-core';
import { GameError } from './errors';
import { SERVER_VERSION } from './config';

interface StoredCompany extends Omit<CompanyView, 'members' | 'groups' | 'releases' | 'brandDeals' | 'scheduleEvents'> {
  members: MemberView[];
  groups: GroupView[];
  releases: ReleaseView[];
  brandDeals: BrandDealView[];
  scheduleEvents: ScheduleEventView[];
}

interface StoreState {
  company: StoredCompany | null;
  eventLog: EventLogEntry[];
  awards: AwardShowView[];
  gameOver: boolean;
  hiredTalent: Set<string>;
  socialPromotions: Map<string, number>;
  performances: Set<string>;
}

function initialState(): StoreState {
  return {
    company: null,
    eventLog: [],
    awards: [],
    gameOver: false,
    hiredTalent: new Set(),
    socialPromotions: new Map(),
    performances: new Set(),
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
      groups: [],
      releases: [],
      brandDeals: [],
      scheduleEvents: [],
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
      awards: this.state.awards.slice().sort((a, b) => a.week - b.week),
      upkeep: company ? this.calculateUpkeep(company) : 0,
      gameOver: this.state.gameOver,
      serverVersion: SERVER_VERSION,
    };
  }

  hireRandomMember(): { company: CompanyView; hired: TalentCandidate } {
    const company = this.requireCompany();
    this.assertPlayable();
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
    this.assertPlayable();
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

  createGroup(name: string, memberIds: string[]): CompanyView {
    const company = this.requireCompany();
    this.assertPlayable();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) throw new GameError('INVALID_GROUP_NAME', 'Group name must be at least 2 characters.');
    if (trimmedName.length > BALANCE.group.nameMaxLength) {
      throw new GameError(
        'INVALID_GROUP_NAME',
        `Group name must be ${BALANCE.group.nameMaxLength} characters or fewer.`,
      );
    }
    if (company.groups.some((group) => group.name.toLowerCase() === trimmedName.toLowerCase())) {
      throw new GameError('DUPLICATE_GROUP_NAME', 'A group with that name already exists.');
    }

    const error = validateGroupFormation({
      memberIds,
      roster: company.members,
      archetype: company.archetype,
    });
    if (error) throw new GameError('INVALID_GROUP', error);

    const members = memberIds.map((id) => company.members.find((member) => member.id === id)!);
    const group: GroupView = {
      id: randomUUID(),
      companyId: company.id,
      name: trimmedName,
      memberIds,
      chemistry: buildGroupChemistry(members, company.archetype),
      hype: BALANCE.group.hypeStart,
      fandom: BALANCE.group.fandomStart,
      image: groupImage(members.map((member) => member.stats)),
      subUnits: [],
    };
    for (const member of members) member.groupId = group.id;
    company.groups.push(group);
    this.addLog(
      'group',
      `Formed ${group.name} with ${members.length} members. Chemistry starts at ${group.chemistry}.`,
    );
    return this.toCompanyView(company);
  }

  produceRelease(input: ReleaseInput): { company: CompanyView; release: ReleaseView } {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === input.groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    const titleError = validateReleaseTitle(input.title);
    if (titleError) throw new GameError('INVALID_TITLE', titleError);
    const budgetError = validateReleaseBudget(input.type, input.budget);
    if (budgetError) throw new GameError('INVALID_BUDGET', budgetError);

    const tier = getProducerTier(input.producerLevel);
    const cost = productionCost(input.type, input.budget, input.producerLevel);
    if (company.cash < cost) {
      throw new GameError(
        'INSUFFICIENT_FUNDS',
        `Production costs ${cost.toLocaleString()} Cr but you only have ${company.cash.toLocaleString()} Cr.`,
      );
    }

    const members = company.members.filter((member) => member.groupId === group.id);
    const groupStats = averageStats(members.map((member) => member.stats));
    const quality = rollReleaseQuality(
      {
        type: input.type,
        budget: input.budget,
        producerLevel: input.producerLevel,
        groupStats,
        chemistry: group.chemistry,
        genre: input.genre,
        focus: company.focus,
        concept: input.concept,
      },
      createRng(`${company.id}:release:${group.id}:${company.week}:${input.title}:${randomUUID()}`),
    );

    company.cash -= cost;
    const release: ReleaseView = {
      id: randomUUID(),
      companyId: company.id,
      groupId: group.id,
      title: input.title.trim(),
      type: input.type,
      genre: input.genre,
      concept: input.concept,
      quality: quality.quality,
      budget: cost,
      releaseWeek: projectedReleaseWeek(company.week, input.type),
      streams: 0,
      revenue: 0,
      status: 'SCHEDULED',
    };
    company.releases.push(release);
    this.addLog(
      'release',
      `${group.name} finished recording “${release.title}” (${release.quality} quality, ${tier.label}) for ${cost.toLocaleString()} Cr. Drops week ${release.releaseWeek}.`,
    );
    return { company: this.toCompanyView(company), release };
  }

  socialPromote(groupId: string, spend: number): CompanyView {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    const social = BALANCE.promotion.social;
    if (!Number.isFinite(spend) || spend < social.minSpend || spend > social.maxSpend) {
      throw new GameError(
        'INVALID_SPEND',
        `A social campaign costs ${social.minSpend.toLocaleString()}–${social.maxSpend.toLocaleString()} Cr.`,
      );
    }
    const used = this.state.socialPromotions.get(groupId) ?? 0;
    if (used >= social.maxPerGroupPerWeek) {
      throw new GameError(
        'PROMOTION_LIMIT',
        `${group.name} has used all ${social.maxPerGroupPerWeek} social campaigns this week.`,
      );
    }
    if (company.cash < spend) {
      throw new GameError('INSUFFICIENT_FUNDS', `That campaign costs ${spend.toLocaleString()} Cr.`);
    }

    const outcome = socialPromotionOutcome(
      { spend, chemistry: group.chemistry, groupHype: group.hype },
      createRng(`${company.id}:social:${groupId}:${company.week}:${randomUUID()}`),
    );
    company.cash -= spend;
    this.state.socialPromotions.set(groupId, used + 1);
    group.hype = Math.min(social.hypeCap, group.hype + outcome.hypeGain);
    group.fandom = Math.max(0, group.fandom + outcome.fandomGain);
    company.reputation = Math.max(0, company.reputation + outcome.reputationDelta);
    if (outcome.moraleDelta !== 0) {
      for (const member of company.members) {
        if (member.groupId === groupId) {
          member.morale = Math.max(0, Math.min(100, member.morale + outcome.moraleDelta));
        }
      }
    }
    this.addLog(
      outcome.scandal ? 'scandal' : 'promotion',
      `${group.name} social campaign (${spend.toLocaleString()} Cr): +${outcome.hypeGain} hype, +${outcome.fandomGain} fandom. ${outcome.message}`,
    );
    return this.toCompanyView(company);
  }

  getBrandOffers(groupId: string): BrandOfferView[] {
    const company = this.requireCompany();
    const group = company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    return generateBrandOffers({ group, week: company.week });
  }

  acceptBrandDeal(groupId: string, offerId: string): CompanyView {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    if (company.brandDeals.some((deal) => deal.groupId === groupId && deal.status === 'ACTIVE')) {
      throw new GameError('ACTIVE_DEAL', `${group.name} already has an active brand deal.`);
    }
    const offer = this.getBrandOffers(groupId).find((item) => item.id === offerId);
    if (!offer) throw new GameError('OFFER_NOT_FOUND', 'That offer expired. Refresh the offer list.');
    if (!brandDealIsAcceptable(offer)) {
      throw new GameError(
        'IMAGE_MISMATCH',
        `${offer.brandName} passed on the group: image fit ${offer.imageFit} is below ${BALANCE.promotion.brand.minImageFit}.`,
      );
    }

    const gains = brandDealAudienceGains(offer);
    const deal: BrandDealView = {
      id: randomUUID(),
      companyId: company.id,
      groupId,
      brandName: offer.brandName,
      value: offer.value,
      durationWeeks: offer.durationWeeks,
      imageFit: offer.imageFit,
      status: 'ACTIVE',
      startWeek: company.week,
    };
    company.brandDeals.push(deal);
    company.cash += offer.value;
    company.reputation = Math.round((company.reputation + gains.reputation) * 100) / 100;
    group.hype = Math.min(BALANCE.promotion.social.hypeCap, group.hype + gains.hype);
    group.fandom = Math.max(0, group.fandom + gains.fandom);
    this.addLog(
      'brand',
      `${group.name} signed ${offer.brandName} for ${offer.value.toLocaleString()} Cr (image fit ${offer.imageFit}, ${offer.durationWeeks} weeks).`,
    );
    return this.toCompanyView(company);
  }

  bookPerformance(groupId: string, venue: PerformanceVenue): CompanyView {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    if (this.state.performances.has(groupId)) {
      throw new GameError('PERFORMANCE_LIMIT', `${group.name} already performed this week.`);
    }
    const members = company.members.filter((member) => member.groupId === groupId);
    if (members.length === 0) throw new GameError('EMPTY_GROUP', 'This group has no members.');
    const groupStats = averageStats(members.map((member) => member.stats));
    const projection = projectPerformance(venue, groupStats, group);
    if (company.cash < projection.cost) {
      throw new GameError(
        'INSUFFICIENT_FUNDS',
        `This performance costs ${projection.cost.toLocaleString()} Cr.`,
      );
    }
    const tired = members.find((member) => member.stamina < projection.staminaCost);
    if (tired) {
      throw new GameError(
        'INSUFFICIENT_STAMINA',
        `${tired.name} needs ${projection.staminaCost} stamina for this show (has ${tired.stamina}).`,
      );
    }

    const outcome = resolvePerformance(
      venue,
      groupStats,
      group,
      createRng(`${company.id}:performance:${groupId}:${company.week}:${randomUUID()}`),
    );
    company.cash = company.cash - outcome.cost + outcome.revenue;
    group.fandom = Math.max(0, group.fandom + outcome.fandomGain);
    group.hype = Math.min(BALANCE.promotion.social.hypeCap, group.hype + outcome.hypeGain);
    company.reputation = Math.round((company.reputation + outcome.reputationGain) * 100) / 100;
    for (const member of members) {
      member.stamina = Math.max(0, member.stamina - outcome.staminaCost);
      member.morale = Math.min(100, member.morale + 2);
    }
    this.state.performances.add(groupId);
    this.addLog(
      'performance',
      `${group.name} played ${BALANCE.promotion.performance.venues[venue].label}: ${outcome.revenue.toLocaleString()} Cr revenue, +${outcome.fandomGain} fandom, +${outcome.hypeGain} hype.`,
    );
    return this.toCompanyView(company);
  }

  bookScheduleEvent(input: ScheduleBookingInput): { company: CompanyView; event: ScheduleEventView } {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === input.groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    const members = company.members.filter((member) => member.groupId === group.id);
    const existing = company.scheduleEvents.filter(
      (event) => event.groupId === group.id && event.status === 'BOOKED',
    );
    const validation = validateScheduleBooking({
      type: input.type,
      startWeek: input.startWeek,
      currentWeek: company.week,
      group,
      memberStamina: members.map((member) => member.stamina),
      cash: company.cash,
      existingEvents: existing,
    });
    if (!validation.ok) {
      throw new GameError('SCHEDULE_CONFLICT', validation.error ?? 'This booking conflicts with the schedule.');
    }
    const quote = quoteScheduleEvent(input.type, group);
    const event: ScheduleEventView = {
      id: randomUUID(),
      companyId: company.id,
      groupId: group.id,
      type: input.type,
      title: `${quote.label} — ${group.name}`,
      startWeek: input.startWeek,
      durationWeeks: 1,
      cost: quote.cost,
      expectedReward: quote.expectedReward,
      status: 'BOOKED',
      staminaCost: quote.staminaCost,
    };
    company.scheduleEvents.push(event);
    this.addLog(
      'booking',
      `${group.name} booked ${quote.label.toLowerCase()} for week ${input.startWeek} (cost ${quote.cost.toLocaleString()} Cr, expected ${quote.expectedReward.toLocaleString()} Cr).`,
    );
    return { company: this.toCompanyView(company), event };
  }

  cancelScheduleEvent(eventId: string): CompanyView {
    const company = this.requireCompany();
    this.assertPlayable();
    const event = company.scheduleEvents.find((item) => item.id === eventId);
    if (!event) throw new GameError('EVENT_NOT_FOUND', 'Scheduled event not found.');
    if (event.status !== 'BOOKED') {
      throw new GameError('EVENT_NOT_CANCELLABLE', 'Only booked events can be cancelled.');
    }
    company.scheduleEvents = company.scheduleEvents.filter((item) => item.id !== eventId);
    this.addLog('booking', `Cancelled ${event.title} for week ${event.startWeek}.`);
    return this.toCompanyView(company);
  }

  autoSchedule(groupId: string, weeks: number): { company: CompanyView; created: number } {
    const company = this.requireCompany();
    this.assertPlayable();
    const group = company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    const members = company.members.filter((member) => member.groupId === group.id);
    const existing = company.scheduleEvents.filter(
      (event) => event.groupId === group.id && event.status === 'BOOKED',
    );
    const plannedWeeks = planAutoFanMeetings({
      currentWeek: company.week,
      weeks,
      group,
      memberStamina: members.map((member) => member.stamina),
      cash: company.cash,
      existingEvents: existing,
    });
    let created = 0;
    for (const startWeek of plannedWeeks) {
      const quote = quoteScheduleEvent('FANMEETING', group);
      company.scheduleEvents.push({
        id: randomUUID(),
        companyId: company.id,
        groupId: group.id,
        type: 'FANMEETING',
        title: `Fan meeting — ${group.name}`,
        startWeek,
        durationWeeks: 1,
        cost: quote.cost,
        expectedReward: quote.expectedReward,
        status: 'BOOKED',
        staminaCost: quote.staminaCost,
      });
      created += 1;
    }
    if (created === 0) {
      throw new GameError('NOTHING_TO_SCHEDULE', 'No free weeks or not enough cash for automatic fan meetings.');
    }
    this.addLog('booking', `Auto-scheduler added ${created} fan meeting${created === 1 ? '' : 's'} for ${group.name}.`);
    return { company: this.toCompanyView(company), created };
  }

  advanceWeek(): { company: CompanyView; message: string; gameOver: boolean } {
    const company = this.requireCompany();
    if (this.state.gameOver) throw new GameError('GAME_OVER', 'The label is bankrupt. Reset to play again.');

    const currentWeek = company.week;
    this.resolveDueScheduleEvents(company, currentWeek);
    this.resolveDueReleases(company, currentWeek);
    this.progressBrandDeals(company, currentWeek);
    for (const group of company.groups) {
      group.hype = decayGroupHype(group.hype);
    }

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
    this.state.socialPromotions.clear();
    this.state.performances.clear();
    for (const entry of result.log) this.addLog(entry.kind, entry.message);
    this.handleAwards(company);
    if (!result.gameOver) {
      this.addLog('week', `Advanced to week ${company.week}.`);
    }

    return {
      company: this.toCompanyView(company),
      message: `Week ${currentWeek} closed. Upkeep ${result.upkeep.toLocaleString()} Cr.`,
      gameOver: result.gameOver,
    };
  }

  private handleAwards(company: StoredCompany): void {
    const week = company.week;
    const awardCompanies = [
      {
        id: company.id,
        name: company.name,
        reputation: company.reputation,
        groups: company.groups.map((group) => ({
          id: group.id,
          name: group.name,
          fandom: group.fandom,
          hype: group.hype,
          releases: company.releases
            .filter((release) => release.groupId === group.id && release.status === 'RELEASED')
            .map((release) => ({
              id: release.id,
              title: release.title,
              type: release.type,
              quality: release.quality,
              releaseWeek: release.releaseWeek,
              status: release.status,
              genre: release.genre,
            })),
        })),
      },
    ];

    if (isAwardAnnouncementWeek(week)) {
      const showWeek = week + BALANCE.awards.announceWeeksBefore;
      if (!this.state.awards.some((show) => show.week === showWeek)) {
        const season = awardSeasonForWeek(showWeek);
        const show = buildAwardShow({
          id: randomUUID(),
          week: showWeek,
          season,
          companies: awardCompanies,
        });
        this.state.awards.push(show);
        const categorySummary = show.categories
          .filter((category) => category.nominees.length > 0)
          .map((category) => `${category.label}: ${category.nominees.map((nominee) => nominee.label).join(', ')}`)
          .join(' · ');
        this.addLog(
          'award',
          `Season ${season} nominees announced for week ${showWeek}. ${categorySummary || 'No eligible nominees.'}`,
        );
      }
    }

    if (isAwardCeremonyWeek(week)) {
      const existingIndex = this.state.awards.findIndex(
        (show) => show.week === week && show.status === 'NOMINATED',
      );
      let show = existingIndex >= 0 ? this.state.awards[existingIndex]! : null;
      if (!show) {
        show = buildAwardShow({
          id: randomUUID(),
          week,
          season: awardSeasonForWeek(week),
          companies: awardCompanies,
        });
        this.state.awards.push(show);
      }
      const attendedGroupIds = new Set(
        company.scheduleEvents
          .filter(
            (event) =>
              event.type === 'AWARDS' &&
              event.status === 'COMPLETED' &&
              event.startWeek === week,
          )
          .map((event) => event.groupId),
      );
      const resolution = resolveAwardShow(
        show,
        createRng(`${company.id}:awards:${show.id}`),
        attendedGroupIds,
      );
      show = resolution.show;
      const currentIndex = this.state.awards.findIndex((item) => item.id === show!.id);
      if (currentIndex >= 0) this.state.awards[currentIndex] = show;
      else this.state.awards.push(show);

      for (const reward of resolution.rewards) {
        company.cash += reward.cash;
        company.reputation = Math.round((company.reputation + reward.reputation) * 100) / 100;
        const group = company.groups.find((item) => item.id === reward.groupId);
        if (group) {
          group.hype = Math.min(BALANCE.promotion.social.hypeCap, group.hype + reward.hype);
          group.fandom = Math.max(0, group.fandom + reward.fandom);
        }
        for (const member of company.members) {
          if (member.groupId === reward.groupId) {
            member.morale = Math.min(100, member.morale + reward.morale);
          }
        }
      }

      for (const category of show.categories) {
        if (!category.winnerId) continue;
        const winner = category.nominees.find((nominee) => nominee.id === category.winnerId);
        if (!winner) continue;
        this.addLog(
          'award',
          `${winner.label} (${winner.companyName}) won ${category.label} at the Season ${show.season} Starlight Awards.`,
        );
      }
      this.addLog(
        'award',
        `Season ${show.season} awards ceremony complete. ${resolution.rewards.filter((reward) => reward.place === 'winner').length} category wins resolved.`,
      );
    }
  }

  private progressBrandDeals(company: StoredCompany, currentWeek: number): void {
    for (const deal of company.brandDeals) {
      if (deal.status !== 'ACTIVE') continue;
      if (currentWeek + 1 >= deal.startWeek + deal.durationWeeks) {
        deal.status = 'COMPLETED';
        const group = company.groups.find((item) => item.id === deal.groupId);
        this.addLog(
          'brand',
          `${deal.brandName} campaign with ${group?.name ?? 'the group'} completed after ${deal.durationWeeks} weeks.`,
        );
      }
    }
  }

  private resolveDueScheduleEvents(company: StoredCompany, currentWeek: number): void {
    const due = company.scheduleEvents
      .filter((event) => event.status === 'BOOKED' && event.startWeek <= currentWeek + 1)
      .sort((a, b) => {
        if (a.startWeek !== b.startWeek) return a.startWeek - b.startWeek;
        if (a.type === 'REHEARSAL' && b.type !== 'REHEARSAL') return -1;
        if (b.type === 'REHEARSAL' && a.type !== 'REHEARSAL') return 1;
        return a.id.localeCompare(b.id);
      });
    const rehearsed = new Set<string>();

    for (const event of due) {
      const group = company.groups.find((item) => item.id === event.groupId);
      if (!group) {
        event.status = 'MISSED';
        continue;
      }
      const members = company.members.filter((member) => member.groupId === group.id);
      const bonus = event.type !== 'REHEARSAL' && rehearsed.has(group.id) ? 0.1 : 0;
      const outcome = resolveScheduledEvent(
        {
          type: event.type,
          startWeek: event.startWeek,
          group,
          memberStamina: members.map((member) => member.stamina),
          rehearsalBonus: bonus,
        },
        createRng(`${company.id}:schedule:${event.id}`),
      );

      event.status = outcome.status;
      company.cash = company.cash - outcome.cost + outcome.reward;
      company.reputation = Math.max(0, company.reputation + outcome.reputationGain);
      group.fandom = Math.max(0, group.fandom + outcome.fandomGain);
      group.hype = Math.min(BALANCE.promotion.social.hypeCap, group.hype + outcome.hypeGain);
      group.chemistry = Math.max(0, Math.min(100, group.chemistry + outcome.chemistryDelta));
      for (const member of members) {
        member.stamina = Math.max(0, member.stamina - outcome.staminaCost);
        member.morale = Math.max(0, Math.min(100, member.morale + outcome.moraleDelta));
      }
      if (event.type === 'REHEARSAL' && outcome.status === 'COMPLETED') rehearsed.add(group.id);
      this.addLog(
        outcome.status === 'MISSED' ? 'missed' : 'schedule',
        `${outcome.message} (${outcome.cost.toLocaleString()} Cr cost${outcome.reward ? `, ${outcome.reward.toLocaleString()} Cr earned` : ''}).`,
      );
    }
  }

  private resolveDueReleases(company: StoredCompany, currentWeek: number): void {
    const due = company.releases.filter(
      (release) => release.status === 'SCHEDULED' && release.releaseWeek <= currentWeek + 1,
    );
    for (const release of due) {
      const group = company.groups.find((item) => item.id === release.groupId);
      if (!group) {
        release.status = 'RELEASED';
        continue;
      }
      const outcome = resolveReleaseOutcome(
        { release, group },
        createRng(`${company.id}:release-outcome:${release.id}`),
      );
      release.status = 'RELEASED';
      release.streams = outcome.streams;
      release.revenue = outcome.revenue;
      group.fandom += outcome.fandomGain;
      group.hype = Math.min(100, group.hype + outcome.hypeGain);
      company.cash += outcome.revenue;
      company.reputation = Math.round((company.reputation + outcome.reputationGain) * 100) / 100;
      for (const member of company.members) {
        if (member.groupId === group.id) {
          member.morale = Math.min(100, member.morale + outcome.moraleGain);
        }
      }
      this.addLog(
        'release',
        `“${release.title}” by ${group.name} released: ${outcome.streams.toLocaleString()} streams, ${outcome.revenue.toLocaleString()} Cr revenue.`,
      );
    }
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

  private assertPlayable(): void {
    if (this.state.gameOver) throw new GameError('GAME_OVER', 'The label is bankrupt.');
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
      groups: company.groups.map((group) => ({ ...group, memberIds: [...group.memberIds], subUnits: [...group.subUnits] })),
      releases: company.releases.map((release) => ({ ...release })),
      brandDeals: company.brandDeals.map((deal) => ({ ...deal })),
      scheduleEvents: company.scheduleEvents.map((event) => ({ ...event })),
    };
  }
}

function statLabel(stat: string): string {
  return stat.charAt(0).toUpperCase() + stat.slice(1);
}

function averageStats(stats: Stats[]): Stats {
  if (stats.length === 0) return { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 };
  const total = stats.reduce(
    (sum, item) => ({
      vocal: sum.vocal + item.vocal,
      dance: sum.dance + item.dance,
      rap: sum.rap + item.rap,
      visual: sum.visual + item.visual,
      charisma: sum.charisma + item.charisma,
    }),
    { vocal: 0, dance: 0, rap: 0, visual: 0, charisma: 0 },
  );
  return {
    vocal: Math.round(total.vocal / stats.length),
    dance: Math.round(total.dance / stats.length),
    rap: Math.round(total.rap / stats.length),
    visual: Math.round(total.visual / stats.length),
    charisma: Math.round(total.charisma / stats.length),
  };
}

export const gameStore = new GameStore();
