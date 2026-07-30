import type { FastifyInstance } from 'fastify';
import { openApiRefs } from '../shared/openapi.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get(
    '/',
    {
      schema: {
        tags: ['Health'],
        summary: 'Verificar disponibilidade',
        description: 'Confirma que o processo HTTP da API está respondendo.',
        operationId: 'getHealth',
        response: {
          200: openApiRefs.healthResponse,
        },
      },
    },
    async () => {
      return { status: 'ok', name: 'LoanFlow API' };
    },
  );
}
