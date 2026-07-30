import type { FastifyInstance } from 'fastify';
import { UserController } from '../controllers/user-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import { createSchemaErrorFormatter, createUserBodySchema } from '../shared/validation.js';
import { bearerSecurity, openApiRefs } from '../shared/openapi.js';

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
      config: {
        rateLimit: {
          max: 5,
          timeWindow: '1 hour',
        },
      },
      schema: {
        tags: ['Usuários'],
        summary: 'Cadastrar cliente',
        description:
          'Cria uma conta com papel de cliente. O cadastro público nunca concede acesso administrativo.',
        operationId: 'createUser',
        body: createUserBodySchema,
        response: {
          201: openApiRefs.userResponse,
          400: openApiRefs.apiError,
          409: openApiRefs.apiError,
          429: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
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

  app.get(
    '/me',
    {
      preHandler: authMiddleware,
      schema: {
        tags: ['Usuários'],
        summary: 'Consultar perfil autenticado',
        description: 'Retorna os dados públicos da conta representada pelo JWT.',
        operationId: 'getCurrentUser',
        security: bearerSecurity,
        response: {
          200: openApiRefs.userResponse,
          401: openApiRefs.apiError,
          404: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
    },
    async (request, reply) => {
      return await userController.me(request, reply);
    },
  );
}
