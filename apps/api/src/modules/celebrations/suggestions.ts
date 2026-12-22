import { LITURGICAL_ROLES, type FillResult, type LiturgicalRole, type RecurringResult, type ScaleProposal } from '@coroinha/contracts'
import type { FillScalesBody, RecurringCelebrationBody } from '@coroinha/validators'
import type { PrismaClient } from '@prisma/client'
import { asDate, clean, compareServing, dateOnly } from '../../domain/index.js'
import { checkedChapel } from '../../lib/community.js'
import { balanceContext, warningsFor } from './balance.js'
import { enabledRoles, loadCelebration, type Db } from './service.js'

/** Quantos nomes alternativos acompanham cada sugestão. */
const ALTERNATIVES = 6

const hasConflict = (warnings: { kind: string }[]) => warnings.some((warning) => warning.kind === 'conflict')

/**
 * Propõe coroinhas da mesma comunidade da celebração para as funções vazias, equilibrando a
 * quantidade e o rodízio de funções. Chamar alguém de outra comunidade é escolha da coordenação.
 * `current` são os nomes que estão na tela e ainda não foram salvos; sem ele, vale a escala salva.
 */
export async function suggest(
  prisma: Db,
  celebrationId: string,
  current?: { role: LiturgicalRole; coroinhaId: string }[],
): Promise<{ proposals: ScaleProposal[] }> {
  const celebration = await loadCelebration(prisma, celebrationId)
  const context = await balanceContext(prisma, celebration)
  const assignments = current ?? celebration.assignments
  const used = new Set(assignments.map((item) => item.coroinhaId))
  const filled = new Set(assignments.map((item) => item.role))
  const proposals: ScaleProposal[] = []

  for (const role of enabledRoles(celebration.enabledRoles)) {
    if (filled.has(role)) continue
    const ranked = context.active
      .filter((person) => person.chapelId === celebration.chapelId && !used.has(person.id))
      .map((person) => {
        const history = context.historyOf(person.id, role)
        const warnings = warningsFor(person.id, history.total + 1, celebration, context)
        return { person, history, warnings, conflict: hasConflict(warnings) }
      })
      .sort(
        (left, right) =>
          Number(left.conflict) - Number(right.conflict) ||
          compareServing(left.history, right.history) ||
          left.person.fullName.localeCompare(right.person.fullName, 'pt-BR'),
      )
    const chosen = ranked[0]
    if (!chosen) continue
    used.add(chosen.person.id)
    context.counts.set(chosen.person.id, chosen.history.total + 1)
    proposals.push({
      role,
      coroinhaId: chosen.person.id,
      coroinhaName: chosen.person.fullName,
      recentCount: chosen.history.total,
      conflict: chosen.conflict,
      warnings: chosen.warnings.map((warning) => warning.message),
      alternatives: ranked.slice(1, ALTERNATIVES + 1).map((item) => ({
        coroinhaId: item.person.id,
        coroinhaName: item.person.fullName,
        recentCount: item.history.total,
        conflict: item.conflict,
      })),
    })
  }
  return { proposals }
}

/** Grava as sugestões sem conflito de horário numa escala. Devolve quantas vagas preencheu. */
async function fillOne(prisma: Db, celebrationId: string) {
  const { proposals } = await suggest(prisma, celebrationId)
  const usable = proposals.filter((item) => !item.conflict)
  if (usable.length) {
    await prisma.scaleAssignment.createMany({
      data: usable.map((item) => ({ celebrationId, role: item.role, coroinhaId: item.coroinhaId })),
    })
  }
  return usable.length
}

/** Preenche as vagas das escalas em preparação do período, da mais próxima para a mais distante. */
export async function fillVacancies(prisma: PrismaClient, input: FillScalesBody): Promise<FillResult> {
  return prisma.$transaction(
    async (tx) => {
      const drafts = await tx.celebration.findMany({
        where: { status: 'DRAFT', date: { gte: asDate(input.from), lte: asDate(input.to) } },
        include: { assignments: { select: { role: true } } },
        orderBy: [{ date: 'asc' }, { time: 'asc' }],
      })
      const result: FillResult = { scales: 0, filled: 0, remaining: 0 }
      for (const draft of drafts) {
        const taken = new Set(draft.assignments.map((item) => item.role))
        const vacancies = enabledRoles(draft.enabledRoles).filter((role) => !taken.has(role)).length
        if (!vacancies) continue
        const filled = await fillOne(tx, draft.id)
        if (filled) result.scales += 1
        result.filled += filled
        result.remaining += vacancies - filled
      }
      return result
    },
    { timeout: 60_000 },
  )
}

/** Cria a mesma celebração em várias datas, pulando as que já existem no mesmo dia e horário. */
export async function createRecurring(prisma: PrismaClient, input: RecurringCelebrationBody): Promise<RecurringResult> {
  const title = input.title.trim()
  const dates = [...new Set(input.dates)].sort()
  return prisma.$transaction(
    async (tx) => {
      const chapelId = (await checkedChapel(tx, input.chapelId)) ?? null
      // A mesma missa no mesmo horário pode acontecer na Matriz e numa capela: só repete se for da mesma comunidade.
      const existing = await tx.celebration.findMany({
        where: { title: { equals: title, mode: 'insensitive' }, time: input.time, chapelId, date: { in: dates.map(asDate) } },
        select: { date: true },
      })
      const taken = new Set(existing.map((item) => dateOnly(item.date)))
      const result: RecurringResult = { created: 0, skipped: dates.filter((date) => taken.has(date)), filled: 0 }
      for (const date of dates) {
        if (taken.has(date)) continue
        const created = await tx.celebration.create({
          data: {
            title,
            date: asDate(date),
            time: input.time,
            location: clean(input.location),
            chapelId,
            notes: clean(input.notes),
            enabledRoles: [...LITURGICAL_ROLES],
          },
        })
        result.created += 1
        if (input.fill) result.filled += await fillOne(tx, created.id)
      }
      return result
    },
    { timeout: 60_000 },
  )
}
