import type { FastifyReply, FastifyRequest } from 'fastify';

export async function clientMiddleware(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.role !== 'user') {
    return reply.status(403).send({ message: 'Client access required', code: 'FORBIDDEN' });
  }
}
