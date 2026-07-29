import type { FastifyInstance } from 'fastify';
import { PaymentController } from '../controllers/payment-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
import {
  createSchemaErrorFormatter,
  uuidParamsSchema,
} from '../shared/validation.js';

interface InstallmentParams {
  id: string;
}

export async function paymentRoutes(app: FastifyInstance) {
  const paymentController = new PaymentController();

  app.post<{ Params: InstallmentParams }>(
    '/installments/:id/pay',
    {
      preHandler: authMiddleware,
      schema: {
        params: uuidParamsSchema,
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
