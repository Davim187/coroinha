import { useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Filtros guardados na URL, com valores padrão. Trocar um filtro volta à página 1.
 */
export function useSearchState<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams()
  const initial = useRef(defaults).current
  const values = Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [key, params.get(key) ?? fallback]),
  ) as T
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const set = useCallback(
    (next: Partial<T> & { page?: number }) => {
      setParams(
        (current) => {
          const merged = new URLSearchParams(current)
          for (const [key, value] of Object.entries(next)) {
            if (key === 'page') continue
            if (value === undefined || value === '' || value === initial[key]) merged.delete(key)
            else merged.set(key, String(value))
          }
          if (next.page && next.page > 1) merged.set('page', String(next.page))
          else merged.delete('page')
          return merged
        },
        { replace: true },
      )
    },
    [setParams, initial],
  )
  return { values, page, set }
}
