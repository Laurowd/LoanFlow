import type { FastifyReply, FastifyRequest } from 'fastify';
import { UserService } from '../services/user-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
}

export class UserController {
  private readonly userService = new UserService();

  async create(request: FastifyRequest<{ Body: CreateUserBody }>, reply: FastifyReply) {
    const { name, email, password, cpf, monthlyIncome, creditScore } = request.body;

    try {
      const payload = {
        name,
        email,
        password,
        cpf,
        monthlyIncome,
        creditScore,
      };

      const user = await this.userService.createUser(payload);

      return reply.status(201).send({ user });
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;

      if (statusCode === 500) {
        request.log.error({ err: error }, 'Failed to create user');
      }

      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }

  async me(request: FastifyRequest, reply: FastifyReply) {
    try {
      const user = await this.userService.getProfile(request.user.userId);
      return reply.status(200).send({ user });
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
      return reply.status(statusCode).send(toErrorPayload(error));
    }
  }
}
