import type { FastifyInstance } from 'fastify';
import { AuthController } from '../controllers/auth-controller.js';
import { createSchemaErrorFormatter, loginBodySchema } from '../shared/validation.js';
import { openApiRefs } from '../shared/openapi.js';

interface LoginBody {
  email: string;
  password: string;
}

export async function authRoutes(app: FastifyInstance) {
  const authController = new AuthController();

  app.post<{ Body: LoginBody }>(
    '/auth/login',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute',
        },
      },
      schema: {
        tags: ['Autenticação'],
        summary: 'Autenticar usuário',
        description: 'Valida e-mail e senha e retorna um JWT com validade de uma hora.',
        operationId: 'login',
        body: loginBodySchema,
        response: {
          200: openApiRefs.loginResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          429: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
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
