import Fastify from 'fastify';
import { loanRoutes } from './routes/loan-routes.js';
import { authRoutes } from './routes/auth-routes.js';
const server = Fastify();
server.register(authRoutes);
server.register(loanRoutes);
server.get('/', async () => {
    return { status: 'ok' };
});
server.listen({ port: 3333 }).then(() => {
    console.log('Server running!');
});
//# sourceMappingURL=server.js.map