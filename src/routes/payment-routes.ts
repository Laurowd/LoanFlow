import type { FastifyInstance } from 'fastify';
import { PaymentController } from '../controllers/payment-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import { clientMiddleware } from '../middlewares/client-middleware.js';
import { createSchemaErrorFormatter, uuidParamsSchema } from '../shared/validation.js';
import { bearerSecurity, openApiRefs } from '../shared/openapi.js';

interface InstallmentParams {
  id: string;
}

export async function paymentRoutes(app: FastifyInstance) {
  const paymentController = new PaymentController();

  app.post<{ Params: InstallmentParams }>(
    '/installments/:id/pay',
    {
      config: {
        rateLimit: {
          max: 20,
          timeWindow: '1 minute',
        },
      },
      preHandler: [authMiddleware, clientMiddleware],
      schema: {
        tags: ['Pagamentos'],
        summary: 'Pagar parcela',
        description:
          'Registra um pagamento fictício. Repetir a requisição para a mesma parcela é idempotente.',
        operationId: 'payInstallment',
        security: bearerSecurity,
        params: uuidParamsSchema,
        response: {
          200: openApiRefs.paymentResponse,
          400: openApiRefs.apiError,
          401: openApiRefs.apiError,
          403: openApiRefs.apiError,
          404: openApiRefs.apiError,
          409: openApiRefs.apiError,
          429: openApiRefs.apiError,
          500: openApiRefs.apiError,
        },
      },
      schemaErrorFormatter: createSchemaErrorFormatter({
        message: 'Installment id must be a valid UUID',
        code: 'INSTALLMENT_ID_REQUIRED',
      }),
    },
    async (request, reply) => {
      return await paymentController.pay(request, reply);
    },
  );
}
