import {
  LITURGICAL_ROLES,
  ROLE_LABELS,
  type CelebrationDetail,
  type CelebrationSummary,
  type LiturgicalRole,
  type ScaleAssignmentView,
  type ScaleStatus,
} from '@coroinha/contracts'
import type { Prisma, PrismaClient } from '@prisma/client'
import { addDays, clean, dateOnly, frequencyWarning, overlaps } from '../../domain/index.js'
import { ApiError, conflict, invalid, locked, notFound } from '../../lib/errors.js'
import { can } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import type { AuthContext } from '../../types.js'

export const celebrationInclude = {
  assignments: {
    include: { coroinha: true, attendance: true },
    orderBy: { role: 'asc' as const },
  },
} satisfies Prisma.CelebrationInclude

type CelebrationRecord = Prisma.CelebrationGetPayload<{ include: typeof celebrationInclude }>

/** Funções disponíveis, sempre na ordem litúrgica. */
export function enabledRoles(roles: readonly LiturgicalRole[]) {
  const set = new Set(roles)
  return LITURGICAL_ROLES.filter((role) => set.has(role))
}

export async function loadCelebration(prisma: PrismaClient | Prisma.TransactionClient, id: string) {
  const celebration = await prisma.celebration.findUnique({ where: { id }, include: celebrationInclude })
  if (!celebration) throw notFound('Celebração não encontrada.')
  return celebration
}

export function assertEditable(status: ScaleStatus, action = 'editá-la') {
  if (status === 'COMPLETED') throw locked(`Reabra a escala para ${action}.`)
}

type BalanceContext = Awaited<ReturnType<typeof balanceContext>>

async function balanceContext(prisma: PrismaClient, celebration: CelebrationRecord) {
  const settings = await loadSettings(prisma)
  const since = addDays(celebration.date, -settings.balanceWindowDays)
  const [grouped, active, sameDay] = await Promise.all([
    prisma.scaleAssignment.groupBy({
      by: ['coroinhaId'],
      where: { celebration: { date: { gte: since, lte: celebration.date } } },
      _count: { _all: true },
    }),
    prisma.coroinha.findMany({
      where: { status: 'ACTIVE', archivedAt: null },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    }),
    prisma.scaleAssignment.findMany({
      where: { celebration: { date: celebration.date, id: { not: celebration.id } } },
      include: { celebration: { select: { title: true, time: true } } },
    }),
  ])
  const counts = new Map(active.map((person) => [person.id, 0]))
  for (const row of grouped) counts.set(row.coroinhaId, row._count._all)
  return { duration: settings.celebrationDurationMinutes, counts, active, sameDay }
}

function warningsFor(
  coroinhaId: string,
  projected: number,
  celebration: CelebrationRecord,
  context: BalanceContext,
) {
  const warnings: string[] = []
  for (const other of context.sameDay) {
    if (other.coroinhaId !== coroinhaId) continue
    if (overlaps(celebration.time, other.celebration.time, context.duration)) {
      warnings.push(`Conflito de horário com ${other.celebration.title} às ${other.celebration.time}.`)
    }
  }
  const frequency = frequencyWarning(projected, [...context.counts.values()])
  if (frequency) warnings.push(frequency)
  return warnings
}

function present(celebration: CelebrationRecord, context: BalanceContext): CelebrationDetail {
  const enabled = new Set(celebration.enabledRoles)
  const assignments: ScaleAssignmentView[] = celebration.assignments
    .filter((assignment) => enabled.has(assignment.role))
    .map((assignment) => ({
      id: assignment.id,
      role: assignment.role,
      coroinhaId: assignment.coroinhaId,
      coroinhaName: assignment.coroinha.fullName,
      overrideReason: assignment.overrideReason,
      warnings: warningsFor(
        assignment.coroinhaId,
        context.counts.get(assignment.coroinhaId) ?? 0,
        celebration,
        context,
      ),
      attendance: assignment.attendance?.status ?? null,
    }))
  const balanceAlerts = [
    ...new Set(assignments.flatMap((item) => item.warnings.filter((warning) => warning.includes('janela recente')))),
  ]
  return {
    ...summaryOf(celebration),
    notes: celebration.notes,
    roles: LITURGICAL_ROLES.map((role) => ({ role, enabled: enabled.has(role) })),
    assignments,
    balanceAlerts,
  }
}

export async function getCelebration(prisma: PrismaClient, id: string) {
  const celebration = await loadCelebration(prisma, id)
  return present(celebration, await balanceContext(prisma, celebration))
}

export function summaryOf(celebration: {
  id: string
  title: string
  date: Date
  time: string
  location: string | null
  status: ScaleStatus
  enabledRoles: LiturgicalRole[]
  assignments: { role: LiturgicalRole }[]
}): CelebrationSummary {
  const enabled = new Set(celebration.enabledRoles)
  return {
    id: celebration.id,
    title: celebration.title,
    date: dateOnly(celebration.date),
    time: celebration.time,
    location: celebration.location,
    status: celebration.status,
    requiredRoles: enabled.size,
    filledRoles: celebration.assignments.filter((item) => enabled.has(item.role)).length,
  }
}

type AssignmentInput = { role: LiturgicalRole; coroinhaId: string; overrideReason?: string | null }

function validateAssignments(items: AssignmentInput[], enabled: Set<LiturgicalRole>, auth: AuthContext) {
  const roles = new Set<LiturgicalRole>()
  const people = new Map<string, number>()
  for (const item of items) {
    if (!enabled.has(item.role)) throw invalid(`${ROLE_LABELS[item.role]} não está disponível nesta celebração.`)
    if (roles.has(item.role)) throw invalid('Há uma função repetida na escala.')
    roles.add(item.role)
    people.set(item.coroinhaId, (people.get(item.coroinhaId) ?? 0) + 1)
  }
  const seen = new Map<string, number>()
  for (const item of items) {
    const count = (seen.get(item.coroinhaId) ?? 0) + 1
    seen.set(item.coroinhaId, count)
    if (count < 2) continue
    if (!can(auth, 'scales.override')) {
      throw new ApiError(403, 'OVERRIDE', 'O mesmo coroinha não pode ocupar duas funções na mesma celebração.')
    }
    if (!item.overrideReason || item.overrideReason.trim().length < 10) {
      throw invalid('Para repetir um coroinha, informe uma justificativa com pelo menos 10 caracteres.')
    }
  }
  return people
}

export async function saveAssignments(
  prisma: PrismaClient,
  celebrationId: string,
  items: AssignmentInput[],
  auth: AuthContext,
) {
  const current = await loadCelebration(prisma, celebrationId)
  assertEditable(current.status, 'alterar as funções')
  const people = validateAssignments(items, new Set(current.enabledRoles), auth)
  const isRepeated = (coroinhaId: string) => (people.get(coroinhaId) ?? 0) > 1
  const sameSlot = (left: AssignmentInput, right: { role: LiturgicalRole; coroinhaId: string }) =>
    left.role === right.role && left.coroinhaId === right.coroinhaId

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Celebration" WHERE id = ${current.id} FOR UPDATE`
    const found = await tx.coroinha.findMany({ where: { id: { in: [...people.keys()] } } })
    if (found.length !== people.size) throw notFound('Um dos coroinhas selecionados não foi encontrado.')
    for (const person of found) {
      if (person.archivedAt) throw conflict(`${person.fullName} está arquivado e não pode ser escalado.`, 'ARCHIVED')
      if (person.status !== 'ACTIVE') throw conflict(`${person.fullName} está inativo e não pode ser escalado.`, 'INACTIVE')
    }
    const existing = await tx.scaleAssignment.findMany({
      where: { celebrationId: current.id },
      include: { attendance: true },
    })
    if (existing.some((assignment) => assignment.attendance && !items.some((item) => sameSlot(item, assignment)))) {
      throw conflict('Não é possível alterar uma função que já possui presença registrada.', 'ATTENDANCE_LOCKED')
    }
    for (const assignment of existing) {
      const kept = items.find((item) => sameSlot(item, assignment))
      if (!kept) {
        await tx.scaleAssignment.delete({ where: { id: assignment.id } })
        continue
      }
      await tx.scaleAssignment.update({
        where: { id: assignment.id },
        data: { overrideReason: isRepeated(kept.coroinhaId) ? clean(kept.overrideReason) : null },
      })
    }
    const fresh = items.filter((item) => !existing.some((assignment) => sameSlot(item, assignment)))
    if (fresh.length) {
      await tx.scaleAssignment.createMany({
        data: fresh.map((item) => ({
          celebrationId: current.id,
          role: item.role,
          coroinhaId: item.coroinhaId,
          overrideReason: isRepeated(item.coroinhaId) ? clean(item.overrideReason) : null,
        })),
      })
    }
  })

  return getCelebration(prisma, celebrationId)
}

/** Propõe coroinhas para as funções vazias, priorizando quem serviu menos na janela. */
export async function suggest(prisma: PrismaClient, celebrationId: string) {
  const celebration = await loadCelebration(prisma, celebrationId)
  const context = await balanceContext(prisma, celebration)
  const used = new Set(celebration.assignments.map((item) => item.coroinhaId))
  const filled = new Set(celebration.assignments.map((item) => item.role))
  const proposals: {
    role: LiturgicalRole
    coroinhaId: string
    coroinhaName: string
    recentCount: number
    warnings: string[]
  }[] = []

  for (const role of enabledRoles(celebration.enabledRoles)) {
    if (filled.has(role)) continue
    const ranked = context.active
      .filter((person) => !used.has(person.id))
      .map((person) => {
        const recentCount = (context.counts.get(person.id) ?? 0) + 1
        return { person, recentCount, warnings: warningsFor(person.id, recentCount, celebration, context) }
      })
      .sort(
        (left, right) =>
          left.recentCount - right.recentCount || left.person.fullName.localeCompare(right.person.fullName, 'pt-BR'),
      )
    const chosen = ranked.find((item) => !item.warnings.some((warning) => warning.startsWith('Conflito'))) ?? ranked[0]
    if (!chosen) continue
    used.add(chosen.person.id)
    context.counts.set(chosen.person.id, chosen.recentCount)
    proposals.push({
      role,
      coroinhaId: chosen.person.id,
      coroinhaName: chosen.person.fullName,
      recentCount: chosen.recentCount,
      warnings: chosen.warnings,
    })
  }
  return { proposals }
}
