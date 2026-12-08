import Fastify from 'fastify';
import cors from '@fastify/cors';
import { ZodError, z } from 'zod';
import {
  ARCHETYPES,
  DIFFICULTIES,
  FOCUSES,
  GENRES,
  PROGRAMS,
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
    const statusCode = 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (statusCode < 500) {
      return reply.status(statusCode).send({
        error: {
          code: 'code' in error && typeof error.code === 'string' ? error.code : 'BAD_REQUEST',
          message: error.message,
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
