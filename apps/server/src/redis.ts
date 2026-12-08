import Redis from 'ioredis';
import { config } from './config';

const options = {
  maxRetriesPerRequest: null as null,
  lazyConnect: true,
  enableOfflineQueue: true,
};

export const redis = new Redis(config.redisUrl, options);
export const redisPub = new Redis(config.redisUrl, options);
export const redisSub = new Redis(config.redisUrl, options);

async function ensureConnected(client: Redis): Promise<void> {
  if (client.status === 'wait') {
    await client.connect();
  }
}

export async function connectRedis(): Promise<void> {
  await Promise.all([ensureConnected(redis), ensureConnected(redisPub), ensureConnected(redisSub)]);
}

const sessionKey = (jti: string) => `session:${jti}`;

export async function createSession(userId: string, jti: string): Promise<void> {
  await redis.set(sessionKey(jti), userId, 'EX', config.sessionTtlSeconds);
}

export async function getSession(jti: string): Promise<string | null> {
  return redis.get(sessionKey(jti));
}

export async function deleteSession(jti: string): Promise<void> {
  await redis.del(sessionKey(jti));
}

export async function acquireWorldTickLock(worldId: string): Promise<boolean> {
  const result = await redis.set(`tick-lock:${worldId}`, '1', 'PX', 30_000, 'NX');
  return result === 'OK';
}

export async function releaseWorldTickLock(worldId: string): Promise<void> {
  await redis.del(`tick-lock:${worldId}`);
}

/**
 * Privacy-respecting analytics: daily aggregate counters only.
 * No user identifiers, cookies, IPs or payloads are stored.
 */
export async function recordAnalytics(event: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const key = `analytics:${day}`;
  await redis.hincrby(key, event, 1);
  await redis.expire(key, 90 * 24 * 60 * 60);
}
