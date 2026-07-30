import axios, { AxiosError } from 'axios'
import { getActiveToken, invalidateStoredSession, isAuthFailureCode } from '../shared/auth-session'

interface ErrorPayload {
  message?: string
  code?: string
}

const errorMessages: Record<string, string> = {
  ADMIN_ACCESS_REQUIRED: 'Acesso restrito a administradores.',
  FORBIDDEN: 'Você não tem permissão para realizar esta ação.',
  INSTALLMENT_ALREADY_PAID: 'Esta parcela já foi paga.',
  INSTALLMENT_ID_REQUIRED: 'Não foi possível identificar a parcela.',
  INSTALLMENT_NOT_FOUND: 'Parcela não encontrada.',
  INSTALLMENT_NOT_PAYABLE: 'Esta parcela não está disponível para pagamento.',
  IDEMPOTENCY_KEY_REUSED: 'Esta tentativa já foi usada com outras condições de empréstimo.',
  INVALID_CREDENTIALS: 'E-mail ou senha incorretos.',
  INVALID_IDEMPOTENCY_KEY: 'Não foi possível identificar esta tentativa de solicitação.',
  INVALID_JSON_PAYLOAD: 'A solicitação contém dados inválidos.',
  INVALID_LOGIN_PAYLOAD: 'Preencha corretamente o e-mail e a senha.',
  INVALID_LOAN_PAYLOAD: 'Revise o valor e a quantidade de parcelas.',
  INVALID_LOAN_STATUS: 'O filtro de situação é inválido.',
  INVALID_REQUEST_PAYLOAD: 'Revise os dados enviados.',
  INVALID_USER_PAYLOAD: 'Revise os dados informados no cadastro.',
  JWT_SECRET_MISSING: 'O serviço de autenticação não está configurado.',
  LOAN_APPROVE_FAILED: 'Não foi possível aprovar a proposta.',
  LOAN_CREATE_FAILED: 'Não foi possível criar a solicitação.',
  LOAN_FORBIDDEN: 'Você não tem acesso a este empréstimo.',
  LOAN_ID_REQUIRED: 'Não foi possível identificar o empréstimo.',
  LOAN_NOT_FOUND: 'Empréstimo não encontrado.',
  LOAN_NOT_PENDING: 'Esta proposta já recebeu uma decisão.',
  LOAN_NOT_PAYABLE: 'Este empréstimo não aceita pagamentos no estado atual.',
  LOAN_SELF_REVIEW_FORBIDDEN: 'Você não pode revisar uma proposta vinculada à sua própria conta.',
  OPEN_LOAN_LIMIT_REACHED:
    'Você atingiu o limite de empréstimos em andamento. Conclua um contrato antes de solicitar outro.',
  PAYMENT_CREATE_FAILED: 'Não foi possível registrar o pagamento.',
  RATE_LIMIT_EXCEEDED: 'Muitas tentativas em pouco tempo. Aguarde antes de tentar novamente.',
  REJECTION_REASON_REQUIRED: 'Informe uma justificativa para rejeitar.',
  TOKEN_INVALID: 'Sua sessão expirou. Entre novamente.',
  TOKEN_NOT_PROVIDED: 'Entre na sua conta para continuar.',
  USER_ALREADY_REGISTERED: 'Já existe um cadastro com esses dados.',
  USER_NOT_FOUND: 'Usuário não encontrado.',
}

export class ApiClientError extends Error {
  readonly code?: string
  readonly status?: number

  constructor(message: string, options: { code?: string; status?: number; cause?: unknown } = {}) {
    super(message, { cause: options.cause })
    this.name = 'ApiClientError'
    this.code = options.code
    this.status = options.status
  }
}

export function isAmbiguousRequestError(error: unknown) {
  return error instanceof ApiClientError && (error.status === undefined || error.status >= 500)
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3333',
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const token = getActiveToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ErrorPayload>) => {
    const code = error.response?.data?.code
    const status = error.response?.status
    const authorization = error.config?.headers.get('Authorization')
    const failedToken =
      typeof authorization === 'string' && authorization.startsWith('Bearer ')
        ? authorization.slice('Bearer '.length)
        : null
    const activeToken = getActiveToken()

    if (status === 401 && isAuthFailureCode(code) && failedToken && failedToken === activeToken) {
      invalidateStoredSession(code)
    }

    const fallbackMessage =
      status && status >= 500
        ? 'O serviço está indisponível no momento. Tente novamente.'
        : 'Não foi possível concluir a operação.'
    const message = (code && errorMessages[code]) ?? fallbackMessage
    return Promise.reject(new ApiClientError(message, { code, status, cause: error }))
  },
)
