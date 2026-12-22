import type { ChapelRef } from './views'

/** Valor do filtro de comunidade que pede só a Matriz. Qualquer outro valor é o id de uma capela. */
export const MATRIZ = 'matriz'

export const MATRIZ_LABEL = 'Matriz'

/** Nome da comunidade: o da capela ou "Matriz". */
export function communityName(chapel: ChapelRef | null | undefined) {
  return chapel?.name ?? MATRIZ_LABEL
}

/** Coroinha e celebração são da mesma comunidade (as duas da Matriz ou da mesma capela). */
export function sameCommunity(left: ChapelRef | null | undefined, right: ChapelRef | null | undefined) {
  return (left?.id ?? null) === (right?.id ?? null)
}
