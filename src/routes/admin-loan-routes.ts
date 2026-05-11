import type { FastifyInstance } from 'fastify';
import { AdminLoanController } from '../controllers/admin-loan-controller.js';
import { adminMiddleware } from '../middlewares/admin-middleware.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';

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

  app.get<{ Querystring: ListQuery }>('/admin/loans', { preHandler: adminPreHandlers }, async (request, reply) => {
    return await adminLoanController.list(request, reply);
  });

  app.get<{ Params: LoanParams }>('/admin/loans/:id', { preHandler: adminPreHandlers }, async (request, reply) => {
    return await adminLoanController.details(request, reply);
  });

  app.patch<{ Params: LoanParams }>('/admin/loans/:id/approve', { preHandler: adminPreHandlers }, async (request, reply) => {
    return await adminLoanController.approve(request, reply);
  });

  app.patch<{ Params: LoanParams; Body: RejectBody }>('/admin/loans/:id/reject', { preHandler: adminPreHandlers }, async (request, reply) => {
    return await adminLoanController.reject(request, reply);
  });
}
