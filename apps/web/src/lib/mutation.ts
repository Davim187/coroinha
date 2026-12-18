import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from './api'
import { tarcisioReact } from './tarcisio'

export function errorMessage(error: unknown, fallback = 'Não foi possível concluir a ação.') {
  return error instanceof ApiError ? error.message : fallback
}

/**
 * Mutação com toast de sucesso/erro e invalidação das consultas afetadas.
 */
export function useAction<TInput = void, TResult = unknown>(
  run: (input: TInput) => Promise<TResult>,
  options: {
    success?: string | ((result: TResult) => string)
    error?: string
    invalidate?: QueryKey[]
    onSuccess?: (result: TResult, input: TInput) => unknown
  } = {},
) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: async (result, input) => {
      await Promise.all((options.invalidate ?? []).map((queryKey) => client.invalidateQueries({ queryKey })))
      if (options.success) toast.success(typeof options.success === 'function' ? options.success(result) : options.success)
      if (options.success) tarcisioReact('celebrate')
      await options.onSuccess?.(result, input)
    },
    onError: (error) => {
      toast.error(errorMessage(error, options.error))
      tarcisioReact('worry')
    },
  })
}

export function json(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', body?: unknown): RequestInit {
  return { method, body: body === undefined ? undefined : JSON.stringify(body) }
}
