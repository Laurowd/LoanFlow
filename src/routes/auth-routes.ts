import type { FastifyInstance } from 'fastify';
import { AuthController } from '../controllers/auth-controller.js';

interface LoginBody {
  email: string;
  password: string;
}

export async function authRoutes(app: FastifyInstance) {
  const authController = new AuthController();

  app.post<{ Body: LoginBody }>('/auth/login', async (request, reply) => {
    return await authController.login(request, reply);
  });
}
