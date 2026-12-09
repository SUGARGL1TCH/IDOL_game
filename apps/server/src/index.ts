import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { Server as SocketServer } from 'socket.io';
import { Prisma } from '@prisma/client';
import { ZodError, z } from 'zod';
import {
  ARCHETYPES,
  CONCEPTS,
  DIFFICULTIES,
  FOCUSES,
  GENRES,
  OUTFIT_IDS,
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
import {
  createSession,
  deleteSession,
  getSession,
} from './session';
import { recordAnalytics } from './analytics';
import { setRealtimeServer } from './realtime';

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

const styleInput = z.object({
  memberId: z.string().min(1),
  outfitId: z.enum(OUTFIT_IDS),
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

const worldCreateInput = z.object({
  name: z.string().min(3).max(40),
  isPublic: z.boolean(),
  maxCompanies: z.number().int().min(2).max(8),
  fogOfWar: z.boolean(),
});

const worldJoinInput = z
  .object({
    inviteCode: z.string().min(4).max(12).optional(),
    worldId: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.inviteCode || value.worldId), {
    message: 'An invite code or world id is required.',
  });

const worldSettingsInput = z.object({
  fogOfWar: z.boolean(),
});

export async function buildServer() {
  const app = Fastify({ logger: true, trustProxy: true });

  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (_request, body, done) => {
      const text = typeof body === 'string' ? body : body.toString('utf8');
      if (!text || text.length === 0) {
        done(null, {});
        return;
      }
      try {
        done(null, JSON.parse(text));
      } catch (error) {
        done(error as Error, undefined);
      }
    },
  );

  await app.register(cors, {
    origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: '1 minute',
  });

  await app.register(jwt, {
    secret: config.jwtSecret,
    sign: { expiresIn: config.jwtExpiresIn },
  });

  const allowedOrigins = config.corsOrigin.split(',').map((origin) => origin.trim());
  const io = new SocketServer(app.server, {
    path: config.wsPath,
    cors: { origin: allowedOrigins, credentials: true },
    serveClient: false,
  });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token ?? socket.handshake.query?.token;
      if (typeof token !== 'string') throw new Error('Missing token');
      const payload = app.jwt.verify<{ sub: string; guest: boolean; jti: string }>(token);
      const sessionUser = await getSession(payload.jti);
      if (!sessionUser || sessionUser !== payload.sub) throw new Error('Expired session');
      const membership = await prisma.worldMembership.findFirst({ where: { userId: payload.sub } });
      if (!membership) throw new Error('Join a world first');
      socket.data.worldId = membership.worldId;
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`world:${socket.data.worldId as string}`);
    socket.emit('world:connected', { worldId: socket.data.worldId });
  });
  setRealtimeServer(io);
  app.addHook('onClose', async () => {
    await io.close();
  });

  const issueToken = async (user: { id: string; isGuest: boolean }): Promise<string> => {
    const jti = randomUUID();
    await createSession(user.id, jti);
    return app.jwt.sign({ sub: user.id, guest: user.isGuest, jti });
  };

  app.get('/api/health', async () => ({
    ok: true,
    version: SERVER_VERSION,
    storage: 'sqlite',
  }));

  app.post('/api/auth/register', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request, reply) => {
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
    const token = await issueToken(user);
    return { token, user: toAuthUser(user) };
  });

  app.post('/api/auth/login', {
    config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
  }, async (request) => {
    const input = loginInput.parse(request.body);
    const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
    if (!user || !user.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) {
      throw new GameError('INVALID_CREDENTIALS', 'Email or password is incorrect.', 401);
    }
    const token = await issueToken(user);
    return { token, user: toAuthUser(user) };
  });

  app.post('/api/auth/guest', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
  }, async (request) => {
    const input = guestInput.parse(request.body ?? {});
    const user = await prisma.user.create({
      data: {
        displayName: input.displayName?.trim() || generateGuestName(),
        isGuest: true,
      },
    });
    const token = await issueToken(user);
    return { token, user: toAuthUser(user) };
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request) => {
    const user = await prisma.user.findUnique({ where: { id: currentUserId(request) } });
    if (!user) throw new GameError('USER_NOT_FOUND', 'User not found.', 404);
    return { user: toAuthUser(user) };
  });

  app.post('/api/auth/logout', { preHandler: requireAuth }, async (request) => {
    await deleteSession(request.user.jti);
    return { ok: true };
  });

  app.post(
    '/api/analytics/event',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const input = z.object({
        event: z.enum(['app_open', 'company_created', 'week_advanced', 'award_viewed']),
      }).parse(request.body);
      await recordAnalytics(input.event);
      return reply.code(204).send();
    },
  );

  app.get('/api/state', { preHandler: requireAuth }, async (request) =>
    gameService.getState(currentUserId(request)),
  );

  app.get('/api/worlds/public', { preHandler: requireAuth }, async () => ({
    worlds: await gameService.publicWorlds(),
  }));

  app.post('/api/worlds/create', { preHandler: requireAuth }, async (request) => {
    const input = worldCreateInput.parse(request.body);
    return gameService.createWorld(currentUserId(request), input);
  });

  app.post('/api/worlds/join', { preHandler: requireAuth }, async (request) => {
    const input = worldJoinInput.parse(request.body);
    return gameService.joinWorld(currentUserId(request), input.worldId ?? input.inviteCode!);
  });

  app.patch('/api/worlds/settings', { preHandler: requireAuth }, async (request) => {
    const input = worldSettingsInput.parse(request.body);
    return gameService.updateWorldSettings(currentUserId(request), input);
  });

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

  app.post('/api/style', { preHandler: requireAuth }, async (request) => {
    const input = styleInput.parse(request.body);
    return gameService.styleMember(currentUserId(request), input.memberId, input.outfitId);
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

  const webDist = path.resolve(__dirname, '../../web/dist');
  if (fs.existsSync(path.join(webDist, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: webDist,
      prefix: '/',
      wildcard: false,
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api') || request.url.startsWith('/socket.io')) {
        return reply.code(404).send({
          error: { code: 'NOT_FOUND', message: 'Route not found.' },
        });
      }
      return reply.sendFile('index.html');
    });
  }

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
  const app = await buildServer();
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
