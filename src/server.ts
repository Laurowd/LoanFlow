import Fastify from 'fastify';
import { loanRoutes } from './routes/loan-routes.js';
import { authRoutes } from './routes/auth-routes.js';
import { userRoutes } from './routes/user-routes.js';
import { adminLoanRoutes } from './routes/admin-loan-routes.js';
import { paymentRoutes } from './routes/payment-routes.js';

const server = Fastify({ logger: true });

server.addHook('onRequest', async (request, reply) => {
  reply.header('Access-Control-Allow-Origin', request.headers.origin ?? '*');
  reply.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (request.method === 'OPTIONS') {
    return reply.status(204).send();
  }
});

server.register(authRoutes);
server.register(userRoutes);
server.register(loanRoutes);
server.register(adminLoanRoutes);
server.register(paymentRoutes);

server.get('/', async () => {
  return { status: 'ok', name: 'LoanFlow API' };
});

const port = Number(process.env.PORT ?? 3333);

server.listen({ port, host: '0.0.0.0' }).then(() => {
  console.log(`Server running on port ${port}!`);
});
