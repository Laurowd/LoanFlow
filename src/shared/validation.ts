import type { FastifySchemaValidationError } from 'fastify';
import { AppError, type ApiErrorPayload } from './errors.js';

export const validationLimits = {
  name: {
    minLength: 3,
    maxLength: 120,
  },
  email: {
    maxLength: 254,
  },
  password: {
    minLength: 6,
    maxLength: 72,
  },
  monthlyIncome: {
    exclusiveMinimum: 0,
    maximum: 10_000_000,
  },
  creditScore: {
    minimum: 1,
    maximum: 1_000,
  },
  loanAmount: {
    minimum: 100,
    maximum: 1_000_000,
  },
  installments: {
    minimum: 1,
    maximum: 36,
  },
  rejectionReason: {
    minLength: 3,
    maxLength: 1_000,
  },
  pagination: {
    defaultLimit: 25,
    maximumLimit: 100,
  },
} as const;

const nonBlankPattern = '\\S';
const cpfPattern = '^(?:\\d{11}|\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2})$';

export const loginBodySchema = {
  type: 'object',
  title: 'Credenciais de acesso',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: {
    email: {
      type: 'string',
      format: 'email',
      maxLength: validationLimits.email.maxLength,
      description: 'E-mail normalizado da conta.',
      example: 'cliente@example.com',
    },
    password: {
      type: 'string',
      minLength: validationLimits.password.minLength,
      maxLength: validationLimits.password.maxLength,
      description: 'Senha cadastrada pelo usuário.',
      example: 'SenhaSegura123',
      writeOnly: true,
    },
  },
} as const;

export const createUserBodySchema = {
  type: 'object',
  title: 'Cadastro de cliente',
  additionalProperties: false,
  required: ['name', 'email', 'password', 'cpf', 'monthlyIncome', 'creditScore'],
  properties: {
    name: {
      type: 'string',
      minLength: validationLimits.name.minLength,
      maxLength: validationLimits.name.maxLength,
      pattern: nonBlankPattern,
      description: 'Nome completo do cliente.',
      example: 'Cliente LoanFlow',
    },
    email: {
      type: 'string',
      format: 'email',
      maxLength: validationLimits.email.maxLength,
      description: 'E-mail único usado para autenticação.',
      example: 'cliente@example.com',
    },
    password: {
      type: 'string',
      minLength: validationLimits.password.minLength,
      maxLength: validationLimits.password.maxLength,
      description: 'Senha entre 6 e 72 caracteres.',
      example: 'SenhaSegura123',
      writeOnly: true,
    },
    cpf: {
      type: 'string',
      minLength: 11,
      maxLength: 14,
      pattern: cpfPattern,
      description: 'CPF com 11 dígitos, com ou sem pontuação.',
      example: '123.456.789-01',
    },
    monthlyIncome: {
      type: 'number',
      exclusiveMinimum: validationLimits.monthlyIncome.exclusiveMinimum,
      maximum: validationLimits.monthlyIncome.maximum,
      multipleOf: 0.01,
      description: 'Renda mensal simulada em reais.',
      example: 5500,
    },
    creditScore: {
      type: 'integer',
      minimum: validationLimits.creditScore.minimum,
      maximum: validationLimits.creditScore.maximum,
      description: 'Score de crédito simulado entre 1 e 1000.',
      example: 720,
    },
  },
} as const;

export const loanBodySchema = {
  type: 'object',
  title: 'Condições do empréstimo',
  additionalProperties: false,
  required: ['amount', 'installments'],
  properties: {
    amount: {
      type: 'number',
      minimum: validationLimits.loanAmount.minimum,
      maximum: validationLimits.loanAmount.maximum,
      multipleOf: 0.01,
      description: 'Valor solicitado em reais.',
      example: 3500,
    },
    installments: {
      type: 'integer',
      minimum: validationLimits.installments.minimum,
      maximum: validationLimits.installments.maximum,
      description: 'Quantidade inteira de parcelas mensais.',
      example: 8,
    },
  },
} as const;

export const idempotencyHeadersSchema = {
  type: 'object',
  required: ['idempotency-key'],
  properties: {
    'idempotency-key': {
      type: 'string',
      format: 'uuid',
      description:
        'Chave única da tentativa. Reenvios da mesma solicitação devem reutilizar o mesmo valor.',
      example: '00000000-0000-4000-8000-000000000001',
    },
  },
} as const;

export const uuidParamsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id'],
  properties: {
    id: {
      type: 'string',
      format: 'uuid',
      description: 'Identificador UUID do recurso.',
      example: '00000000-0000-4000-8000-000000000000',
    },
  },
} as const;

const paginationQueryProperties = {
  cursor: {
    type: 'string',
    format: 'uuid',
    description: 'UUID do último empréstimo recebido na página anterior.',
    example: '00000000-0000-4000-8000-000000000000',
  },
  limit: {
    type: 'string',
    pattern: '^(?:[1-9]|[1-9]\\d|100)$',
    description: `Quantidade por página, entre 1 e ${validationLimits.pagination.maximumLimit}.`,
    example: '25',
  },
} as const;

export const loanListQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: paginationQueryProperties,
} as const;

export const adminLoanListQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    ...paginationQueryProperties,
    status: {
      type: 'string',
      enum: ['pending_review', 'auto_approved', 'approved', 'rejected', 'active', 'paid'],
      description: 'Filtra propostas pela situação atual.',
      example: 'pending_review',
    },
  },
} as const;

export const rejectLoanBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['reason'],
  properties: {
    reason: {
      type: 'string',
      minLength: validationLimits.rejectionReason.minLength,
      maxLength: validationLimits.rejectionReason.maxLength,
      pattern: nonBlankPattern,
      description: 'Justificativa administrativa para a rejeição.',
      example: 'Renda insuficiente para o valor solicitado.',
    },
  },
} as const;

type SchemaErrorDataPart = 'body' | 'headers' | 'params' | 'querystring';
type ValidationPayloadByPart = Partial<Record<SchemaErrorDataPart, ApiErrorPayload>>;
type SchemaErrorFormatter = (
  errors: FastifySchemaValidationError[],
  dataPart: SchemaErrorDataPart,
) => Error;

export function createSchemaErrorFormatter(
  defaultPayload: ApiErrorPayload,
  payloadByPart: ValidationPayloadByPart = {},
): SchemaErrorFormatter {
  return (_errors, dataPart) => {
    const payload = payloadByPart[dataPart] ?? defaultPayload;
    return new AppError(payload.message, 400, payload.code);
  };
}
