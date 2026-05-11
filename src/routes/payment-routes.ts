import type { FastifyInstance } from 'fastify';
import { PaymentController } from '../controllers/payment-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';

interface InstallmentParams {
  id: string;
}

export async function paymentRoutes(app: FastifyInstance) {
  const paymentController = new PaymentController();

  app.post<{ Params: InstallmentParams }>('/installments/:id/pay', { preHandler: authMiddleware }, async (request, reply) => {
    return await paymentController.pay(request, reply);
  });
}
