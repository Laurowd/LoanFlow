import type { FastifyInstance } from 'fastify';
import { LoanController } from '../controllers/loan-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';

interface LoanBody {
  amount: number;
  installments: number;
}

interface LoanParams {
  id: string;
}

export async function loanRoutes(app: FastifyInstance) {
  const loanController = new LoanController();

  app.post<{ Body: LoanBody }>('/loans/simulate', { preHandler: authMiddleware }, async (request, reply) => {
    return await loanController.simulate(request, reply);
  });

  app.post<{ Body: LoanBody }>('/loans', { preHandler: authMiddleware }, async (request, reply) => {
    return await loanController.create(request, reply);
  });

  app.get('/loans/my', { preHandler: authMiddleware }, async (request, reply) => {
    return await loanController.myLoans(request, reply);
  });

  app.get<{ Params: LoanParams }>('/loans/:id', { preHandler: authMiddleware }, async (request, reply) => {
    return await loanController.details(request, reply);
  });
}
