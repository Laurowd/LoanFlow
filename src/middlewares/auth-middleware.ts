import jwt from 'jsonwebtoken';
import type { FastifyRequest, FastifyReply } from 'fastify';

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ message: 'Token not provided', code: 'TOKEN_NOT_PROVIDED' });
  }

  const token = authHeader.split(' ')[1];
  const secret = process.env.JWT_SECRET;

  if (!token) {
    return reply.status(401).send({ message: 'Token not provided', code: 'TOKEN_NOT_PROVIDED' });
  }

  if (!secret) {
    return reply
      .status(500)
      .send({ message: 'JWT secret not configured', code: 'JWT_SECRET_MISSING' });
  }

  try {
    const decoded = jwt.verify(token, secret) as unknown as {
      userId: string;
      role: 'user' | 'admin';
    };

    request.user = {
      userId: decoded.userId,
      role: decoded.role,
    };
  } catch {
    return reply.status(401).send({ message: 'Invalid or expired token', code: 'TOKEN_INVALID' });
  }
}
