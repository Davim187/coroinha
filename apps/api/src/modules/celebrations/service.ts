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
import { clean, dateOnly } from '../../domain/index.js'
import { chapelSelect } from '../../lib/community.js'
import { ApiError, conflict, invalid, locked, notFound } from '../../lib/errors.js'
import { can } from '../../lib/route.js'
import type { AuthContext } from '../../types.js'
import { balanceContext, warningsFor, type BalanceContext } from './balance.js'

export type Db = PrismaClient | Prisma.TransactionClient

export const celebrationInclude = {
  chapel: chapelSelect,
  assignments: {
    include: { coroinha: { include: { chapel: chapelSelect } }, attendance: true },
    orderBy: { role: 'asc' as const },
  },
} satisfies Prisma.CelebrationInclude

/** O mínimo que uma lista de celebrações precisa para montar o resumo de cada uma. */
export const summaryInclude = {
  chapel: chapelSelect,
  assignments: { select: { role: true } },
} satisfies Prisma.CelebrationInclude

export type CelebrationRecord = Prisma.CelebrationGetPayload<{ include: typeof celebrationInclude }>

/** Funções disponíveis, sempre na ordem litúrgica. */
export function enabledRoles(roles: readonly LiturgicalRole[]) {
  const set = new Set(roles)
  return LITURGICAL_ROLES.filter((role) => set.has(role))
}

export async function loadCelebration(prisma: Db, id: string) {
  const celebration = await prisma.celebration.findUnique({ where: { id }, include: celebrationInclude })
  if (!celebration) throw notFound('Celebração não encontrada.')
  return celebration
}

export function assertEditable(status: ScaleStatus, action = 'editá-la') {
  if (status === 'COMPLETED') throw locked(`Reabra a escala para ${action}.`)
}

function present(celebration: CelebrationRecord, context: BalanceContext): CelebrationDetail {
  const enabled = new Set(celebration.enabledRoles)
  const rows = celebration.assignments
    .filter((assignment) => enabled.has(assignment.role))
    .map((assignment) => ({
      id: assignment.id,
      role: assignment.role,
      coroinhaId: assignment.coroinhaId,
      coroinhaName: assignment.coroinha.fullName,
      coroinhaChapel: assignment.coroinha.chapel,
      overrideReason: assignment.overrideReason,
      warnings: warningsFor(assignment.coroinhaId, context.counts.get(assignment.coroinhaId) ?? 0, celebration, context),
      attendance: assignment.attendance?.status ?? null,
    }))
  const assignments: ScaleAssignmentView[] = rows.map((row) => ({ ...row, warnings: row.warnings.map((warning) => warning.message) }))
  const balanceAlerts = [
    ...new Set(rows.flatMap((row) => row.warnings.filter((warning) => warning.kind === 'balance').map((warning) => warning.message))),
  ]
  return {
    ...summaryOf(celebration),
    notes: celebration.notes,
    roles: LITURGICAL_ROLES.map((role) => ({ role, enabled: enabled.has(role) })),
    assignments,
    balanceAlerts,
  }
}

export async function getCelebration(prisma: Db, id: string) {
  const celebration = await loadCelebration(prisma, id)
  return present(celebration, await balanceContext(prisma, celebration))
}

export function summaryOf(celebration: {
  id: string
  title: string
  date: Date
  time: string
  location: string | null
  chapel: { id: string; name: string } | null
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
    chapel: celebration.chapel,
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
