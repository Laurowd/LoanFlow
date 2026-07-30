import type { FastifyRequest, FastifyReply } from 'fastify';
import { SecurityConfigurationError, validateJwtSecret } from '../config/security-config.js';
import { UserRepository, type UserRole } from '../repositories/user-repository.js';
import { verifyAccessToken } from '../shared/access-token.js';

interface CurrentUser {
  id: string;
  role: UserRole;
}

export interface CurrentUserRepository {
  findById(id: string): Promise<CurrentUser | undefined>;
}

interface AuthMiddlewareDependencies {
  userRepository?: CurrentUserRepository;
  getJwtSecret?: () => string | undefined;
}

function bearerToken(authorization: string | undefined) {
  return authorization?.match(/^Bearer ([^\s]+)$/)?.[1] ?? null;
}

function isCurrentUser(user: CurrentUser | undefined, subject: string): user is CurrentUser {
  return user?.id === subject && (user.role === 'user' || user.role === 'admin');
}

export function createAuthMiddleware({
  userRepository = new UserRepository(),
  getJwtSecret = () => process.env.JWT_SECRET,
}: AuthMiddlewareDependencies = {}) {
  return async function authenticate(request: FastifyRequest, reply: FastifyReply) {
    const token = bearerToken(request.headers.authorization);

    if (!token) {
      return reply.status(401).send({ message: 'Token not provided', code: 'TOKEN_NOT_PROVIDED' });
    }

    let secret: string;

    try {
      secret = validateJwtSecret(getJwtSecret());
    } catch (error) {
      if (error instanceof SecurityConfigurationError) {
        return reply.status(500).send({ message: error.message, code: error.code });
      }

      throw error;
    }

    let subject: string;

    try {
      subject = verifyAccessToken(token, secret).subject;
    } catch {
      return reply.status(401).send({ message: 'Invalid or expired token', code: 'TOKEN_INVALID' });
    }

    const currentUser = await userRepository.findById(subject);

    if (!isCurrentUser(currentUser, subject)) {
      return reply.status(401).send({ message: 'Invalid or expired token', code: 'TOKEN_INVALID' });
    }

    request.user = {
      userId: currentUser.id,
      role: currentUser.role,
    };
  };
}

export const authMiddleware = createAuthMiddleware();
