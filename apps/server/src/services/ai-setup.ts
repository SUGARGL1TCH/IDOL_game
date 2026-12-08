import { Prisma } from '@prisma/client';
import type { Archetype, Difficulty, Focus, Genre, Stats } from '@label/shared-types';
import {
  BALANCE,
  buildGroupChemistry,
  createRng,
  generateCandidatePool,
  groupImage,
  resolveReleaseOutcome,
  rollReleaseQuality,
} from '@label/game-core';

interface RivalSpec {
  name: string;
  emblem: string;
  focus: Focus;
  genre: Genre;
  archetype: Archetype;
  difficulty: Difficulty;
  reputation: number;
  cash: number;
  persona: string;
}

const RIVAL_SPECS: RivalSpec[] = [
  {
    name: 'Velvet Riot',
    emblem: '⚡',
    focus: 'DANCE',
    genre: 'EDM',
    archetype: 'GIRL',
    difficulty: 'NORMAL',
    reputation: 34,
    cash: 160_000,
    persona: 'High-gloss dance act with aggressive release cadence.',
  },
  {
    name: 'Static Bloom',
    emblem: '✹',
    focus: 'HIPHOP',
    genre: 'HIPHOP',
    archetype: 'BOY',
    difficulty: 'NORMAL',
    reputation: 26,
    cash: 145_000,
    persona: 'Streetwise rap collective chasing viral moments.',
  },
  {
    name: 'Midnight Arc',
    emblem: '☾',
    focus: 'VOCAL',
    genre: 'BALLAD',
    archetype: 'COED',
    difficulty: 'HARD',
    reputation: 31,
    cash: 175_000,
    persona: 'Prestige vocal house with award-season ambitions.',
  },
];

const SINGLE_TITLES = ['Signal Fire', 'Glasshouse', 'Velvet Hour', 'Static Hearts', 'Afterimage'];
const CONCEPTS = ['BRIGHT', 'DARK', 'RETRO', 'FUTURISTIC', 'EMOTIONAL', 'REBEL'] as const;

function averageStats(stats: Stats[]): Stats {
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
    vocal: Math.round(total.vocal / Math.max(1, stats.length)),
    dance: Math.round(total.dance / Math.max(1, stats.length)),
    rap: Math.round(total.rap / Math.max(1, stats.length)),
    visual: Math.round(total.visual / Math.max(1, stats.length)),
    charisma: Math.round(total.charisma / Math.max(1, stats.length)),
  };
}

/** Creates the three standard rival labels for a world. */
export async function createRivalCompanies(
  tx: Prisma.TransactionClient,
  worldId: string,
  worldSeed: string,
  week = 1,
  count = RIVAL_SPECS.length,
): Promise<string[]> {
  const createdIds: string[] = [];

  for (const [index, spec] of RIVAL_SPECS.slice(0, Math.max(0, count)).entries()) {
    const company = await tx.company.create({
      data: {
        worldId,
        name: spec.name,
        emblem: spec.emblem,
        focus: spec.focus,
        genre: spec.genre,
        archetype: spec.archetype,
        difficulty: spec.difficulty,
        cash: spec.cash,
        reputation: spec.reputation,
        week,
        isAI: true,
        aiPersona: spec.persona,
      },
    });
    createdIds.push(company.id);

    const rng = createRng(`${worldSeed}:rival:${index}:${spec.name}`);
    const candidates = generateCandidatePool({
      seed: `${worldSeed}:${spec.name}`,
      focus: spec.focus,
      genre: spec.genre,
      difficulty: 'NORMAL',
      week,
      count: 4,
    });

    const memberIds: string[] = [];
    for (const candidate of candidates) {
      const member = await tx.member.create({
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
          lastTrainedWeek: 0,
          talentKey: `rival:${candidate.id}`,
        },
      });
      memberIds.push(member.id);
    }

    const memberStats = candidates.map((candidate) => candidate.stats);
    const chemistry = buildGroupChemistry(
      candidates.map((candidate) => ({ stats: candidate.stats, traits: candidate.traits })),
      spec.archetype,
    );
    const group = await tx.group.create({
      data: {
        companyId: company.id,
        name: spec.name,
        chemistry,
        hype: BALANCE.group.hypeStart,
        fandom: BALANCE.group.fandomStart,
        image: groupImage(memberStats),
        subUnits: '[]',
      },
    });
    await tx.member.updateMany({
      where: { id: { in: memberIds } },
      data: { groupId: group.id },
    });

    const quality = rollReleaseQuality(
      {
        type: 'SINGLE',
        budget: BALANCE.production.types.SINGLE.defaultBudget,
        producerLevel: 3,
        groupStats: averageStats(memberStats),
        chemistry,
        genre: spec.genre,
        focus: spec.focus,
        concept: CONCEPTS[index % CONCEPTS.length]!,
      },
      rng,
    );
    const outcome = resolveReleaseOutcome(
      { release: { type: 'SINGLE', quality: quality.quality }, group: { fandom: 3, hype: 8 } },
      rng,
    );
    await tx.release.create({
      data: {
        companyId: company.id,
        groupId: group.id,
        title: SINGLE_TITLES[index % SINGLE_TITLES.length]!,
        type: 'SINGLE',
        genre: spec.genre,
        concept: CONCEPTS[index % CONCEPTS.length]!,
        quality: quality.quality,
        budget: BALANCE.production.types.SINGLE.defaultBudget,
        releaseWeek: week,
        streams: outcome.streams,
        revenue: outcome.revenue,
        status: 'RELEASED',
      },
    });
    await tx.group.update({
      where: { id: group.id },
      data: {
        fandom: 3 + outcome.fandomGain,
        hype: Math.min(100, 8 + outcome.hypeGain),
      },
    });
    await tx.company.update({
      where: { id: company.id },
      data: {
        cash: spec.cash + outcome.revenue,
        reputation: Math.round((spec.reputation + outcome.reputationGain) * 100) / 100,
      },
    });
    await tx.eventLog.create({
      data: {
        worldId,
        companyId: company.id,
        week,
        kind: 'rival',
        message: `${spec.name} launched “${SINGLE_TITLES[index % SINGLE_TITLES.length]}” with ${spec.name}.`,
        isPublic: true,
      },
    });
  }

  return createdIds;
}

export function generateInviteCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}
