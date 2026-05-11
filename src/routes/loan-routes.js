import { LoanController } from '../controllers/loan-controller.js';
import { authMiddleware } from '../middlewares/auth-middleware.js';
export async function loanRoutes(app) {
    const loanController = new LoanController();
    app.post('/loans', { preHandler: authMiddleware }, async (req, reply) => {
        return await loanController.create(req, reply);
    });
}
//# sourceMappingURL=loan-routes.js.map