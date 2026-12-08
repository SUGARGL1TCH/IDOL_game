import '@fastify/jwt';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { sub: string; guest: boolean };
    user: { sub: string; guest: boolean };
  }
}
