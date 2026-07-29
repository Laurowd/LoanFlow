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
} as const;

const nonBlankPattern = '\\S';
const cpfPattern = '^(?:\\d{11}|\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2})$';

export const loginBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: {
    email: {
      type: 'string',
      format: 'email',
      maxLength: validationLimits.email.maxLength,
    },
    password: {
      type: 'string',
      minLength: validationLimits.password.minLength,
      maxLength: validationLimits.password.maxLength,
    },
  },
} as const;

export const createUserBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'email', 'password', 'cpf', 'monthlyIncome', 'creditScore'],
  properties: {
    name: {
      type: 'string',
      minLength: validationLimits.name.minLength,
      maxLength: validationLimits.name.maxLength,
      pattern: nonBlankPattern,
    },
    email: {
      type: 'string',
      format: 'email',
      maxLength: validationLimits.email.maxLength,
    },
    password: {
      type: 'string',
      minLength: validationLimits.password.minLength,
      maxLength: validationLimits.password.maxLength,
    },
    cpf: {
      type: 'string',
      minLength: 11,
      maxLength: 14,
      pattern: cpfPattern,
    },
    monthlyIncome: {
      type: 'number',
      exclusiveMinimum: validationLimits.monthlyIncome.exclusiveMinimum,
      maximum: validationLimits.monthlyIncome.maximum,
    },
    creditScore: {
      type: 'integer',
      minimum: validationLimits.creditScore.minimum,
      maximum: validationLimits.creditScore.maximum,
    },
  },
} as const;

export const loanBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['amount', 'installments'],
  properties: {
    amount: {
      type: 'number',
      minimum: validationLimits.loanAmount.minimum,
      maximum: validationLimits.loanAmount.maximum,
    },
    installments: {
      type: 'integer',
      minimum: validationLimits.installments.minimum,
      maximum: validationLimits.installments.maximum,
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
    },
  },
} as const;

export const adminLoanListQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    status: {
      type: 'string',
      enum: ['pending_review', 'auto_approved', 'approved', 'rejected', 'active', 'paid'],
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
