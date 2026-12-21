export function minutesOf(time: string) {
  const [hours, mins] = time.split(':')
  return Number(hours) * 60 + Number(mins)
}

export function overlaps(startA: string, startB: string, duration: number) {
  const a = minutesOf(startA)
  const b = minutesOf(startB)
  return a < b + duration && b < a + duration
}

export function frequencyWarning(projectedCount: number, counts: number[]) {
  if (projectedCount < 3 || counts.length === 0) return null
  const sorted = [...counts].sort((left, right) => left - right)
  const mid = sorted[Math.floor(sorted.length / 2)] ?? 0
  if (projectedCount >= mid + 2) {
    return `Este coroinha já aparece em ${projectedCount} escalas na janela recente, acima da distribuição do grupo.`
  }
  return null
}

export type ServingHistory = {
  /** Funções assumidas na janela de equilíbrio. */
  total: number
  /** Quantas dessas foram na função que está vaga. */
  inRole: number
  /** Última vez que serviu na janela (AAAA-MM-DD). */
  lastServed: string | null
}

/**
 * Ordem de quem deve servir: menos funções na janela, depois quem menos fez aquela função
 * (para haver rodízio) e, por fim, quem está há mais tempo sem servir.
 */
export function compareServing(left: ServingHistory, right: ServingHistory) {
  return (
    left.total - right.total ||
    left.inRole - right.inRole ||
    (left.lastServed ?? '').localeCompare(right.lastServed ?? '')
  )
}
