import jwt from 'jsonwebtoken';
export async function authMiddleware(request, reply) {
    const authHeader = request.headers.authorization;
    // Header precisa estar no formato: "Bearer <token>"
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({ message: 'Token não fornecido' });
    }
    // Extrai apenas o token, removendo o prefixo "Bearer "
    const token = authHeader.split(' ')[1];
    if (!token) {
        return reply.status(401).send({ message: 'Token não fornecido' });
    }
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        return reply.status(500).send({ message: 'JWT_SECRET não configurado' });
    }
    try {
        // Vai por 'unknown' primeiro para evitar erro de cast incompatível do TypeScript
        const decoded = jwt.verify(token, secret);
        // Injeta o payload do token na request para uso nos controllers
        request.user = { userId: decoded.userId };
    }
    catch {
        return reply.status(401).send({ message: 'Token inválido ou expirado' });
    }
}
//# sourceMappingURL=auth-middleware.js.map