import { AuthController } from '../controllers/auth-controller.js';
export async function authRoutes(app) {
    const authController = new AuthController();
    app.post('/auth/login', async (req, reply) => {
        return await authController.login(req, reply);
    });
}
//# sourceMappingURL=auth-routes.js.map