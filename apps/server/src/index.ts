import Fastify from 'fastify';
import cors from '@fastify/cors';
import { ZodError, z } from 'zod';
import {
  ARCHETYPES,
  CONCEPTS,
  DIFFICULTIES,
  FOCUSES,
  GENRES,
  PERFORMANCE_VENUES,
  PROGRAMS,
  RELEASE_TYPES,
  SCHEDULE_EVENT_TYPES,
} from '@label/shared-types';
import { config, SERVER_VERSION } from './config';
import { GameError } from './errors';
import { gameStore } from './store';

const companyInput = z.object({
  name: z.string(),
  emblem: z.string().min(1).max(40),
  focus: z.enum(FOCUSES),
  genre: z.enum(GENRES),
  archetype: z.enum(ARCHETYPES),
  difficulty: z.enum(DIFFICULTIES),
});

const trainInput = z.object({
  memberId: z.string().min(1),
  program: z.enum(PROGRAMS),
});

const groupInput = z.object({
  name: z.string().min(2).max(30),
  memberIds: z.array(z.string().min(1)).min(2).max(24),
});

const releaseInput = z.object({
  groupId: z.string().min(1),
  title: z.string().min(2),
  type: z.enum(RELEASE_TYPES),
  genre: z.enum(GENRES),
  concept: z.enum(CONCEPTS),
  budget: z.number().int().positive(),
  producerLevel: z.number().int().min(1).max(5),
});

const promoteInput = z.object({
  groupId: z.string().min(1),
  spend: z.number().int().positive(),
});

const brandDealInput = z.object({
  groupId: z.string().min(1),
  offerId: z.string().min(1),
});

const performanceInput = z.object({
  groupId: z.string().min(1),
  venue: z.enum(PERFORMANCE_VENUES),
});

const scheduleInput = z.object({
  groupId: z.string().min(1),
  type: z.enum(SCHEDULE_EVENT_TYPES),
  startWeek: z.number().int().positive(),
});

const autoScheduleInput = z.object({
  groupId: z.string().min(1),
  weeks: z.number().int().min(1).max(8),
});

export function buildServer() {
  const app = Fastify({ logger: true });

  app.register(cors, {
    origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  app.get('/api/health', async () => ({
    ok: true,
    version: SERVER_VERSION,
    storage: 'memory',
  }));

  app.get('/api/state', async () => gameStore.getState());

  app.post('/api/company', async (request) => {
    const input = companyInput.parse(request.body);
    gameStore.createCompany(input);
    return gameStore.getState();
  });

  app.post('/api/hire', async () => {
    gameStore.hireRandomMember();
    return gameStore.getState();
  });

  app.post('/api/train', async (request) => {
    const input = trainInput.parse(request.body);
    gameStore.trainMember(input.memberId, input.program);
    return gameStore.getState();
  });

  app.post('/api/groups', async (request) => {
    const input = groupInput.parse(request.body);
    gameStore.createGroup(input.name, input.memberIds);
    return gameStore.getState();
  });

  app.post('/api/releases', async (request) => {
    const input = releaseInput.parse(request.body);
    gameStore.produceRelease(input);
    return gameStore.getState();
  });

  app.post('/api/promote', async (request) => {
    const input = promoteInput.parse(request.body);
    gameStore.socialPromote(input.groupId, input.spend);
    return gameStore.getState();
  });

  app.get('/api/brand-offers', async (request) => {
    const query = z.object({ groupId: z.string().min(1) }).parse(request.query);
    return { offers: gameStore.getBrandOffers(query.groupId) };
  });

  app.post('/api/brand-deals', async (request) => {
    const input = brandDealInput.parse(request.body);
    gameStore.acceptBrandDeal(input.groupId, input.offerId);
    return gameStore.getState();
  });

  app.post('/api/performances', async (request) => {
    const input = performanceInput.parse(request.body);
    gameStore.bookPerformance(input.groupId, input.venue);
    return gameStore.getState();
  });

  app.post('/api/schedule', async (request) => {
    const input = scheduleInput.parse(request.body);
    gameStore.bookScheduleEvent(input);
    return gameStore.getState();
  });

  app.delete('/api/schedule/:id', async (request) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    gameStore.cancelScheduleEvent(params.id);
    return gameStore.getState();
  });

  app.post('/api/schedule/auto', async (request) => {
    const input = autoScheduleInput.parse(request.body);
    gameStore.autoSchedule(input.groupId, input.weeks);
    return gameStore.getState();
  });

  app.post('/api/advance', async () => {
    gameStore.advanceWeek();
    return gameStore.getState();
  });

  app.post('/api/reset', async () => {
    gameStore.reset();
    return gameStore.getState();
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof GameError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: error.issues[0]?.message ?? 'Invalid request.',
          details: error.issues,
        },
      });
    }
    const candidate = error as { statusCode?: unknown; code?: unknown; message?: unknown };
    const statusCode = typeof candidate.statusCode === 'number' ? candidate.statusCode : 500;
    if (statusCode < 500) {
      return reply.status(statusCode).send({
        error: {
          code: typeof candidate.code === 'string' ? candidate.code : 'BAD_REQUEST',
          message: typeof candidate.message === 'string' ? candidate.message : 'Invalid request.',
        },
      });
    }
    app.log.error(error);
    return reply.status(500).send({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.' },
    });
  });

  return app;
}

async function main() {
  const app = buildServer();
  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(`Label Tycoon server ${SERVER_VERSION} ready`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

if (require.main === module) {
  void main();
}
