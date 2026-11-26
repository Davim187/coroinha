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
