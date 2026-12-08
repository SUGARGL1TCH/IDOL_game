import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { Prisma } from '@prisma/client';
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
import { prisma } from './db';
import {
  currentUserId,
  generateGuestName,
  hashPassword,
  requireAuth,
  toAuthUser,
  verifyPassword,
} from './auth';
import { GameError } from './errors';
import { gameService } from './services/game-service';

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

const registerInput = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
  displayName: z.string().min(2).max(32),
});

const loginInput = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const guestInput = z.object({
  displayName: z.string().min(2).max(32).optional(),
});

export function buildServer() {
  const app = Fastify({ logger: true });

  app.register(cors, {
    origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: config.jwtExpiresIn },
  });

  app.get('/api/health', async () => ({
    ok: true,
    version: SERVER_VERSION,
    storage: 'postgres',
  }));

  app.post('/api/auth/register', async (request, reply) => {
    const input = registerInput.parse(request.body);
    const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (existing) {
      throw new GameError('EMAIL_TAKEN', 'An account with that email already exists.', 409);
    }
    const user = await prisma.user.create({
      data: {
        email: input.email.toLowerCase(),
        passwordHash: await hashPassword(input.password),
        displayName: input.displayName.trim(),
        isGuest: false,
      },
    });
    const token = app.jwt.sign({ sub: user.id, guest: false });
    return { token, user: toAuthUser(user) };
  });

  app.post('/api/auth/login', async (request) => {
    const input = loginInput.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !user.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new GameError('INVALID_CREDENTIALS', 'Email or password is incorrect.', 401);
    }
    const token = app.jwt.sign({ sub: user.id, guest: user.isGuest });
    return { token, user: toAuthUser(user) };
  });

  app.post('/api/auth/guest', async (request) => {
    const input = guestInput.parse(request.body ?? {});
    const user = await prisma.user.create({
      data: {
        displayName: input.displayName?.trim() || generateGuestName(),
        isGuest: true,
      },
    });
    const token = app.jwt.sign({ sub: user.id, guest: true });
    return { token, user: toAuthUser(user) };
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request) => {
    const user = await prisma.user.findUnique({ where: { id: currentUserId(request) } });
    if (!user) throw new GameError('USER_NOT_FOUND', 'User not found.', 404);
    return { user: toAuthUser(user) };
  });

  app.post('/api/auth/logout', async () => ({ ok: true }));

  app.get('/api/state', { preHandler: requireAuth }, async (request) =>
    gameService.getState(currentUserId(request)),
  );

  app.post('/api/company', { preHandler: requireAuth }, async (request) => {
    const input = companyInput.parse(request.body);
    return gameService.createCompany(currentUserId(request), input);
  });

  app.post('/api/hire', { preHandler: requireAuth }, async (request) =>
    gameService.hire(currentUserId(request)),
  );

  app.post('/api/train', { preHandler: requireAuth }, async (request) => {
    const input = trainInput.parse(request.body);
    return gameService.train(currentUserId(request), input.memberId, input.program);
  });

  app.post('/api/groups', { preHandler: requireAuth }, async (request) => {
    const input = groupInput.parse(request.body);
    return gameService.createGroup(currentUserId(request), input);
  });

  app.post('/api/releases', { preHandler: requireAuth }, async (request) => {
    const input = releaseInput.parse(request.body);
    return gameService.produceRelease(currentUserId(request), input);
  });

  app.post('/api/promote', { preHandler: requireAuth }, async (request) => {
    const input = promoteInput.parse(request.body);
    return gameService.socialPromote(currentUserId(request), input.groupId, input.spend);
  });

  app.get('/api/brand-offers', { preHandler: requireAuth }, async (request) => {
    const query = z.object({ groupId: z.string().min(1) }).parse(request.query);
    return { offers: await gameService.getBrandOffers(currentUserId(request), query.groupId) };
  });

  app.post('/api/brand-deals', { preHandler: requireAuth }, async (request) => {
    const input = brandDealInput.parse(request.body);
    return gameService.acceptBrandDeal(currentUserId(request), input.groupId, input.offerId);
  });

  app.post('/api/performances', { preHandler: requireAuth }, async (request) => {
    const input = performanceInput.parse(request.body);
    return gameService.bookPerformance(currentUserId(request), input.groupId, input.venue);
  });

  app.post('/api/schedule', { preHandler: requireAuth }, async (request) => {
    const input = scheduleInput.parse(request.body);
    return gameService.bookScheduleEvent(currentUserId(request), input);
  });

  app.delete('/api/schedule/:id', { preHandler: requireAuth }, async (request) => {
    const params = z.object({ id: z.string().min(1) }).parse(request.params);
    return gameService.cancelScheduleEvent(currentUserId(request), params.id);
  });

  app.post('/api/schedule/auto', { preHandler: requireAuth }, async (request) => {
    const input = autoScheduleInput.parse(request.body);
    return gameService.autoSchedule(currentUserId(request), input.groupId, input.weeks);
  });

  app.post('/api/advance', { preHandler: requireAuth }, async (request) =>
    gameService.advance(currentUserId(request)),
  );

  app.post('/api/reset', { preHandler: requireAuth }, async (request) =>
    gameService.restartCompany(currentUserId(request)),
  );

  app.post('/api/game/restart', { preHandler: requireAuth }, async (request) =>
    gameService.restartCompany(currentUserId(request)),
  );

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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return reply.status(409).send({
        error: {
          code: 'CONFLICT',
          message: 'That name or identifier is already in use.',
          details: error.meta,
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
