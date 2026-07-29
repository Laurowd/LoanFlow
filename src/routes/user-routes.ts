import type { FastifyInstance } from 'fastify';
import { UserController } from '../controllers/user-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import {
  createSchemaErrorFormatter,
  createUserBodySchema,
} from '../shared/validation.js';

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
}

export async function userRoutes(app: FastifyInstance) {
  const userController = new UserController();

  app.post<{ Body: CreateUserBody }>(
    '/users',
    {
      schema: {
        body: createUserBodySchema,
      },
      schemaErrorFormatter: createSchemaErrorFormatter({
        message: 'Invalid user payload',
        code: 'INVALID_USER_PAYLOAD',
      }),
    },
    async (request, reply) => {
      return await userController.create(request, reply);
    },
  );

  app.get('/me', { preHandler: authMiddleware }, async (request, reply) => {
    return await userController.me(request, reply);
  });
}
