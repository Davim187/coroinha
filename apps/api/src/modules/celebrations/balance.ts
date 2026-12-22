import type { LiturgicalRole } from '@coroinha/contracts'
import { addDays, dateOnly, frequencyWarning, overlaps, type ServingHistory } from '../../domain/index.js'
import { loadSettings } from '../../lib/settings.js'
import type { CelebrationRecord, Db } from './service.js'

export type ScaleWarning = { kind: 'conflict' | 'balance'; message: string }
export type BalanceContext = Awaited<ReturnType<typeof balanceContext>>

/** O que a coordenação precisa saber para dividir bem as funções em torno de uma celebração. */
export async function balanceContext(prisma: Db, celebration: CelebrationRecord) {
  const settings = await loadSettings(prisma)
  const since = addDays(celebration.date, -settings.balanceWindowDays)
  const [served, active, sameDay] = await Promise.all([
    prisma.scaleAssignment.findMany({
      where: { celebration: { date: { gte: since, lte: celebration.date } } },
      select: { coroinhaId: true, role: true, celebration: { select: { date: true } } },
    }),
    prisma.coroinha.findMany({
      where: { status: 'ACTIVE', archivedAt: null },
      select: { id: true, fullName: true, chapelId: true },
      orderBy: { fullName: 'asc' },
    }),
    prisma.scaleAssignment.findMany({
      where: { celebration: { date: celebration.date, id: { not: celebration.id } } },
      include: { celebration: { select: { title: true, time: true } } },
    }),
  ])
  const counts = new Map(active.map((person) => [person.id, 0]))
  const roleCounts = new Map<string, number>()
  const lastServed = new Map<string, string>()
  for (const row of served) {
    counts.set(row.coroinhaId, (counts.get(row.coroinhaId) ?? 0) + 1)
    const roleKey = `${row.coroinhaId}:${row.role}`
    roleCounts.set(roleKey, (roleCounts.get(roleKey) ?? 0) + 1)
    const date = dateOnly(row.celebration.date)
    if (date > (lastServed.get(row.coroinhaId) ?? '')) lastServed.set(row.coroinhaId, date)
  }
  const historyOf = (coroinhaId: string, role: LiturgicalRole): ServingHistory => ({
    total: counts.get(coroinhaId) ?? 0,
    inRole: roleCounts.get(`${coroinhaId}:${role}`) ?? 0,
    lastServed: lastServed.get(coroinhaId) ?? null,
  })
  // Quem serviu demais se mede entre os colegas da mesma comunidade (Matriz ou capela).
  const communityOf = new Map(active.map((person) => [person.id, person.chapelId]))
  return { duration: settings.celebrationDurationMinutes, counts, active, communityOf, sameDay, historyOf }
}

export function warningsFor(coroinhaId: string, projected: number, celebration: CelebrationRecord, context: BalanceContext) {
  const warnings: ScaleWarning[] = []
  for (const other of context.sameDay) {
    if (other.coroinhaId !== coroinhaId) continue
    if (overlaps(celebration.time, other.celebration.time, context.duration)) {
      warnings.push({ kind: 'conflict', message: `Conflito de horário com ${other.celebration.title} às ${other.celebration.time}.` })
    }
  }
  const community = context.communityOf.get(coroinhaId)
  const group =
    community === undefined
      ? [...context.counts.values()]
      : [...context.counts].filter(([id]) => context.communityOf.get(id) === community).map(([, count]) => count)
  const frequency = frequencyWarning(projected, group)
  if (frequency) warnings.push({ kind: 'balance', message: frequency })
  return warnings
}
