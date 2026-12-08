import { config } from './config';
import { prisma } from './db';

export async function createSession(userId: string, jti: string): Promise<void> {
  const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);
  await prisma.session.create({ data: { id: jti, userId, expiresAt } });
}

export async function getSession(jti: string): Promise<string | null> {
  const session = await prisma.session.findUnique({ where: { id: jti } });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.deleteMany({ where: { id: jti } });
    return null;
  }
  return session.userId;
}

export async function deleteSession(jti: string): Promise<void> {
  await prisma.session.deleteMany({ where: { id: jti } });
}

export async function pruneSessions(): Promise<void> {
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
}
