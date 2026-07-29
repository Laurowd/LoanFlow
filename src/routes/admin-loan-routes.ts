import type { FastifyInstance } from 'fastify';
import { AdminLoanController } from '../controllers/admin-loan-controller.js';
import { adminMiddleware } from '../middlewares/admin-middleware.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import {
  adminLoanListQuerySchema,
  createSchemaErrorFormatter,
  rejectLoanBodySchema,
  uuidParamsSchema,
} from '../shared/validation.js';

interface LoanParams {
  id: string;
}

interface ListQuery {
  status?: string;
}

interface RejectBody {
  reason: string;
}

export async function adminLoanRoutes(app: FastifyInstance) {
  const adminLoanController = new AdminLoanController();
  const adminPreHandlers = [authMiddleware, adminMiddleware];
  const loanIdErrorPayload = {
    message: 'Loan id must be a valid UUID',
    code: 'LOAN_ID_REQUIRED',
  };
  const loanIdErrorFormatter = createSchemaErrorFormatter(loanIdErrorPayload);

  app.get<{ Querystring: ListQuery }>(
    '/admin/loans',
    {
      preHandler: adminPreHandlers,
      schema: {
        querystring: adminLoanListQuerySchema,
      },
      schemaErrorFormatter: createSchemaErrorFormatter({
        message: 'Invalid loan status filter',
        code: 'INVALID_LOAN_STATUS',
      }),
    },
    async (request, reply) => {
      return await adminLoanController.list(request, reply);
    },
  );

  app.get<{ Params: LoanParams }>(
    '/admin/loans/:id',
    {
      preHandler: adminPreHandlers,
      schema: {
        params: uuidParamsSchema,
      },
      schemaErrorFormatter: loanIdErrorFormatter,
    },
    async (request, reply) => {
      return await adminLoanController.details(request, reply);
    },
  );

  app.patch<{ Params: LoanParams }>(
    '/admin/loans/:id/approve',
    {
      preHandler: adminPreHandlers,
      schema: {
        params: uuidParamsSchema,
      },
      schemaErrorFormatter: loanIdErrorFormatter,
    },
    async (request, reply) => {
      return await adminLoanController.approve(request, reply);
    },
  );

  app.patch<{ Params: LoanParams; Body: RejectBody }>(
    '/admin/loans/:id/reject',
    {
      preHandler: adminPreHandlers,
      schema: {
        params: uuidParamsSchema,
        body: rejectLoanBodySchema,
      },
      schemaErrorFormatter: createSchemaErrorFormatter(
        {
          message: 'Rejection reason is required',
          code: 'REJECTION_REASON_REQUIRED',
        },
        {
          params: loanIdErrorPayload,
        },
      ),
    },
    async (request, reply) => {
      return await adminLoanController.reject(request, reply);
    },
  );
}
