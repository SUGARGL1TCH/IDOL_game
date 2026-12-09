import { Prisma } from '@prisma/client';
import type {
  AwardCategoryView,
  AwardShowView,
  BrandOfferView,
  CompanyCreateInput,
  CompanyView,
  GameStateView,
  GroupCreateInput,
  MarketTrendView,
  PerformanceVenue,
  Program,
  PublicWorldView,
  ReleaseInput,
  ScheduleBookingInput,
  ScheduleEventView,
  Stats,
  WorldCreateInput,
  WorldSettingsInput,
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
  generateMarketTrend,
  getOutfitDefinition,
  getProducerTier,
  getTrainingQuote,
  groupImage,
  isOutfitId,
  outfitPrice,
  isAwardAnnouncementWeek,
  isAwardCeremonyWeek,
  planAutoFanMeetings,
  productionCost,
  projectPerformance,
  projectedReleaseWeek,
  quoteScheduleEvent,
  releaseMarketMultiplier,
  resolveAwardShow,
  resolvePerformance,
  resolveReleaseOutcome,
  resolveScheduledEvent,
  rollReleaseQuality,
  simulateAiWeek,
  socialPromotionOutcome,
  tickCompanyWeek,
  validateCompanyName,
  validateGroupFormation,
  validateReleaseBudget,
  validateReleaseTitle,
  validateScheduleBooking,
  type AwardCompanyInput,
  type AwardReward,
} from '@label/game-core';
import { config, SERVER_VERSION } from '../config';
import { prisma } from '../db';
import { GameError } from '../errors';
import { recordAnalytics } from '../analytics';
import {
  acquireWorldTickLock,
  releaseWorldTickLock,
} from '../locks';
import { broadcastMarket, broadcastTick } from '../realtime';
import {
  companyInclude,
  rivalInclude,
  toAwardShowView,
  toCompanyView,
  toEventLogEntry,
  toRivalView,
  toWorldSummary,
  type FullCompany,
} from '../serializers';
import { createRivalCompanies, generateInviteCode } from './ai-setup';

type Tx = Prisma.TransactionClient;

interface Context {
  membership: {
    id: string;
    worldId: string;
    userId: string;
    world: {
      id: string;
      name: string;
      inviteCode: string;
      currentWeek: number;
      isPublic: boolean;
      maxCompanies: number;
      fogOfWar: boolean;
      lastTickAt: Date | null;
    };
  };
  company: FullCompany;
}

export class GameService {
  async getState(userId: string): Promise<GameStateView> {
    const membership = await prisma.worldMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { world: true },
    });

    if (!membership) {
      return {
        company: null,
        world: null,
        rivals: [],
        eventLog: [],
        awards: [],
        upkeep: 0,
        market: null,
        gameOver: false,
        serverVersion: SERVER_VERSION,
      };
    }

    const company = await prisma.company.findFirst({
      where: { worldId: membership.worldId, ownerId: userId },
      include: companyInclude,
    });
    const rivals = await prisma.company.findMany({
      where: { worldId: membership.worldId, isAI: true },
      include: rivalInclude,
      orderBy: { reputation: 'desc' },
    });
    const awards = await prisma.awardShow.findMany({
      where: { worldId: membership.worldId },
      orderBy: { week: 'asc' },
    });
    const logs = await prisma.eventLog.findMany({
      where: {
        worldId: membership.worldId,
        OR: [{ isPublic: true }, ...(company ? [{ companyId: company.id }] : [])],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const upkeep = company
      ? BALANCE.company.facilityCostPerWeek +
        company.members.reduce((total, member) => total + member.salary, 0)
      : 0;
    const [companyCount, humanCount] = await Promise.all([
      prisma.company.count({ where: { worldId: membership.worldId } }),
      prisma.worldMembership.count({ where: { worldId: membership.worldId } }),
    ]);

    let currentTrend = await prisma.marketTrend.findUnique({
      where: {
        worldId_week: { worldId: membership.worldId, week: membership.world.currentWeek },
      },
    });
    if (!currentTrend) {
      const generated = generateMarketTrend(membership.worldId, membership.world.currentWeek);
      try {
        currentTrend = await prisma.marketTrend.create({
          data: {
            worldId: membership.worldId,
            week: generated.week,
            dominantGenre: generated.dominantGenre,
            dominantConcept: generated.dominantConcept,
            modifier: generated.modifier,
          },
        });
      } catch {
        currentTrend = await prisma.marketTrend.findUnique({
          where: {
            worldId_week: { worldId: membership.worldId, week: membership.world.currentWeek },
          },
        });
      }
    }
    const marketHistory = await prisma.marketTrend.findMany({
      where: { worldId: membership.worldId },
      orderBy: { week: 'desc' },
      take: BALANCE.market.historyWeeks,
    });
    const market = currentTrend
      ? {
          current: trendToView(currentTrend),
          history: marketHistory.map(trendToView).reverse(),
        }
      : null;

    const visibleLogs = logs.map((log) => {
      if (membership.world.fogOfWar && log.kind === 'rival' && log.companyId !== company?.id) {
        return {
          ...log,
          message: 'A rival label made a major move this week.',
        };
      }
      return log;
    });

    return {
      company: company ? toCompanyView(company) : null,
      world: toWorldSummary(
        membership.world,
        companyCount,
        humanCount,
        membership.role === 'owner',
      ),
      rivals: rivals.map(toRivalView),
      eventLog: visibleLogs.map(toEventLogEntry),
      awards: awards.map(toAwardShowView),
      market,
      upkeep,
      gameOver: Boolean(company && company.bankruptWeeks >= BALANCE.company.bankruptcyWeeks),
      serverVersion: SERVER_VERSION,
    };
  }

  async createWorld(userId: string, input: WorldCreateInput): Promise<GameStateView> {
    const existing = await prisma.worldMembership.findFirst({ where: { userId } });
    if (existing) {
      throw new GameError('ALREADY_IN_WORLD', 'You already belong to a world.', 409);
    }
    if (input.maxCompanies < 2 || input.maxCompanies > 8) {
      throw new GameError('INVALID_WORLD_SIZE', 'A world supports 2–8 companies.');
    }
    const name = input.name.trim();
    if (name.length < 3 || name.length > 40) {
      throw new GameError('INVALID_WORLD_NAME', 'World name must be 3–40 characters.');
    }

    await prisma.$transaction(
      async (tx) => {
        let inviteCode = generateInviteCode();
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const clash = await tx.world.findUnique({ where: { inviteCode } });
          if (!clash) break;
          inviteCode = generateInviteCode();
        }
        const world = await tx.world.create({
          data: {
            name,
            inviteCode,
            isPublic: input.isPublic,
            maxCompanies: input.maxCompanies,
            fogOfWar: input.fogOfWar,
            currentWeek: 1,
            createdById: userId,
          },
        });
        await tx.worldMembership.create({
          data: { worldId: world.id, userId, role: 'owner' },
        });
        await createMarketForWeek(tx, world.id, 1);
        const aiCount = Math.min(3, Math.max(0, input.maxCompanies - 1));
        await createRivalCompanies(tx, world.id, world.id, 1, aiCount);
        await tx.eventLog.create({
          data: {
            worldId: world.id,
            week: 1,
            kind: 'world',
            message: `${world.name} opened its doors with invite code ${inviteCode}.`,
            isPublic: true,
          },
        });
      },
      { timeout: 20_000 },
    );

    return this.getState(userId);
  }

  async joinWorld(userId: string, identifier: string): Promise<GameStateView> {
    const existing = await prisma.worldMembership.findFirst({ where: { userId } });
    if (existing) {
      throw new GameError('ALREADY_IN_WORLD', 'You already belong to a world.', 409);
    }
    const world = await prisma.world.findFirst({
      where: {
        OR: [{ inviteCode: identifier.trim().toUpperCase() }, { id: identifier }],
      },
    });
    if (!world) throw new GameError('WORLD_NOT_FOUND', 'No world matches that invite code.', 404);
    const count = await prisma.company.count({ where: { worldId: world.id } });
    if (count >= world.maxCompanies) {
      throw new GameError('WORLD_FULL', 'That world is full.', 409);
    }
    await prisma.worldMembership.create({
      data: { worldId: world.id, userId, role: 'player' },
    });
    return this.getState(userId);
  }

  async publicWorlds(): Promise<PublicWorldView[]> {
    const worlds = await prisma.world.findMany({
      where: { isPublic: true },
      include: {
        _count: { select: { companies: true, players: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    return worlds.map((world) => ({
      id: world.id,
      name: world.name,
      currentWeek: world.currentWeek,
      maxCompanies: world.maxCompanies,
      companyCount: world._count.companies,
      humanCount: world._count.players,
      isFull: world._count.companies >= world.maxCompanies,
    }));
  }

  async updateWorldSettings(userId: string, input: WorldSettingsInput): Promise<GameStateView> {
    const membership = await prisma.worldMembership.findFirst({ where: { userId } });
    if (!membership) throw new GameError('NO_WORLD', 'Join a world first.', 404);
    if (membership.role !== 'owner') {
      throw new GameError('FORBIDDEN', 'Only the world owner can change settings.', 403);
    }
    await prisma.world.update({
      where: { id: membership.worldId },
      data: { fogOfWar: input.fogOfWar },
    });
    return this.getState(userId);
  }

  async createCompany(userId: string, input: CompanyCreateInput): Promise<GameStateView> {
    const nameError = validateCompanyName(input.name);
    if (nameError) throw new GameError('INVALID_NAME', nameError);
    const existing = await prisma.company.findFirst({ where: { ownerId: userId } });
    if (existing) throw new GameError('COMPANY_EXISTS', 'You already own a company.');
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new GameError('USER_NOT_FOUND', 'User not found.', 404);

    const existingMembership = await prisma.worldMembership.findFirst({
      where: { userId },
      include: { world: true },
    });
    if (existingMembership) {
      const count = await prisma.company.count({ where: { worldId: existingMembership.worldId } });
      if (count >= existingMembership.world.maxCompanies) {
        throw new GameError('WORLD_FULL', 'This world has no company slots left.', 409);
      }
    }

    await prisma.$transaction(
      async (tx) => {
        let worldId: string;
        if (existingMembership) {
          worldId = existingMembership.worldId;
        } else {
          let inviteCode = generateInviteCode();
          for (let attempt = 0; attempt < 10; attempt += 1) {
            const clash = await tx.world.findUnique({ where: { inviteCode } });
            if (!clash) break;
            inviteCode = generateInviteCode();
          }
          const world = await tx.world.create({
            data: {
              name: `${input.name} World`,
              inviteCode,
              isPublic: false,
              maxCompanies: 4,
              currentWeek: 1,
              createdById: userId,
            },
          });
          worldId = world.id;
          await tx.worldMembership.create({
            data: { worldId, userId, role: 'owner' },
          });
        }

        const world = await tx.world.findUniqueOrThrow({ where: { id: worldId } });
        const company = await tx.company.create({
          data: {
            worldId,
            ownerId: userId,
            name: input.name.trim(),
            emblem: input.emblem,
            focus: input.focus,
            genre: input.genre,
            archetype: input.archetype,
            difficulty: input.difficulty,
            cash: BALANCE.company.startingCash[input.difficulty],
            reputation:
              BALANCE.company.startingReputation + BALANCE.focus[input.focus].reputationBonus,
            week: world.currentWeek,
          },
        });
        if (!existingMembership) {
          await createMarketForWeek(tx, worldId, world.currentWeek);
          await createRivalCompanies(tx, worldId, worldId);
        }
        await tx.eventLog.create({
          data: {
            worldId,
            companyId: company.id,
            week: world.currentWeek,
            kind: 'company',
            message: `${company.name} was founded with ${company.cash.toLocaleString()} Cr. ${existingMembership ? '' : 'Three rival labels entered the market.'}`,
            isPublic: true,
          },
        });
      },
      { timeout: 20_000 },
    );

    await recordAnalytics('company_created');
    return this.getState(userId);
  }

  async restartCompany(userId: string): Promise<GameStateView> {
    await prisma.$transaction(async (tx) => {
      const context = await this.loadContext(tx, userId);
      if (!context) throw new GameError('NO_COMPANY', 'Create a company first.', 404);
      const old = context.company;
      await tx.company.delete({ where: { id: old.id } });
      const company = await tx.company.create({
        data: {
          worldId: context.membership.worldId,
          ownerId: userId,
          name: old.name,
          emblem: old.emblem,
          focus: old.focus,
          genre: old.genre,
          archetype: old.archetype,
          difficulty: old.difficulty,
          cash: BALANCE.company.startingCash[old.difficulty as keyof typeof BALANCE.company.startingCash],
          reputation:
            BALANCE.company.startingReputation +
            BALANCE.focus[old.focus as keyof typeof BALANCE.focus].reputationBonus,
          week: context.membership.world.currentWeek,
        },
      });
      await tx.eventLog.create({
        data: {
          worldId: context.membership.worldId,
          companyId: company.id,
          week: context.membership.world.currentWeek,
          kind: 'company',
          message: `${company.name} restarted with ${company.cash.toLocaleString()} Cr.`,
          isPublic: true,
        },
      });
    });
    return this.getState(userId);
  }

  async hire(userId: string): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      if (company.members.length >= BALANCE.company.rosterCap) {
        throw new GameError('ROSTER_FULL', `Your roster is full (${BALANCE.company.rosterCap} members).`);
      }
      const pool = generateCandidatePool({
        seed: company.id,
        focus: company.focus as CompanyView['focus'],
        genre: company.genre as CompanyView['genre'],
        difficulty: company.difficulty as CompanyView['difficulty'],
        week: company.week,
      });
      const taken = new Set(
        (await tx.member.findMany({ where: { companyId: company.id }, select: { talentKey: true } }))
          .map((member) => member.talentKey)
          .filter((key): key is string => Boolean(key)),
      );
      const candidate = pool.find((item) => !taken.has(item.id));
      if (!candidate) {
        throw new GameError('NO_TALENT', 'No new candidates this week. Advance a week to refresh the pool.');
      }
      if (company.cash < candidate.signingBonus) {
        throw new GameError(
          'INSUFFICIENT_FUNDS',
          `Signing ${candidate.name} costs ${candidate.signingBonus.toLocaleString()} Cr.`,
        );
      }
      await tx.member.create({
        data: {
          companyId: company.id,
          name: candidate.name,
          vocal: candidate.stats.vocal,
          dance: candidate.stats.dance,
          rap: candidate.stats.rap,
          visual: candidate.stats.visual,
          charisma: candidate.stats.charisma,
          stamina: BALANCE.member.staminaStart,
          morale: BALANCE.member.moraleStart,
          loyalty: BALANCE.member.loyaltyStart,
          traits: JSON.stringify(candidate.traits),
          salary: candidate.salary,
          lastTrainedWeek: company.week - 1,
          talentKey: candidate.id,
        },
      });
      await tx.company.update({
        where: { id: company.id },
        data: { cash: company.cash - candidate.signingBonus },
      });
      await this.log(
        tx,
        context,
        'hire',
        `Signed ${candidate.name} (OVR ${candidate.overall}) for a ${candidate.signingBonus.toLocaleString()} Cr signing bonus.`,
      );
    });
    return this.getState(userId);
  }

  async train(userId: string, memberId: string, program: Program): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      const member = company.members.find((item) => item.id === memberId);
      if (!member) throw new GameError('MEMBER_NOT_FOUND', 'Member not found.');
      if (member.lastTrainedWeek >= company.week) {
        throw new GameError('ALREADY_TRAINED', `${member.name} has already trained this week.`);
      }
      const quote = getTrainingQuote(
        program,
        company.focus as CompanyView['focus'],
        company.archetype as CompanyView['archetype'],
        company.difficulty as CompanyView['difficulty'],
      );
      if (company.cash < quote.cost) {
        throw new GameError('INSUFFICIENT_FUNDS', `${quote.label} costs ${quote.cost.toLocaleString()} Cr.`);
      }
      const result = applyTraining(
        {
          stats: statsFromMember(member),
          traits: memberTraits(member),
          stamina: member.stamina,
          morale: member.morale,
        },
        program,
        company.focus as CompanyView['focus'],
        company.archetype as CompanyView['archetype'],
        company.difficulty as CompanyView['difficulty'],
        createRng(`${company.id}:${member.id}:${company.week}:${Date.now()}:${Math.random()}`),
      );
      if (member.stamina < result.staminaCost) {
        throw new GameError(
          'INSUFFICIENT_STAMINA',
          `${member.name} needs ${result.staminaCost} stamina but only has ${member.stamina}.`,
        );
      }
      const statField = result.stat;
      await tx.member.update({
        where: { id: member.id },
        data: {
          [statField]: result.newValue,
          stamina: Math.max(0, member.stamina - result.staminaCost),
          morale: Math.max(0, Math.min(100, member.morale + result.moraleDelta)),
          lastTrainedWeek: company.week,
        },
      });
      await tx.company.update({ where: { id: company.id }, data: { cash: company.cash - result.cost } });
      await this.log(
        tx,
        context,
        'training',
        `${member.name} trained ${statLabel(statField)} +${result.gain} for ${result.cost.toLocaleString()} Cr.`,
      );
    });
    return this.getState(userId);
  }

  async styleMember(userId: string, memberId: string, outfitId: string): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      if (!isOutfitId(outfitId)) {
        throw new GameError('INVALID_OUTFIT', 'That outfit does not exist.');
      }
      const member = company.members.find((item) => item.id === memberId);
      if (!member) throw new GameError('MEMBER_NOT_FOUND', 'Member not found.');
      const outfit = getOutfitDefinition(outfitId);
      const alreadyOwned = company.ownedOutfits.some((item) => item.outfitId === outfitId);
      const price = outfitPrice(outfitId);

      if (!alreadyOwned && price > 0) {
        if (company.cash < price) {
          throw new GameError(
            'INSUFFICIENT_FUNDS',
            `${outfit.name} costs ${price.toLocaleString()} Cr but the label only has ${company.cash.toLocaleString()} Cr.`,
          );
        }
        await tx.companyOutfit.create({
          data: { companyId: company.id, outfitId },
        });
        await tx.company.update({
          where: { id: company.id },
          data: { cash: company.cash - price },
        });
      }

      await tx.member.update({
        where: { id: member.id },
        data: { outfitId },
      });
      await this.log(
        tx,
        context,
        'style',
        !alreadyOwned && price > 0
          ? `${member.name} was styled in ${outfit.name} for ${price.toLocaleString()} Cr.`
          : `${member.name} changed into ${outfit.name}.`,
      );
    });
    return this.getState(userId);
  }

  async createGroup(userId: string, input: GroupCreateInput): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      const name = input.name.trim();
      if (name.length < 2) throw new GameError('INVALID_GROUP_NAME', 'Group name must be at least 2 characters.');
      if (name.length > BALANCE.group.nameMaxLength) {
        throw new GameError('INVALID_GROUP_NAME', `Group name must be ${BALANCE.group.nameMaxLength} characters or fewer.`);
      }
      if (company.groups.some((group) => group.name.toLowerCase() === name.toLowerCase())) {
        throw new GameError('DUPLICATE_GROUP_NAME', 'A group with that name already exists.');
      }
      const roster = company.members.map((member) => ({
        id: member.id,
        name: member.name,
        groupId: member.groupId,
        stats: statsFromMember(member),
        traits: memberTraits(member),
      }));
      const error = validateGroupFormation({
        memberIds: input.memberIds,
        roster,
        archetype: company.archetype as CompanyView['archetype'],
      });
      if (error) throw new GameError('INVALID_GROUP', error);
      const members = company.members.filter((member) => input.memberIds.includes(member.id));
      const group = await tx.group.create({
        data: {
          companyId: company.id,
          name,
          chemistry: buildGroupChemistry(
            members.map((member) => ({ stats: statsFromMember(member), traits: memberTraits(member) })),
            company.archetype as CompanyView['archetype'],
          ),
          hype: BALANCE.group.hypeStart,
          fandom: BALANCE.group.fandomStart,
          image: groupImage(members.map((member) => statsFromMember(member))),
          subUnits: '[]',
        },
      });
      await tx.member.updateMany({
        where: { id: { in: members.map((member) => member.id) } },
        data: { groupId: group.id },
      });
      await this.log(
        tx,
        context,
        'group',
        `Formed ${group.name} with ${members.length} members. Chemistry starts at ${group.chemistry}.`,
      );
    });
    return this.getState(userId);
  }

  async produceRelease(userId: string, input: ReleaseInput): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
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
      const groupStats = averageStats(members.map((member) => statsFromMember(member)));
      let trend = await tx.marketTrend.findUnique({
        where: { worldId_week: { worldId: company.worldId, week: company.week } },
      });
      if (!trend) {
        await createMarketForWeek(tx, company.worldId, company.week);
        trend = await tx.marketTrend.findUnique({
          where: { worldId_week: { worldId: company.worldId, week: company.week } },
        });
      }
      const quality = rollReleaseQuality(
        {
          type: input.type,
          budget: input.budget,
          producerLevel: input.producerLevel,
          groupStats,
          chemistry: group.chemistry,
          genre: input.genre,
          focus: company.focus as CompanyView['focus'],
          concept: input.concept,
          trend: trend ? trendToView(trend) : undefined,
        },
        createRng(`${company.id}:release:${group.id}:${company.week}:${input.title}:${Date.now()}`),
      );
      const releaseWeek = projectedReleaseWeek(company.week, input.type);
      const release = await tx.release.create({
        data: {
          companyId: company.id,
          groupId: group.id,
          title: input.title.trim(),
          type: input.type,
          genre: input.genre,
          concept: input.concept,
          quality: quality.quality,
          budget: cost,
          releaseWeek,
          status: 'SCHEDULED',
        },
      });
      await tx.company.update({ where: { id: company.id }, data: { cash: company.cash - cost } });
      await this.log(
        tx,
        context,
        'release',
        `${group.name} finished recording “${release.title}” (${release.quality} quality, ${tier.label}) for ${cost.toLocaleString()} Cr. Drops week ${releaseWeek}.`,
      );
    });
    return this.getState(userId);
  }

  async socialPromote(userId: string, groupId: string, spend: number): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      const group = company.groups.find((item) => item.id === groupId);
      if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
      const social = BALANCE.promotion.social;
      if (!Number.isFinite(spend) || spend < social.minSpend || spend > social.maxSpend) {
        throw new GameError(
          'INVALID_SPEND',
          `A social campaign costs ${social.minSpend.toLocaleString()}–${social.maxSpend.toLocaleString()} Cr.`,
        );
      }
      const usage = await tx.companyAction.findUnique({
        where: {
          companyId_groupId_week_kind: {
            companyId: company.id,
            groupId: group.id,
            week: company.week,
            kind: 'SOCIAL',
          },
        },
      });
      if ((usage?.count ?? 0) >= social.maxPerGroupPerWeek) {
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
        createRng(`${company.id}:social:${group.id}:${company.week}:${Date.now()}`),
      );
      await tx.group.update({
        where: { id: group.id },
        data: {
          hype: Math.min(social.hypeCap, group.hype + outcome.hypeGain),
          fandom: Math.max(0, group.fandom + outcome.fandomGain),
        },
      });
      await tx.company.update({
        where: { id: company.id },
        data: {
          cash: company.cash - spend,
          reputation: Math.max(0, company.reputation + outcome.reputationDelta),
        },
      });
      if (outcome.moraleDelta !== 0) {
        await tx.member.updateMany({
          where: { companyId: company.id, groupId: group.id },
          data: { morale: { increment: outcome.moraleDelta } },
        });
      }
      await tx.companyAction.upsert({
        where: {
          companyId_groupId_week_kind: {
            companyId: company.id,
            groupId: group.id,
            week: company.week,
            kind: 'SOCIAL',
          },
        },
        update: { count: { increment: 1 } },
        create: { companyId: company.id, groupId: group.id, week: company.week, kind: 'SOCIAL' },
      });
      await this.log(
        tx,
        context,
        outcome.scandal ? 'scandal' : 'promotion',
        `${group.name} social campaign (${spend.toLocaleString()} Cr): +${outcome.hypeGain} hype, +${outcome.fandomGain} fandom. ${outcome.message}`,
      );
    });
    return this.getState(userId);
  }

  async getBrandOffers(userId: string, groupId: string): Promise<BrandOfferView[]> {
    const context = await this.loadContext(prisma, userId);
    if (!context) throw new GameError('NO_COMPANY', 'Create a company first.', 404);
    const group = context.company.groups.find((item) => item.id === groupId);
    if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
    return generateBrandOffers({ group, week: context.company.week });
  }

  async acceptBrandDeal(userId: string, groupId: string, offerId: string): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      const group = company.groups.find((item) => item.id === groupId);
      if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
      const activeDeals = company.brandDeals.filter(
        (deal) => deal.groupId === groupId && deal.status === 'ACTIVE',
      ).length;
      if (activeDeals >= BALANCE.promotion.brand.maxActivePerGroup) {
        throw new GameError('ACTIVE_DEAL', `${group.name} already has an active brand deal.`);
      }
      const offer = generateBrandOffers({ group, week: company.week }).find((item) => item.id === offerId);
      if (!offer) throw new GameError('OFFER_NOT_FOUND', 'That offer expired. Refresh the offer list.');
      if (!brandDealIsAcceptable(offer)) {
        throw new GameError(
          'IMAGE_MISMATCH',
          `${offer.brandName} passed on the group: image fit ${offer.imageFit} is below ${BALANCE.promotion.brand.minImageFit}.`,
        );
      }
      const gains = brandDealAudienceGains(offer);
      await tx.brandDeal.create({
        data: {
          companyId: company.id,
          groupId: group.id,
          brandName: offer.brandName,
          value: offer.value,
          durationWeeks: offer.durationWeeks,
          imageFit: offer.imageFit,
          status: 'ACTIVE',
          startWeek: company.week,
        },
      });
      await tx.company.update({
        where: { id: company.id },
        data: {
          cash: company.cash + offer.value,
          reputation: Math.round((company.reputation + gains.reputation) * 100) / 100,
        },
      });
      await tx.group.update({
        where: { id: group.id },
        data: {
          hype: Math.min(BALANCE.promotion.social.hypeCap, group.hype + gains.hype),
          fandom: Math.max(0, group.fandom + gains.fandom),
        },
      });
      await this.log(
        tx,
        context,
        'brand',
        `${group.name} signed ${offer.brandName} for ${offer.value.toLocaleString()} Cr (image fit ${offer.imageFit}, ${offer.durationWeeks} weeks).`,
      );
    });
    return this.getState(userId);
  }

  async bookPerformance(userId: string, groupId: string, venue: PerformanceVenue): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
      const group = company.groups.find((item) => item.id === groupId);
      if (!group) throw new GameError('GROUP_NOT_FOUND', 'Group not found.');
      const usage = await tx.companyAction.findUnique({
        where: {
          companyId_groupId_week_kind: {
            companyId: company.id,
            groupId: group.id,
            week: company.week,
            kind: 'PERFORMANCE',
          },
        },
      });
      if (usage) throw new GameError('PERFORMANCE_LIMIT', `${group.name} already performed this week.`);
      const members = company.members.filter((member) => member.groupId === group.id);
      if (members.length === 0) throw new GameError('EMPTY_GROUP', 'This group has no members.');
      const groupStats = averageStats(members.map((member) => statsFromMember(member)));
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
        createRng(`${company.id}:performance:${group.id}:${company.week}:${Date.now()}`),
      );
      await tx.company.update({
        where: { id: company.id },
        data: {
          cash: company.cash - outcome.cost + outcome.revenue,
          reputation: Math.round((company.reputation + outcome.reputationGain) * 100) / 100,
        },
      });
      await tx.group.update({
        where: { id: group.id },
        data: {
          fandom: Math.max(0, group.fandom + outcome.fandomGain),
          hype: Math.min(BALANCE.promotion.social.hypeCap, group.hype + outcome.hypeGain),
        },
      });
      for (const member of members) {
        await tx.member.update({
          where: { id: member.id },
          data: {
            stamina: Math.max(0, member.stamina - outcome.staminaCost),
            morale: Math.min(100, member.morale + 2),
          },
        });
      }
      await tx.companyAction.create({
        data: {
          companyId: company.id,
          groupId: group.id,
          week: company.week,
          kind: 'PERFORMANCE',
        },
      });
      await this.log(
        tx,
        context,
        'performance',
        `${group.name} played ${BALANCE.promotion.performance.venues[venue].label}: ${outcome.revenue.toLocaleString()} Cr revenue, +${outcome.fandomGain} fandom, +${outcome.hypeGain} hype.`,
      );
    });
    return this.getState(userId);
  }

  async bookScheduleEvent(userId: string, input: ScheduleBookingInput): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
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
        existingEvents: existing.map((event) => ({
          type: event.type as ScheduleEventView['type'],
          startWeek: event.startWeek,
          durationWeeks: event.durationWeeks,
          status: event.status as ScheduleEventView['status'],
        })),
      });
      if (!validation.ok) {
        throw new GameError('SCHEDULE_CONFLICT', validation.error ?? 'This booking conflicts with the schedule.');
      }
      const quote = quoteScheduleEvent(input.type, group);
      const event = await tx.scheduleEvent.create({
        data: {
          companyId: company.id,
          groupId: group.id,
          type: input.type,
          title: `${quote.label} — ${group.name}`,
          startWeek: input.startWeek,
          durationWeeks: 1,
          cost: quote.cost,
          expectedReward: quote.expectedReward,
          staminaCost: quote.staminaCost,
          status: 'BOOKED',
        },
      });
      await this.log(
        tx,
        context,
        'booking',
        `${group.name} booked ${quote.label.toLowerCase()} for week ${input.startWeek} (cost ${quote.cost.toLocaleString()} Cr, expected ${quote.expectedReward.toLocaleString()} Cr).`,
      );
    });
    return this.getState(userId);
  }

  async cancelScheduleEvent(userId: string, eventId: string): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const event = context.company.scheduleEvents.find((item) => item.id === eventId);
      if (!event) throw new GameError('EVENT_NOT_FOUND', 'Scheduled event not found.');
      if (event.status !== 'BOOKED') {
        throw new GameError('EVENT_NOT_CANCELLABLE', 'Only booked events can be cancelled.');
      }
      await tx.scheduleEvent.delete({ where: { id: eventId } });
      await this.log(tx, context, 'booking', `Cancelled ${event.title} for week ${event.startWeek}.`);
    });
    return this.getState(userId);
  }

  async autoSchedule(userId: string, groupId: string, weeks: number): Promise<GameStateView> {
    await this.mutate(userId, async (tx, context) => {
      const company = context.company;
      this.assertPlayable(company);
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
        existingEvents: existing.map((event) => ({
          type: event.type as ScheduleEventView['type'],
          startWeek: event.startWeek,
          durationWeeks: event.durationWeeks,
          status: event.status as ScheduleEventView['status'],
        })),
      });
      if (plannedWeeks.length === 0) {
        throw new GameError('NOTHING_TO_SCHEDULE', 'No free weeks or not enough cash for automatic fan meetings.');
      }
      const quote = quoteScheduleEvent('FANMEETING', group);
      for (const startWeek of plannedWeeks) {
        await tx.scheduleEvent.create({
          data: {
            companyId: company.id,
            groupId: group.id,
            type: 'FANMEETING',
            title: `Fan meeting — ${group.name}`,
            startWeek,
            durationWeeks: 1,
            cost: quote.cost,
            expectedReward: quote.expectedReward,
            staminaCost: quote.staminaCost,
            status: 'BOOKED',
          },
        });
      }
      await this.log(
        tx,
        context,
        'booking',
        `Auto-scheduler added ${plannedWeeks.length} fan meeting${plannedWeeks.length === 1 ? '' : 's'} for ${group.name}.`,
      );
    });
    return this.getState(userId);
  }

  async advance(userId: string): Promise<GameStateView> {
    const membership = await prisma.worldMembership.findFirst({ where: { userId } });
    if (!membership) throw new GameError('NO_COMPANY', 'Create a company first.', 404);
    const worldId = membership.worldId;
    const hasLock = await acquireWorldTickLock(worldId);
    if (!hasLock) {
      throw new GameError('TICK_IN_PROGRESS', 'Another player is already advancing this world.', 409);
    }
    let tickedWeek = 0;

    try {
      await prisma.$transaction(
      async (tx) => {
        const context = await this.loadContext(tx, userId);
        if (!context) throw new GameError('NO_COMPANY', 'Create a company first.', 404);
        const company = context.company;
        this.assertPlayable(company);
        const connectedPlayers = await tx.worldMembership.count({ where: { worldId } });
        const lastTickAt = context.membership.world.lastTickAt;
        if (connectedPlayers > 1 && lastTickAt) {
          const elapsed = Date.now() - lastTickAt.getTime();
          if (elapsed < config.tickCooldownMs) {
            throw new GameError(
              'TICK_COOLDOWN',
              `This shared world can advance once per hour. Next tick in ${Math.ceil((config.tickCooldownMs - elapsed) / 60_000)} minute(s).`,
              429,
              { nextTickAt: new Date(lastTickAt.getTime() + config.tickCooldownMs).toISOString() },
            );
          }
        }
        const currentWeek = context.membership.world.currentWeek;
        const newWeek = currentWeek + 1;
        tickedWeek = newWeek;
        const newTrend = await ensureMarketForWeek(tx, worldId, newWeek);

        await this.resolvePlayerScheduleEvents(tx, company, currentWeek);
        await this.resolvePlayerReleases(tx, company, currentWeek, newTrend);
        await this.progressBrandDeals(tx, company, currentWeek);
        for (const group of company.groups) {
          group.hype = decayGroupHype(group.hype);
        }

        const tick = tickCompanyWeek(
          {
            cash: company.cash,
            reputation: company.reputation,
            week: currentWeek,
            bankruptWeeks: company.bankruptWeeks,
            members: company.members.map((member) => ({
              id: member.id,
              salary: member.salary,
              stamina: member.stamina,
              morale: member.morale,
              loyalty: member.loyalty,
            })),
          },
          createRng(`${company.id}:week:${currentWeek}`),
        );

        for (const member of company.members) {
          const updated = tick.members.find((item) => item.id === member.id);
          if (!updated) continue;
          member.stamina = updated.stamina;
          member.morale = updated.morale;
          member.loyalty = updated.loyalty;
          await tx.member.update({
            where: { id: member.id },
            data: {
              stamina: updated.stamina,
              morale: updated.morale,
              loyalty: updated.loyalty,
            },
          });
        }
        for (const group of company.groups) {
          await tx.group.update({
            where: { id: group.id },
            data: { hype: group.hype, fandom: group.fandom, chemistry: group.chemistry },
          });
        }
        await tx.company.update({
          where: { id: company.id },
          data: {
            cash: tick.cash,
            reputation: tick.reputation,
            bankruptWeeks: tick.bankruptWeeks,
            week: newWeek,
          },
        });
        for (const entry of tick.log) {
          await tx.eventLog.create({
            data: {
              worldId,
              companyId: company.id,
              week: currentWeek,
              kind: entry.kind,
              message: entry.message,
              isPublic: true,
            },
          });
        }

        await this.runRivalAi(tx, worldId, newWeek, newTrend);
        await this.runAwards(tx, worldId, newWeek, newTrend);
        await tx.eventLog.create({
          data: {
            worldId,
            companyId: company.id,
            week: newWeek,
            kind: 'market',
            message: `Market trend: ${newTrend.dominantGenre} / ${newTrend.dominantConcept} leads at ×${newTrend.modifier.toFixed(2)}.`,
            isPublic: true,
          },
        });

        await tx.world.update({
          where: { id: worldId },
          data: {
            currentWeek: newWeek,
            season: awardSeasonForWeek(newWeek),
            lastTickAt: new Date(),
          },
        });
        await tx.eventLog.create({
          data: {
            worldId,
            companyId: company.id,
            week: newWeek,
            kind: 'week',
            message: `World advanced to week ${newWeek}.`,
            isPublic: true,
          },
        });
      },
      { timeout: 30_000 },
      );
    } finally {
      await releaseWorldTickLock(worldId);
    }

    const state = await this.getState(userId);
    await recordAnalytics('week_advanced');
    const world = await prisma.world.findUnique({ where: { id: worldId } });
    const resultShow = state.awards.find(
      (show) => show.week === tickedWeek && show.status === 'COMPLETED',
    );
    const nominationShow = state.awards.find(
      (show) => show.week === tickedWeek + 1 && show.status === 'NOMINATED',
    );
    const rivalLogs = await prisma.eventLog.findMany({
      where: { worldId, week: tickedWeek, kind: 'rival' },
      orderBy: { createdAt: 'asc' },
      take: 5,
    });
    broadcastTick({
      worldId,
      week: tickedWeek,
      actorUserId: userId,
      nominations: nominationShow ?? null,
      results: resultShow ?? null,
      rivalEvents: rivalLogs.map((entry) => entry.message),
      fogOfWar: world?.fogOfWar ?? true,
    });
    if (state.market?.current) {
      broadcastMarket(worldId, state.market.current);
    }
    return state;
  }

  private async resolvePlayerScheduleEvents(
    tx: Tx,
    company: FullCompany,
    currentWeek: number,
  ): Promise<void> {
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
        await tx.scheduleEvent.update({ where: { id: event.id }, data: { status: 'MISSED' } });
        continue;
      }
      const members = company.members.filter((member) => member.groupId === group.id);
      const outcome = resolveScheduledEvent(
        {
          type: event.type as ScheduleEventView['type'],
          startWeek: event.startWeek,
          group: {
            name: group.name,
            chemistry: group.chemistry,
            fandom: group.fandom,
            hype: group.hype,
          },
          memberStamina: members.map((member) => member.stamina),
          rehearsalBonus: event.type !== 'REHEARSAL' && rehearsed.has(group.id) ? 0.1 : 0,
        },
        createRng(`${company.id}:schedule:${event.id}`),
      );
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
      await tx.scheduleEvent.update({ where: { id: event.id }, data: { status: outcome.status } });
      await tx.eventLog.create({
        data: {
          worldId: company.worldId,
          companyId: company.id,
          week: event.startWeek,
          kind: outcome.status === 'MISSED' ? 'missed' : 'schedule',
          message: `${outcome.message} (${outcome.cost.toLocaleString()} Cr cost${outcome.reward ? `, ${outcome.reward.toLocaleString()} Cr earned` : ''}).`,
          isPublic: true,
        },
      });
    }
  }

  private async resolvePlayerReleases(
    tx: Tx,
    company: FullCompany,
    currentWeek: number,
    trend: Prisma.MarketTrendGetPayload<object>,
  ): Promise<void> {
    const due = company.releases.filter(
      (release) => release.status === 'SCHEDULED' && release.releaseWeek <= currentWeek + 1,
    );
    for (const release of due) {
      const group = company.groups.find((item) => item.id === release.groupId);
      if (!group) {
        await tx.release.update({ where: { id: release.id }, data: { status: 'RELEASED' } });
        continue;
      }
      const outcome = resolveReleaseOutcome(
        {
          release: { type: release.type as 'SINGLE' | 'ALBUM', quality: release.quality },
          group: { fandom: group.fandom, hype: group.hype },
          marketMultiplier: releaseMarketMultiplier(
            trendToView(trend),
            release.genre as ReleaseInput['genre'],
            release.concept as ReleaseInput['concept'],
          ),
        },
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
      await tx.release.update({
        where: { id: release.id },
        data: {
          status: 'RELEASED',
          streams: outcome.streams,
          revenue: outcome.revenue,
        },
      });
      await tx.eventLog.create({
        data: {
          worldId: company.worldId,
          companyId: company.id,
          week: release.releaseWeek,
          kind: 'release',
          message: `“${release.title}” by ${group.name} released: ${outcome.streams.toLocaleString()} streams, ${outcome.revenue.toLocaleString()} Cr revenue.`,
          isPublic: true,
        },
      });
    }
  }

  private async progressBrandDeals(
    tx: Tx,
    company: FullCompany,
    currentWeek: number,
  ): Promise<void> {
    for (const deal of company.brandDeals) {
      if (deal.status !== 'ACTIVE') continue;
      if (currentWeek + 1 >= deal.startWeek + deal.durationWeeks) {
        deal.status = 'COMPLETED';
        await tx.brandDeal.update({ where: { id: deal.id }, data: { status: 'COMPLETED' } });
        const group = company.groups.find((item) => item.id === deal.groupId);
        await tx.eventLog.create({
          data: {
            worldId: company.worldId,
            companyId: company.id,
            week: currentWeek + 1,
            kind: 'brand',
            message: `${deal.brandName} campaign with ${group?.name ?? 'the group'} completed after ${deal.durationWeeks} weeks.`,
            isPublic: true,
          },
        });
      }
    }
  }

  private async runRivalAi(
    tx: Tx,
    worldId: string,
    week: number,
    trend: Prisma.MarketTrendGetPayload<object>,
  ): Promise<void> {
    const rivals = await tx.company.findMany({
      where: { worldId, isAI: true },
      include: companyInclude,
    });
    for (const rival of rivals) {
      const groups = rival.groups.map((group) => ({
        id: group.id,
        name: group.name,
        chemistry: group.chemistry,
        hype: group.hype,
        fandom: group.fandom,
        memberStats: rival.members
          .filter((member) => member.groupId === group.id)
          .map((member) => statsFromMember(member)),
      }));
      const result = simulateAiWeek(
        {
          companyId: rival.id,
          name: rival.name,
          genre: rival.genre as CompanyView['genre'],
          focus: rival.focus as CompanyView['focus'],
          reputation: rival.reputation,
          cash: rival.cash,
          week,
          aggression: BALANCE.difficulty[rival.difficulty as CompanyView['difficulty']].rivalAggression,
          groups,
          marketTrend: trendToView(trend),
        },
        `${worldId}:rival:${rival.id}:${week}`,
      );
      await tx.company.update({
        where: { id: rival.id },
        data: { cash: result.cash, reputation: result.reputation, week },
      });
      for (const group of result.groups) {
        await tx.group.update({
          where: { id: group.id },
          data: { hype: Math.min(100, group.hype), fandom: Math.max(0, group.fandom) },
        });
      }
      if (result.release) {
        await tx.release.create({
          data: {
            companyId: rival.id,
            groupId: result.release.groupId,
            title: result.release.title,
            type: result.release.type,
            genre: result.release.genre,
            concept: result.release.concept,
            quality: result.release.quality,
            budget: result.release.budget,
            releaseWeek: result.release.releaseWeek,
            streams: result.release.streams,
            revenue: result.release.revenue,
            status: 'RELEASED',
          },
        });
        const group = rival.groups.find((item) => item.id === result.release!.groupId);
        await tx.eventLog.create({
          data: {
            worldId,
            companyId: rival.id,
            week,
            kind: 'rival',
            message: `${rival.name} released “${result.release.title}” by ${group?.name ?? 'their group'} (Q${result.release.quality}, ${result.release.streams.toLocaleString()} streams).`,
            isPublic: true,
          },
        });
      }
    }
  }

  private async runAwards(
    tx: Tx,
    worldId: string,
    week: number,
    trend: Prisma.MarketTrendGetPayload<object>,
  ): Promise<void> {
    const companies = await tx.company.findMany({
      where: { worldId },
      include: companyInclude,
    });
    const awardCompanies: AwardCompanyInput[] = companies.map((company) =>
      awardInputFromCompany(company),
    );
    const awardTrend = {
      dominantGenre: trend.dominantGenre as ReleaseInput['genre'],
      dominantConcept: trend.dominantConcept as ReleaseInput['concept'],
      modifier: trend.modifier,
    };

    if (isAwardAnnouncementWeek(week)) {
      const showWeek = week + 1;
      const existing = await tx.awardShow.findUnique({
        where: { worldId_week: { worldId, week: showWeek } },
      });
      if (!existing) {
        const show = buildAwardShow({
          id: 'pending',
          week: showWeek,
          season: awardSeasonForWeek(showWeek),
          companies: awardCompanies,
          trend: awardTrend,
        });
        const created = await tx.awardShow.create({
          data: {
            worldId,
            week: showWeek,
            season: show.season,
            status: 'NOMINATED',
            categories: JSON.stringify(show.categories),
            winners: '[]',
          },
        });
        const summary = show.categories
          .filter((category) => category.nominees.length > 0)
          .map((category) => `${category.label}: ${category.nominees.map((nominee) => nominee.label).join(', ')}`)
          .join(' · ');
        await tx.eventLog.create({
          data: {
            worldId,
            week,
            kind: 'award',
            message: `Season ${show.season} Starlight Awards nominees announced for week ${showWeek}. ${summary || 'No eligible nominees.'}`,
            isPublic: true,
          },
        });
        void created;
      }
    }

    if (isAwardCeremonyWeek(week)) {
      let record = await tx.awardShow.findUnique({
        where: { worldId_week: { worldId, week } },
      });
      if (!record) {
        const show = buildAwardShow({
          id: 'pending',
          week,
          season: awardSeasonForWeek(week),
          companies: awardCompanies,
          trend: awardTrend,
        });
        record = await tx.awardShow.create({
          data: {
            worldId,
            week,
            season: show.season,
            status: 'NOMINATED',
            categories: JSON.stringify(show.categories),
            winners: '[]',
          },
        });
      }
      if (record.status === 'COMPLETED') return;

      const attendedGroupIds = new Set(
        companies.flatMap((company) =>
          company.scheduleEvents
            .filter(
              (event) =>
                event.type === 'AWARDS' &&
                event.status === 'COMPLETED' &&
                event.startWeek === week,
            )
            .map((event) => event.groupId),
        ),
      );
      const existingShow: AwardShowView = toAwardShowWithCategories(record);
      const resolution = resolveAwardShow(
        existingShow,
        createRng(`${worldId}:awards:${record.id}`),
        attendedGroupIds,
      );
      const winners = resolution.show.categories.map((category) => ({
        key: category.key,
        nomineeId: category.winnerId,
      }));
      await tx.awardShow.update({
        where: { id: record.id },
        data: {
          status: 'COMPLETED',
          categories: JSON.stringify(resolution.show.categories),
          winners: JSON.stringify(winners),
        },
      });
      await this.applyAwardRewards(tx, resolution.rewards, companies);
      for (const category of resolution.show.categories) {
        const winner = category.nominees.find((nominee) => nominee.id === category.winnerId);
        if (!winner) continue;
        await tx.eventLog.create({
          data: {
            worldId,
            week,
            kind: 'award',
            message: `${winner.label} (${winner.companyName}) won ${category.label} at the Season ${resolution.show.season} Starlight Awards.`,
            isPublic: true,
          },
        });
      }
      await tx.eventLog.create({
        data: {
          worldId,
          week,
          kind: 'award',
          message: `Season ${resolution.show.season} Starlight Awards complete. ${resolution.rewards.filter((reward) => reward.place === 'winner').length} category wins resolved.`,
          isPublic: true,
        },
      });
    }
  }

  private async applyAwardRewards(
    tx: Tx,
    rewards: AwardReward[],
    companies: FullCompany[],
  ): Promise<void> {
    for (const reward of rewards) {
      const company = companies.find((item) => item.id === reward.companyId);
      if (!company) continue;
      await tx.company.update({
        where: { id: company.id },
        data: {
          cash: { increment: reward.cash },
          reputation: { increment: reward.reputation },
        },
      });
      const group = company.groups.find((item) => item.id === reward.groupId);
      if (group) {
        await tx.group.update({
          where: { id: group.id },
          data: {
            hype: { increment: reward.hype },
            fandom: { increment: reward.fandom },
          },
        });
        const members = company.members.filter((member) => member.groupId === group.id);
        for (const member of members) {
          await tx.member.update({
            where: { id: member.id },
            data: { morale: Math.min(100, member.morale + reward.morale) },
          });
        }
      }
    }
  }

  private async mutate(
    userId: string,
    action: (tx: Tx, context: Context) => Promise<void>,
  ): Promise<void> {
    await prisma.$transaction(
      async (tx) => {
        const context = await this.loadContext(tx, userId);
        if (!context) throw new GameError('NO_COMPANY', 'Create a company first.', 404);
        await action(tx, context);
      },
      { timeout: 20_000 },
    );
  }

  private async loadContext(
    client: Prisma.TransactionClient | typeof prisma,
    userId: string,
  ): Promise<Context | null> {
    const membership = await client.worldMembership.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { world: true },
    });
    if (!membership) return null;
    const company = await client.company.findFirst({
      where: { worldId: membership.worldId, ownerId: userId },
      include: companyInclude,
    });
    if (!company) return null;
    return { membership, company };
  }

  private assertPlayable(company: FullCompany): void {
    if (company.bankruptWeeks >= BALANCE.company.bankruptcyWeeks) {
      throw new GameError('GAME_OVER', 'The label is bankrupt. Restart to play again.');
    }
  }

  private async log(tx: Tx, context: Context, kind: string, message: string): Promise<void> {
    await tx.eventLog.create({
      data: {
        worldId: context.membership.worldId,
        companyId: context.company.id,
        week: context.company.week,
        kind,
        message,
        isPublic: true,
      },
    });
  }
}

function trendToView(trend: {
  week: number;
  dominantGenre: string;
  dominantConcept: string;
  modifier: number;
}): MarketTrendView {
  return {
    week: trend.week,
    dominantGenre: trend.dominantGenre as MarketTrendView['dominantGenre'],
    dominantConcept: trend.dominantConcept as MarketTrendView['dominantConcept'],
    modifier: trend.modifier,
  };
}

async function createMarketForWeek(tx: Tx, worldId: string, week: number): Promise<void> {
  const trend = generateMarketTrend(worldId, week);
  await tx.marketTrend.upsert({
    where: { worldId_week: { worldId, week } },
    update: {},
    create: {
      worldId,
      week,
      dominantGenre: trend.dominantGenre,
      dominantConcept: trend.dominantConcept,
      modifier: trend.modifier,
    },
  });
}

async function ensureMarketForWeek(
  tx: Tx,
  worldId: string,
  week: number,
): Promise<Prisma.MarketTrendGetPayload<object>> {
  let trend = await tx.marketTrend.findUnique({
    where: { worldId_week: { worldId, week } },
  });
  if (!trend) {
    await createMarketForWeek(tx, worldId, week);
    trend = await tx.marketTrend.findUnique({
      where: { worldId_week: { worldId, week } },
    });
  }
  return trend!;
}

function awardInputFromCompany(company: FullCompany): AwardCompanyInput {
  return {
    id: company.id,
    name: company.name,
    reputation: company.reputation,
    groups: company.groups.map((group) => ({
      id: group.id,
      name: group.name,
      fandom: group.fandom,
      hype: group.hype,
      releases: company.releases
        .filter((release) => release.groupId === group.id)
        .map((release) => ({
          id: release.id,
          title: release.title,
          type: release.type as 'SINGLE' | 'ALBUM',
          quality: release.quality,
          releaseWeek: release.releaseWeek,
          status: release.status as 'SCHEDULED' | 'RELEASED',
          genre: release.genre as CompanyView['genre'],
          concept: release.concept as ReleaseInput['concept'],
        })),
    })),
  };
}

function toAwardShowWithCategories(record: {
  id: string;
  season: number;
  week: number;
  status: string;
  categories: string;
}): AwardShowView {
  let categories: AwardCategoryView[] = [];
  try {
    const parsed = JSON.parse(record.categories);
    if (Array.isArray(parsed)) categories = parsed as AwardCategoryView[];
  } catch {
    // Keep an empty category list if stored JSON is corrupt.
  }
  return {
    id: record.id,
    season: record.season,
    week: record.week,
    status: record.status as AwardShowView['status'],
    categories,
  };
}

function memberTraits(member: { traits: string }): string[] {
  try {
    const parsed = JSON.parse(member.traits);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function statsFromMember(member: {
  vocal: number;
  dance: number;
  rap: number;
  visual: number;
  charisma: number;
}): Stats {
  return {
    vocal: member.vocal,
    dance: member.dance,
    rap: member.rap,
    visual: member.visual,
    charisma: member.charisma,
  };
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

function statLabel(stat: string): string {
  return stat.charAt(0).toUpperCase() + stat.slice(1);
}

export const gameService = new GameService();

// Re-exported for type-safe calls in routes/tests.
export type { AwardReward };
