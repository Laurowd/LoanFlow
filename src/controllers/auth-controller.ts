import type { FastifyRequest, FastifyReply } from 'fastify';
import { AuthService } from '../services/auth-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';

interface LoginBody {
  email: string;
  password: string;
}

export class AuthController {
  private readonly authService = new AuthService();

  async login(request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) {
    const { email, password } = request.body;

    try {
      const result = await this.authService.login({ email, password });
      return reply.status(200).send(result);
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}
