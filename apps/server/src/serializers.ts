import { Prisma } from '@prisma/client';
import type {
  AwardCategoryView,
  AwardShowView,
  BrandDealView,
  CompanyView,
  EventLogEntry,
  GroupView,
  MemberView,
  OutfitId,
  ReleaseView,
  RivalCompanyView,
  ScheduleEventView,
  SubUnit,
  WorldSummaryView,
} from '@label/shared-types';
import { ownedOutfitsWithStarter } from '@label/game-core';

export const companyInclude = {
  members: true,
  groups: true,
  releases: true,
  scheduleEvents: true,
  brandDeals: true,
  ownedOutfits: true,
} satisfies Prisma.CompanyInclude;

export type FullCompany = Prisma.CompanyGetPayload<{ include: typeof companyInclude }>;

export const rivalInclude = {
  groups: true,
  members: true,
} satisfies Prisma.CompanyInclude;

export type RivalCompany = Prisma.CompanyGetPayload<{ include: typeof rivalInclude }>;

function parseArray<T>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function toMemberView(member: FullCompany['members'][number]): MemberView {
  return {
    id: member.id,
    companyId: member.companyId,
    name: member.name,
    stats: {
      vocal: member.vocal,
      dance: member.dance,
      rap: member.rap,
      visual: member.visual,
      charisma: member.charisma,
    },
    stamina: member.stamina,
    morale: member.morale,
    loyalty: member.loyalty,
    traits: parseArray<string>(member.traits),
    salary: member.salary,
    groupId: member.groupId,
    lastTrainedWeek: member.lastTrainedWeek,
    outfitId: member.outfitId as OutfitId,
  };
}

export function toGroupView(
  group: FullCompany['groups'][number],
  members: FullCompany['members'],
): GroupView {
  return {
    id: group.id,
    companyId: group.companyId,
    name: group.name,
    memberIds: members.filter((member) => member.groupId === group.id).map((member) => member.id),
    chemistry: group.chemistry,
    hype: group.hype,
    fandom: group.fandom,
    image: group.image,
    subUnits: parseArray<SubUnit>(group.subUnits),
  };
}

export function toReleaseView(release: FullCompany['releases'][number]): ReleaseView {
  return {
    id: release.id,
    companyId: release.companyId,
    groupId: release.groupId,
    title: release.title,
    type: release.type as ReleaseView['type'],
    genre: release.genre as ReleaseView['genre'],
    concept: release.concept as ReleaseView['concept'],
    quality: release.quality,
    budget: release.budget,
    releaseWeek: release.releaseWeek,
    streams: release.streams,
    revenue: release.revenue,
    status: release.status as ReleaseView['status'],
  };
}

export function toScheduleEventView(
  event: FullCompany['scheduleEvents'][number],
): ScheduleEventView {
  return {
    id: event.id,
    companyId: event.companyId,
    groupId: event.groupId,
    type: event.type as ScheduleEventView['type'],
    title: event.title,
    startWeek: event.startWeek,
    durationWeeks: event.durationWeeks,
    cost: event.cost,
    expectedReward: event.expectedReward,
    status: event.status as ScheduleEventView['status'],
    staminaCost: event.staminaCost,
  };
}

export function toBrandDealView(deal: FullCompany['brandDeals'][number]): BrandDealView {
  return {
    id: deal.id,
    companyId: deal.companyId,
    groupId: deal.groupId,
    brandName: deal.brandName,
    value: deal.value,
    durationWeeks: deal.durationWeeks,
    imageFit: deal.imageFit,
    status: deal.status as BrandDealView['status'],
    startWeek: deal.startWeek,
  };
}

export function toCompanyView(company: FullCompany): CompanyView {
  return {
    id: company.id,
    name: company.name,
    emblem: company.emblem,
    focus: company.focus as CompanyView['focus'],
    genre: company.genre as CompanyView['genre'],
    archetype: company.archetype as CompanyView['archetype'],
    difficulty: company.difficulty as CompanyView['difficulty'],
    cash: company.cash,
    reputation: company.reputation,
    week: company.week,
    bankruptWeeks: company.bankruptWeeks,
    members: company.members.map(toMemberView),
    groups: company.groups.map((group) => toGroupView(group, company.members)),
    releases: company.releases
      .map(toReleaseView)
      .sort((a, b) => b.releaseWeek - a.releaseWeek),
    scheduleEvents: company.scheduleEvents.map(toScheduleEventView),
    brandDeals: company.brandDeals.map(toBrandDealView),
    ownedOutfitIds: ownedOutfitsWithStarter(company.ownedOutfits.map((outfit) => outfit.outfitId)),
  };
}

export function toRivalView(company: RivalCompany): RivalCompanyView {
  const topGroup = [...company.groups].sort((a, b) => b.hype - a.hype)[0];
  return {
    id: company.id,
    name: company.name,
    emblem: company.emblem,
    reputation: company.reputation,
    cash: company.cash,
    groupCount: company.groups.length,
    topGroupName: topGroup?.name ?? null,
    topGroupHype: topGroup?.hype ?? 0,
    topGroupFandom: topGroup?.fandom ?? 0,
    isAI: company.isAI,
  };
}

export function toAwardShowView(show: {
  id: string;
  season: number;
  week: number;
  status: string;
  categories: string;
}): AwardShowView {
  return {
    id: show.id,
    season: show.season,
    week: show.week,
    status: show.status as AwardShowView['status'],
    categories: parseArray<AwardCategoryView>(show.categories),
  };
}

export function toEventLogEntry(log: {
  id: string;
  week: number;
  kind: string;
  message: string;
  createdAt: Date;
}): EventLogEntry {
  return {
    id: log.id,
    week: log.week,
    kind: log.kind,
    message: log.message,
    createdAt: log.createdAt.toISOString(),
  };
}

export function toWorldSummary(
  world: {
    id: string;
    name: string;
    inviteCode: string;
    currentWeek: number;
    isPublic: boolean;
    maxCompanies: number;
    fogOfWar: boolean;
  },
  companyCount: number,
  humanCount: number,
  isOwner: boolean,
): WorldSummaryView {
  return {
    id: world.id,
    name: world.name,
    inviteCode: world.inviteCode,
    currentWeek: world.currentWeek,
    isPublic: world.isPublic,
    maxCompanies: world.maxCompanies,
    fogOfWar: world.fogOfWar,
    companyCount,
    humanCount,
    isOwner,
  };
}
