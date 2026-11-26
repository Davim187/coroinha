export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message)
  }
}

export function notFound(message = 'Registro não encontrado.') {
  return new ApiError(404, 'NOT_FOUND', message)
}

export function invalid(message: string, details?: unknown) {
  return new ApiError(422, 'VALIDATION', message, details)
}

export function conflict(message: string, code = 'CONFLICT') {
  return new ApiError(409, code, message)
}

export function locked(message: string) {
  return new ApiError(409, 'LOCKED', message)
}

export function forbidden(message = 'Você não tem permissão para esta ação.') {
  return new ApiError(403, 'FORBIDDEN', message)
}

export function unauthorized() {
  return new ApiError(401, 'UNAUTHORIZED', 'Sua sessão expirou. Entre novamente.')
}

/** Executa uma regra de domínio que lança `Error` e devolve a mensagem como erro de validação. */
export function rule<T>(run: () => T, fallback = 'Dados inválidos.'): T {
  try {
    return run()
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw invalid(error instanceof Error ? error.message : fallback)
  }
}
