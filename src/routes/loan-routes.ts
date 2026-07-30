import type { FastifyInstance } from 'fastify';
import { LoanController } from '../controllers/loan-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import {
  createSchemaErrorFormatter,
  loanBodySchema,
  uuidParamsSchema,
} from '../shared/validation.js';
import {
  bearerSecurity,
  openApiRefs,
} from '../shared/openapi.js';

interface LoanBody {
  amount: number;
  installments: number;
}

interface LoanParams {
  id: string;
}

export async function loanRoutes(app: FastifyInstance) {
  const loanController = new LoanController();
  const loanBodyErrorFormatter = createSchemaErrorFormatter({
    message: 'Invalid loan request payload',
    code: 'INVALID_LOAN_PAYLOAD',
  });

  app.post<{ Body: LoanBody }>(
    '/loans/simulate',
    {
      preHandler: authMiddleware,
      schema: {
        tags: ['Empréstimos'],
        summary: 'Simular empréstimo',
        description:
          'Calcula as condições e informa se a proposta seria aprovada automaticamente ou enviada para análise manual.',
        operationId: 'simulateLoan',
        security: bearerSecurity,
        body: loanBodySchema,
        response: {
          200: openApiRefs.loanSimulation,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          404: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
      schemaErrorFormatter: loanBodyErrorFormatter,
    },
    async (request, reply) => {
      return await loanController.simulate(request, reply);
    },
  );

  app.post<{ Body: LoanBody }>(
    '/loans',
    {
      preHandler: authMiddleware,
      schema: {
        tags: ['Empréstimos'],
        summary: 'Solicitar empréstimo',
        description:
          'Persiste a proposta e cria o cronograma imediatamente quando houver aprovação automática.',
        operationId: 'createLoan',
        security: bearerSecurity,
        body: loanBodySchema,
        response: {
          201: openApiRefs.loanCreationResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          404: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
      schemaErrorFormatter: loanBodyErrorFormatter,
    },
    async (request, reply) => {
      return await loanController.create(request, reply);
    },
  );

  app.get(
    '/loans/my',
    {
      preHandler: authMiddleware,
      schema: {
        tags: ['Empréstimos'],
        summary: 'Listar meus empréstimos',
        description: 'Lista as propostas pertencentes ao cliente autenticado.',
        operationId: 'listMyLoans',
        security: bearerSecurity,
        response: {
          200: openApiRefs.loanListResponse,
          401: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
    },
    async (request, reply) => {
      return await loanController.myLoans(request, reply);
    },
  );

  app.get<{ Params: LoanParams }>(
    '/loans/:id',
    {
      preHandler: authMiddleware,
      schema: {
        tags: ['Empréstimos'],
        summary: 'Consultar empréstimo',
        description:
          'Retorna a proposta e suas parcelas. Clientes acessam somente os próprios empréstimos.',
        operationId: 'getLoan',
        security: bearerSecurity,
        params: uuidParamsSchema,
        response: {
          200: openApiRefs.loanDetailsResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          403: openApiRefs.apiError,
          404: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
      schemaErrorFormatter: createSchemaErrorFormatter({
        message: 'Loan id must be a valid UUID',
        code: 'LOAN_ID_REQUIRED',
      }),
    },
    async (request, reply) => {
      return await loanController.details(request, reply);
    },
  );
}
