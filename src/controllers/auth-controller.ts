import type { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from '../services/auth-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';
import { requiredString } from '../shared/validation.js';

interface LoginBody {
  email: string;
  password: string;
}

export class AuthController {
  private readonly authService = new AuthService();

  async login(request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) {
    const { email, password } = request.body;

    if (!requiredString(email) || !requiredString(password)) {
      return reply.status(400).send({ message: 'Required fields: email, password', code: 'INVALID_LOGIN_PAYLOAD' });
    }

    try {
      const result = await this.authService.login({ email, password });
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}
