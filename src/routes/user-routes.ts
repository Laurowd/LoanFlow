import type { FastifyInstance } from 'fastify';
import { UserController } from '../controllers/user-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
  cpf: string;
  monthlyIncome: number;
  creditScore: number;
  role?: 'user' | 'admin';
}

export async function userRoutes(app: FastifyInstance) {
  const userController = new UserController();

  app.post<{ Body: CreateUserBody }>('/users', async (request, reply) => {
    return await userController.create(request, reply);
  });

  app.get('/me', { preHandler: authMiddleware }, async (request, reply) => {
    return await userController.me(request, reply);
  });
}
