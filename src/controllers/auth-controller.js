import { AuthService } from '../services/auth-service.js';
export class AuthController {
    async login(request, reply) {
        const { email, password } = request.body;
        if (!email || !password) {
            return reply.status(400).send({ message: 'Campos obrigatórios: email, password' });
        }
        try {
            const authService = new AuthService();
            const result = await authService.login({ email, password });
            return reply.status(200).send(result);
        }
        catch (error) {
            // Credenciais inválidas → 401 Unauthorized
            if (error.message === 'Credenciais inválidas') {
                return reply.status(401).send({ message: error.message });
            }
            return reply.status(500).send({ message: 'Internal Server Error', error: error.message });
        }
    }
}
//# sourceMappingURL=auth-controller.js.map