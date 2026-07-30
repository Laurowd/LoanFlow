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
import { bearerSecurity, openApiRefs } from '../shared/openapi.js';
import { AppError } from '../shared/errors.js';

interface LoanParams {
  id: string;
}

interface ListQuery {
  status?: string;
  cursor?: string;
  limit?: string;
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
        tags: ['Administração'],
        summary: 'Listar propostas',
        description:
          'Lista todas as propostas para operação administrativa, com filtro opcional por status.',
        operationId: 'listAdminLoans',
        security: bearerSecurity,
        querystring: adminLoanListQuerySchema,
        response: {
          200: openApiRefs.loanListResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          403: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
      schemaErrorFormatter: (errors) => {
        const invalidPagination = errors.some((error) => {
          const property = String(
            error.instancePath ||
              (error.params as { additionalProperty?: string }).additionalProperty,
          );
          return property.includes('cursor') || property.includes('limit');
        });

        return invalidPagination
          ? new AppError('Invalid pagination parameters', 400, 'INVALID_PAGINATION')
          : new AppError('Invalid loan status filter', 400, 'INVALID_LOAN_STATUS');
      },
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
        tags: ['Administração'],
        summary: 'Consultar proposta',
        description: 'Retorna os dados do cliente, da proposta e do cronograma para análise.',
        operationId: 'getAdminLoan',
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
        tags: ['Administração'],
        summary: 'Aprovar proposta',
        description: 'Aprova atomicamente uma proposta pendente e cria seu cronograma de parcelas.',
        operationId: 'approveLoan',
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
        tags: ['Administração'],
        summary: 'Rejeitar proposta',
        description: 'Rejeita uma proposta pendente e registra a justificativa administrativa.',
        operationId: 'rejectLoan',
        security: bearerSecurity,
        params: uuidParamsSchema,
        body: rejectLoanBodySchema,
        response: {
          200: openApiRefs.loanResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          403: openApiRefs.apiError,
          404: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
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
