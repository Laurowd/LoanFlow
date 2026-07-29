import type { FastifyInstance } from 'fastify';
import { LoanController } from '../controllers/loan-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import {
  createSchemaErrorFormatter,
  loanBodySchema,
  uuidParamsSchema,
} from '../shared/validation.js';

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
        body: loanBodySchema,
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
        body: loanBodySchema,
      },
      schemaErrorFormatter: loanBodyErrorFormatter,
    },
    async (request, reply) => {
      return await loanController.create(request, reply);
    },
  );

  app.get('/loans/my', { preHandler: authMiddleware }, async (request, reply) => {
    return await loanController.myLoans(request, reply);
  });

  app.get<{ Params: LoanParams }>(
    '/loans/:id',
    {
      preHandler: authMiddleware,
      schema: {
        params: uuidParamsSchema,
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
