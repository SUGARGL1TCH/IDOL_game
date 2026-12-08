import '../src/env';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { Stats } from '@label/shared-types';
import {
  BALANCE,
  buildGroupChemistry,
  createRng,
  generateCandidatePool,
  generateMarketTrend,
  groupImage,
  quoteScheduleEvent,
  resolveReleaseOutcome,
  rollReleaseQuality,
} from '@label/game-core';
import { createRivalCompanies } from '../src/services/ai-setup';

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@labeltycoon.dev';
const DEMO_PASSWORD = 'demo1234';
const DEMO_INVITE = 'DEMO24';
const DEMO_WEEK = 3;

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
    vocal: Math.round(total.vocal / stats.length),
    dance: Math.round(total.dance / stats.length),
    rap: Math.round(total.rap / stats.length),
    visual: Math.round(total.visual / stats.length),
    charisma: Math.round(total.charisma / stats.length),
  };
}

async function main() {
  const existingWorld = await prisma.world.findUnique({ where: { inviteCode: DEMO_INVITE } });
  if (existingWorld) {
    console.log(`Seed already present: world ${existingWorld.name} (${DEMO_INVITE}).`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      passwordHash,
      displayName: 'Demo Producer',
      isGuest: false,
    },
  });

  await prisma.$transaction(
    async (tx) => {
      const world = await tx.world.create({
        data: {
          name: 'Starlight Circuit',
          inviteCode: DEMO_INVITE,
          isPublic: true,
          maxCompanies: 8,
          fogOfWar: false,
          currentWeek: DEMO_WEEK,
          season: 1,
          createdById: user.id,
        },
      });
      await tx.worldMembership.create({
        data: { worldId: world.id, userId: user.id, role: 'owner' },
      });

      for (let week = 1; week <= DEMO_WEEK; week += 1) {
        const trend = generateMarketTrend(world.id, week);
        await tx.marketTrend.create({
          data: {
            worldId: world.id,
            week,
            dominantGenre: trend.dominantGenre,
            dominantConcept: trend.dominantConcept,
            modifier: trend.modifier,
          },
        });
      }

      const company = await tx.company.create({
        data: {
          worldId: world.id,
          ownerId: user.id,
          name: 'Aurora Sound',
          emblem: '✦',
          focus: 'VOCAL',
          genre: 'POP',
          archetype: 'COED',
          difficulty: 'NORMAL',
          cash: 100_000,
          reputation: 18,
          week: DEMO_WEEK,
        },
      });

      const candidates = generateCandidatePool({
        seed: 'demo-aurora',
        focus: 'VOCAL',
        genre: 'POP',
        difficulty: 'NORMAL',
        week: DEMO_WEEK,
        count: 5,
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
            lastTrainedWeek: DEMO_WEEK - 1,
            talentKey: `demo:${candidate.id}`,
          },
        });
        memberIds.push(member.id);
      }
      const stats = candidates.map((candidate) => candidate.stats);
      const chemistry = buildGroupChemistry(
        candidates.map((candidate) => ({ stats: candidate.stats, traits: candidate.traits })),
        'COED',
      );
      const group = await tx.group.create({
        data: {
          companyId: company.id,
          name: 'Neon Halo',
          chemistry,
          hype: 24,
          fandom: 18,
          image: groupImage(stats),
          subUnits: '[]',
        },
      });
      await tx.member.updateMany({
        where: { id: { in: memberIds } },
        data: { groupId: group.id },
      });

      const rng = createRng('demo-release');
      const quality = rollReleaseQuality(
        {
          type: 'SINGLE',
          budget: 12_000,
          producerLevel: 3,
          groupStats: averageStats(stats),
          chemistry,
          genre: 'POP',
          focus: 'VOCAL',
          concept: 'BRIGHT',
        },
        rng,
      );
      const outcome = resolveReleaseOutcome(
        { release: { type: 'SINGLE', quality: quality.quality }, group: { fandom: 18, hype: 24 } },
        rng,
      );
      await tx.release.create({
        data: {
          companyId: company.id,
          groupId: group.id,
          title: 'Afterglow',
          type: 'SINGLE',
          genre: 'POP',
          concept: 'BRIGHT',
          quality: quality.quality,
          budget: 12_000,
          releaseWeek: 2,
          streams: outcome.streams,
          revenue: outcome.revenue,
          status: 'RELEASED',
        },
      });
      await tx.group.update({
        where: { id: group.id },
        data: {
          hype: Math.min(100, 24 + outcome.hypeGain),
          fandom: 18 + outcome.fandomGain,
        },
      });

      const festival = quoteScheduleEvent('FESTIVAL', {
        chemistry: group.chemistry,
        fandom: group.fandom,
        hype: group.hype,
      });
      const rehearsal = quoteScheduleEvent('REHEARSAL', {
        chemistry: group.chemistry,
        fandom: group.fandom,
        hype: group.hype,
      });
      await tx.scheduleEvent.createMany({
        data: [
          {
            companyId: company.id,
            groupId: group.id,
            type: 'FESTIVAL',
            title: `Festival — ${group.name}`,
            startWeek: DEMO_WEEK + 1,
            durationWeeks: 1,
            cost: festival.cost,
            expectedReward: festival.expectedReward,
            staminaCost: festival.staminaCost,
            status: 'BOOKED',
          },
          {
            companyId: company.id,
            groupId: group.id,
            type: 'REHEARSAL',
            title: `Rehearsal — ${group.name}`,
            startWeek: DEMO_WEEK + 1,
            durationWeeks: 1,
            cost: rehearsal.cost,
            expectedReward: 0,
            staminaCost: rehearsal.staminaCost,
            status: 'BOOKED',
          },
        ],
      });

      await createRivalCompanies(tx, world.id, world.id, DEMO_WEEK, 3);

      await tx.eventLog.createMany({
        data: [
          {
            worldId: world.id,
            companyId: company.id,
            week: DEMO_WEEK,
            kind: 'company',
            message: 'Aurora Sound enters the Starlight Circuit with a promising co-ed group.',
            isPublic: true,
          },
          {
            worldId: world.id,
            companyId: company.id,
            week: DEMO_WEEK,
            kind: 'release',
            message: `“Afterglow” by Neon Halo has ${outcome.streams.toLocaleString()} streams and ${outcome.revenue.toLocaleString()} Cr revenue.`,
            isPublic: true,
          },
          {
            worldId: world.id,
            companyId: company.id,
            week: DEMO_WEEK,
            kind: 'booking',
            message: 'Neon Halo is booked for a festival and rehearsal in week 4.',
            isPublic: true,
          },
        ],
      });
    },
    { timeout: 30_000 },
  );

  console.log('Seed complete.');
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`Demo world invite code: ${DEMO_INVITE}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
