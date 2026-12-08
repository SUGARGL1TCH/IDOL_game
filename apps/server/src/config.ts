import './env';

export const SERVER_VERSION = '0.8.0';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '0.0.0.0',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:8080',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  jwtSecret: process.env.JWT_SECRET ?? 'label-tycoon-local-development-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  bcryptRounds: 10,
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  sessionTtlSeconds: 7 * 24 * 60 * 60,
  tickCooldownMs: Number(process.env.TICK_COOLDOWN_MS ?? 60 * 60 * 1000),
  wsPath: process.env.WS_PATH ?? '/socket.io',
};
