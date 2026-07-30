import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { isIP } from 'node:net';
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

function getAllowedOrigins() {
  const configuredOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return configuredOrigins?.length
    ? configuredOrigins
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];
}

const trustedProxyAliases = new Set(['loopback', 'linklocal', 'uniquelocal']);

function isValidCidr(value: string) {
  const separatorIndex = value.lastIndexOf('/');

  if (separatorIndex === -1) {
    return false;
  }

  const address = value.slice(0, separatorIndex);
  const prefix = Number(value.slice(separatorIndex + 1));
  const addressVersion = isIP(address);

  return (
    addressVersion !== 0 &&
    Number.isInteger(prefix) &&
    prefix >= 0 &&
    prefix <= (addressVersion === 4 ? 32 : 128)
  );
}

export function parseTrustedProxies(value: string | undefined): false | string[] {
  if (!value?.trim()) {
    return false;
  }

  const proxies = value
    .split(',')
    .map((proxy) => proxy.trim().toLowerCase())
    .filter(Boolean);

  if (
    proxies.length === 0 ||
    proxies.some(
      (proxy) =>
        (!trustedProxyAliases.has(proxy) && isIP(proxy) === 0 && !isValidCidr(proxy)) ||
        proxy === '0.0.0.0/0' ||
        proxy === '::/0',
    )
  ) {
    throw new Error(
      'TRUST_PROXY must contain only explicit IP addresses, CIDRs, or trusted local aliases.',
    );
  }

  return proxies;
}

export function buildApp({ logger = true }: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger,
    trustProxy: parseTrustedProxies(process.env.TRUST_PROXY),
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

  const allowedOrigins = getAllowedOrigins();
  app.register(cors, {
    origin: allowedOrigins.includes('*') ? true : allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  });
  app.register(helmet, {
    contentSecurityPolicy: false,
  });
  app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'Too many requests. Try again later.',
      code: 'RATE_LIMIT_EXCEEDED',
    }),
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
