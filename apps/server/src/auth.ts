import type { FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import type { AuthUser } from '@label/shared-types';
import { config } from './config';
import { getSession } from './session';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, config.bcryptRounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
    const sessionUser = await getSession(request.user.jti);
    if (!sessionUser || sessionUser !== request.user.sub) {
      throw new Error('Session expired');
    }
  } catch {
    await reply.code(401).send({
      error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' },
    });
  }
}

export function currentUserId(request: FastifyRequest): string {
  return request.user.sub;
}

const GUEST_FIRST = ['Neon', 'Velvet', 'Midnight', 'Golden', 'Silver', 'Electric', 'Paper', 'Lunar'];
const GUEST_LAST = ['Producer', 'Manager', 'Scout', 'Exec', 'A&R', 'Founder'];

export function generateGuestName(): string {
  const first = GUEST_FIRST[Math.floor(Math.random() * GUEST_FIRST.length)];
  const last = GUEST_LAST[Math.floor(Math.random() * GUEST_LAST.length)];
  return `${first} ${last}`;
}

export function toAuthUser(user: {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isGuest: user.isGuest,
  };
}
