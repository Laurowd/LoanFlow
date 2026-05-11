import type { FastifyReply, FastifyRequest } from 'fastify';

export async function adminMiddleware(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.role !== 'admin') {
    return reply.status(403).send({ message: 'Admin access required', code: 'FORBIDDEN' });
  }
}
