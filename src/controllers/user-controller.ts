import type { FastifyReply, FastifyRequest } from 'fastify';
import { UserService } from '../services/user-service.js';
import { AppError, toErrorPayload } from '../shared/errors.js';
import { positiveNumber, requiredString } from '../shared/validation.js';

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role?: 'user' | 'admin';
}

export class UserController {
  private readonly userService = new UserService();

  async create(request: FastifyRequest<{ Body: CreateUserBody }>, reply: FastifyReply) {
    const { name, email, password, cpf, monthlyIncome, creditScore, role } = request.body;

    if (
      !requiredString(name) ||
      !requiredString(email) ||
      !requiredString(password) ||
      !requiredString(cpf) ||
      !positiveNumber(monthlyIncome) ||
      !positiveNumber(creditScore)
    ) {
      return reply.status(400).send({ message: 'Invalid user payload', code: 'INVALID_USER_PAYLOAD' });
    }

    try {
      const payload = {
        name,
        email,
        password,
        cpf,
        monthlyIncome,
        creditScore,
        ...(role ? { role } : {}),
      };

      const user = await this.userService.createUser(payload);

      return reply.status(201).send({ user });
    } catch (error) {
      const statusCode = error instanceof AppError ? error.statusCode : 500;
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

