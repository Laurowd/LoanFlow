import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { FastifyInstance } from 'fastify';

const uuidSchema = {
  type: 'string',
  format: 'uuid',
} as const;

const timestampSchema = {
  type: 'string',
  format: 'date-time',
} as const;

const dateSchema = {
  type: 'string',
  format: 'date',
} as const;

const decimalStringSchema = {
  type: 'string',
  description: 'Valor decimal retornado pelo PostgreSQL.',
  example: '3500.00',
} as const;

const nullableUuidSchema = {
  type: 'string',
  format: 'uuid',
  nullable: true,
} as const;

const nullableTimestampSchema = {
  type: 'string',
  format: 'date-time',
  nullable: true,
} as const;

const nullableStringSchema = {
  type: 'string',
  nullable: true,
} as const;

const schemas = [
  {
    $id: 'ApiError',
    type: 'object',
    additionalProperties: false,
    required: ['message', 'code'],
    properties: {
      message: {
        type: 'string',
        example: 'Invalid request payload',
      },
      code: {
        type: 'string',
        example: 'INVALID_REQUEST_PAYLOAD',
      },
    },
  },
  {
    $id: 'HealthResponse',
    type: 'object',
    additionalProperties: false,
    required: ['status', 'name'],
    properties: {
      status: {
        type: 'string',
        enum: ['ok'],
        example: 'ok',
      },
      name: {
        type: 'string',
        enum: ['LoanFlow API'],
        example: 'LoanFlow API',
      },
    },
  },
  {
    $id: 'AuthUser',
    type: 'object',
    additionalProperties: false,
    required: ['id', 'name', 'email', 'role'],
    properties: {
      id: uuidSchema,
      name: {
        type: 'string',
        example: 'Cliente LoanFlow',
      },
      email: {
        type: 'string',
        format: 'email',
        example: 'cliente@example.com',
      },
      role: {
        type: 'string',
        enum: ['user', 'admin'],
        example: 'user',
      },
    },
  },
  {
    $id: 'UserProfile',
    type: 'object',
    additionalProperties: false,
    required: [
      'id',
      'name',
      'email',
      'cpf',
      'monthly_income',
      'credit_score',
      'role',
      'created_at',
    ],
    properties: {
      id: uuidSchema,
      name: {
        type: 'string',
        example: 'Cliente LoanFlow',
      },
      email: {
        type: 'string',
        format: 'email',
        example: 'cliente@example.com',
      },
      cpf: {
        type: 'string',
        example: '12345678901',
      },
      monthly_income: {
        ...decimalStringSchema,
        example: '5500.00',
      },
      credit_score: {
        type: 'integer',
        example: 720,
      },
      role: {
        type: 'string',
        enum: ['user', 'admin'],
        example: 'user',
      },
      created_at: timestampSchema,
    },
  },
  {
    $id: 'LoginResponse',
    type: 'object',
    additionalProperties: false,
    required: ['token', 'user'],
    properties: {
      token: {
        type: 'string',
        description: 'JWT válido por uma hora.',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      },
      user: {
        $ref: 'AuthUser#',
      },
    },
  },
  {
    $id: 'UserResponse',
    type: 'object',
    additionalProperties: false,
    required: ['user'],
    properties: {
      user: {
        $ref: 'UserProfile#',
      },
    },
  },
  {
    $id: 'ApprovalDecision',
    type: 'object',
    additionalProperties: false,
    required: ['approved', 'status', 'reason', 'incomeCommitment'],
    properties: {
      approved: {
        type: 'boolean',
        example: true,
      },
      status: {
        type: 'string',
        enum: ['auto_approved', 'pending_review'],
        example: 'auto_approved',
      },
      reason: {
        type: 'string',
        example: 'Loan matched automatic approval criteria.',
      },
      incomeCommitment: {
        type: 'number',
        description: 'Proporção da renda mensal comprometida pela parcela.',
        example: 0.11,
      },
    },
  },
  {
    $id: 'LoanSimulation',
    type: 'object',
    additionalProperties: false,
    required: [
      'amount',
      'installments',
      'interestRate',
      'totalPayable',
      'installmentValue',
      'decision',
    ],
    properties: {
      amount: {
        type: 'number',
        example: 3500,
      },
      installments: {
        type: 'integer',
        example: 8,
      },
      interestRate: {
        type: 'number',
        description: 'Taxa total demonstrativa, em percentual.',
        example: 5,
      },
      totalPayable: {
        type: 'number',
        example: 3675,
      },
      installmentValue: {
        type: 'number',
        example: 459.38,
      },
      decision: {
        $ref: 'ApprovalDecision#',
      },
    },
  },
  {
    $id: 'Loan',
    type: 'object',
    additionalProperties: false,
    required: [
      'id',
      'user_id',
      'amount',
      'interest_rate',
      'installments',
      'installment_value',
      'total_payable',
      'status',
      'decision_reason',
      'reviewed_by',
      'reviewed_at',
      'created_at',
      'updated_at',
    ],
    properties: {
      id: uuidSchema,
      user_id: uuidSchema,
      amount: decimalStringSchema,
      interest_rate: {
        ...decimalStringSchema,
        example: '5.00',
      },
      installments: {
        type: 'integer',
        example: 8,
      },
      installment_value: {
        ...decimalStringSchema,
        example: '459.38',
      },
      total_payable: {
        ...decimalStringSchema,
        example: '3675.00',
      },
      status: {
        type: 'string',
        enum: ['pending_review', 'auto_approved', 'approved', 'rejected', 'active', 'paid'],
        example: 'auto_approved',
      },
      decision_reason: nullableStringSchema,
      reviewed_by: nullableUuidSchema,
      reviewed_at: nullableTimestampSchema,
      created_at: timestampSchema,
      updated_at: timestampSchema,
      user_name: {
        type: 'string',
        description: 'Disponível nas consultas administrativas e de detalhe.',
      },
      user_email: {
        type: 'string',
        format: 'email',
        description: 'Disponível nas consultas administrativas e de detalhe.',
      },
      user_cpf: {
        type: 'string',
        description: 'Disponível nas consultas administrativas e de detalhe.',
      },
      user_monthly_income: {
        ...decimalStringSchema,
        description: 'Disponível nas consultas administrativas e de detalhe.',
      },
      user_credit_score: {
        type: 'integer',
        description: 'Disponível nas consultas administrativas e de detalhe.',
      },
    },
  },
  {
    $id: 'Installment',
    type: 'object',
    additionalProperties: false,
    required: [
      'id',
      'loan_id',
      'installment_number',
      'due_date',
      'amount',
      'status',
      'paid_at',
      'created_at',
    ],
    properties: {
      id: uuidSchema,
      loan_id: uuidSchema,
      installment_number: {
        type: 'integer',
        example: 1,
      },
      due_date: dateSchema,
      amount: {
        ...decimalStringSchema,
        example: '459.38',
      },
      status: {
        type: 'string',
        enum: ['pending', 'paid', 'overdue'],
        example: 'pending',
      },
      paid_at: nullableTimestampSchema,
      created_at: timestampSchema,
    },
  },
  {
    $id: 'Payment',
    type: 'object',
    additionalProperties: false,
    required: ['id', 'installment_id', 'amount', 'paid_at', 'created_at'],
    properties: {
      id: uuidSchema,
      installment_id: uuidSchema,
      amount: {
        ...decimalStringSchema,
        example: '459.38',
      },
      paid_at: timestampSchema,
      created_at: timestampSchema,
    },
  },
  {
    $id: 'LoanListResponse',
    type: 'object',
    additionalProperties: false,
    required: ['loans', 'nextCursor'],
    properties: {
      loans: {
        type: 'array',
        items: {
          $ref: 'Loan#',
        },
      },
      nextCursor: {
        ...nullableUuidSchema,
        description: 'Cursor da próxima página; nulo quando não houver mais resultados.',
      },
    },
  },
  {
    $id: 'LoanDetailsResponse',
    type: 'object',
    additionalProperties: false,
    required: ['loan', 'installments'],
    properties: {
      loan: {
        $ref: 'Loan#',
      },
      installments: {
        type: 'array',
        items: {
          $ref: 'Installment#',
        },
      },
    },
  },
  {
    $id: 'LoanCreationResponse',
    type: 'object',
    additionalProperties: false,
    required: ['loan', 'installments', 'decision', 'replayed'],
    properties: {
      loan: {
        $ref: 'Loan#',
      },
      installments: {
        type: 'array',
        items: {
          $ref: 'Installment#',
        },
      },
      decision: {
        $ref: 'ApprovalDecision#',
      },
      replayed: {
        type: 'boolean',
        description: 'Indica que a resposta reutilizou uma solicitação idempotente já persistida.',
        example: false,
      },
    },
  },
  {
    $id: 'LoanResponse',
    type: 'object',
    additionalProperties: false,
    required: ['loan'],
    properties: {
      loan: {
        $ref: 'Loan#',
      },
    },
  },
  {
    $id: 'PaymentResponse',
    type: 'object',
    additionalProperties: false,
    required: ['payment', 'installment', 'loan'],
    properties: {
      payment: {
        $ref: 'Payment#',
      },
      installment: {
        $ref: 'Installment#',
      },
      loan: {
        $ref: 'Loan#',
      },
    },
  },
] as const;

export const openApiRefs = {
  apiError: {
    $ref: 'ApiError#',
    description: 'Erro padronizado da API.',
  },
  healthResponse: {
    $ref: 'HealthResponse#',
    description: 'API disponível.',
  },
  loginResponse: {
    $ref: 'LoginResponse#',
    description: 'Sessão autenticada criada.',
  },
  userResponse: {
    $ref: 'UserResponse#',
    description: 'Dados públicos do usuário.',
  },
  loanSimulation: {
    $ref: 'LoanSimulation#',
    description: 'Condições e decisão calculadas.',
  },
  loanListResponse: {
    $ref: 'LoanListResponse#',
    description: 'Lista de empréstimos.',
  },
  loanDetailsResponse: {
    $ref: 'LoanDetailsResponse#',
    description: 'Empréstimo e cronograma de parcelas.',
  },
  loanCreationResponse: {
    $ref: 'LoanCreationResponse#',
    description: 'Proposta criada com sua decisão inicial.',
  },
  loanResponse: {
    $ref: 'LoanResponse#',
    description: 'Empréstimo atualizado.',
  },
  paymentResponse: {
    $ref: 'PaymentResponse#',
    description: 'Pagamento registrado e estados atualizados.',
  },
} as const;

export const bearerSecurity = [
  {
    bearerAuth: [],
  },
] as const;

export function registerOpenApi(app: FastifyInstance) {
  app.register(swagger, {
    refResolver: {
      buildLocalReference(json, _baseUri, _fragment, index) {
        return typeof json.$id === 'string' ? json.$id : `schema-${index}`;
      },
    },
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'LoanFlow API',
        description:
          'API demonstrativa para cadastro, autenticação, simulação, análise e pagamento de empréstimos fictícios.',
        version: '1.0.0',
      },
      servers: [
        {
          url: '/',
          description: 'Servidor atual',
        },
      ],
      tags: [
        {
          name: 'Health',
          description: 'Disponibilidade da API.',
        },
        {
          name: 'Autenticação',
          description: 'Criação e validação de sessões JWT.',
        },
        {
          name: 'Usuários',
          description: 'Cadastro público e perfil autenticado.',
        },
        {
          name: 'Empréstimos',
          description: 'Simulação, solicitação e acompanhamento do cliente.',
        },
        {
          name: 'Pagamentos',
          description: 'Pagamento demonstrativo e idempotente de parcelas.',
        },
        {
          name: 'Administração',
          description: 'Análise manual de propostas por administradores.',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Informe o token retornado por POST /auth/login.',
          },
        },
      },
    },
  });

  for (const schema of schemas) {
    app.addSchema(schema);
  }

  app.register(swaggerUi, {
    routePrefix: '/docs',
    staticCSP: true,
    uiConfig: {
      deepLinking: true,
      displayRequestDuration: true,
      docExpansion: 'list',
      persistAuthorization: true,
      tryItOutEnabled: true,
    },
  });
}
