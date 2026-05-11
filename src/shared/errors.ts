export interface ApiErrorPayload {
  message: string;
  code: string;
}

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400,
    public readonly code = 'APP_ERROR',
  ) {
    super(message);
  }
}

export function toErrorPayload(error: unknown): ApiErrorPayload {
  if (error instanceof AppError) {
    return { message: error.message, code: error.code };
  }

  if (error instanceof Error) {
    return { message: error.message, code: 'INTERNAL_ERROR' };
  }

  return { message: 'Internal Server Error', code: 'INTERNAL_ERROR' };
}
