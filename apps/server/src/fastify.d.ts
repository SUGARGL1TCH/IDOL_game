import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; guest: boolean; jti: string };
    user: { sub: string; guest: boolean; jti: string };
  }
}
