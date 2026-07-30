import Fastify, {
  type FastifyError,
  type FastifyInstance,
} from 'fastify';
import { adminLoanRoutes } from './routes/admin-loan-routes.js';
import { authRoutes } from './routes/auth-routes.js';
import { healthRoutes } from './routes/health-routes.js';
import { loanRoutes } from './routes/loan-routes.js';
import { paymentRoutes } from './routes/payment-routes.js';
import { userRoutes } from './routes/user-routes.js';
import { AppError, toErrorPayload } from './shared/errors.js';
import { registerOpenApi } from './shared/openapi.js';

interface BuildAppOptions {
  logger?: boolean;
}

const malformedJsonCodes = new Set([
  'FST_ERR_CTP_EMPTY_JSON_BODY',
  'FST_ERR_CTP_INVALID_JSON_BODY',
]);

function isMalformedJsonError(error: FastifyError) {
  return typeof error.code === 'string' && malformedJsonCodes.has(error.code);
}

export function buildApp({ logger = true }: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger,
    ajv: {
      customOptions: {
        allErrors: true,
        coerceTypes: false,
        removeAdditional: false,
        useDefaults: false,
      },
      onCreate(ajv) {
        ajv.addKeyword({
          keyword: 'example',
          valid: true,
        });
      },
    },
  });

  app.addHook('onRequest', async (request, reply) => {
    reply.header('Access-Control-Allow-Origin', request.headers.origin ?? '*');
    reply.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (request.method === 'OPTIONS') {
      return reply.status(204).send();
    }
  });

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send(toErrorPayload(error));
    }

    if (isMalformedJsonError(error)) {
      return reply.status(400).send({
        message: 'Malformed JSON payload',
        code: 'INVALID_JSON_PAYLOAD',
      });
    }

    if (error.validation) {
      return reply.status(400).send({
        message: 'Invalid request payload',
        code: 'INVALID_REQUEST_PAYLOAD',
      });
    }

    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.status(error.statusCode).send({
        message: error.message,
        code: error.code ?? 'REQUEST_ERROR',
      });
    }

    request.log.error({ err: error }, 'Unhandled request error');
    return reply.status(500).send(toErrorPayload(error));
  });

  registerOpenApi(app);

  app.register(healthRoutes);
  app.register(authRoutes);
  app.register(userRoutes);
  app.register(loanRoutes);
  app.register(adminLoanRoutes);
  app.register(paymentRoutes);

  return app;
}
