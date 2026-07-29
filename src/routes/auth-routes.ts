import type { FastifyInstance } from 'fastify';
import { AuthController } from '../controllers/auth-controller.js';
import {
  createSchemaErrorFormatter,
  loginBodySchema,
} from '../shared/validation.js';

interface LoginBody {
  email: string;
  password: string;
}

export async function authRoutes(app: FastifyInstance) {
  const authController = new AuthController();

  app.post<{ Body: LoginBody }>(
    '/auth/login',
    {
      schema: {
        body: loginBodySchema,
      },
      schemaErrorFormatter: createSchemaErrorFormatter({
        message: 'Required fields: email, password',
        code: 'INVALID_LOGIN_PAYLOAD',
      }),
    },
    async (request, reply) => {
      return await authController.login(request, reply);
    },
  );
}
