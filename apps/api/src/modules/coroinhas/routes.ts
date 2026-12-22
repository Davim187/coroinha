import type { CoroinhaDetail, CoroinhaSummary } from '@coroinha/contracts'
import { coroinhaBodySchema, listQuerySchema, type CoroinhaBody } from '@coroinha/validators'
import type { Coroinha, Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { asDateOrNull, clean, dateOnly, dateOrNull, money, todayInBrazil } from '../../domain/index.js'
import Decimal from 'decimal.js'
import { formatRanges } from '@coroinha/contracts'
import { chapelSelect, checkedChapel, communityWhere } from '../../lib/community.js'
import { conflict, invalid, notFound } from '../../lib/errors.js'
import { paging } from '../../lib/http.js'
import { guard } from '../../lib/route.js'

type Row = Coroinha & { chapel: { id: string; name: string } | null }

const withChapel = { chapel: chapelSelect } satisfies Prisma.CoroinhaInclude

function summary(row: Row): CoroinhaSummary {
  return {
    id: row.id,
    fullName: row.fullName,
    chapel: row.chapel,
    birthDate: dateOrNull(row.birthDate),
    phone: row.phone,
    guardianName: row.guardianName,
    guardianPhone: row.guardianPhone,
    joinedAt: dateOrNull(row.joinedAt),
    status: row.status,
    archivedAt: row.archivedAt?.toISOString() ?? null,
  }
}

function dataFrom(body: CoroinhaBody, chapelId: string | null | undefined) {
  return {
    chapelId,
    fullName: body.fullName.trim(),
    birthDate: asDateOrNull(body.birthDate),
    phone: clean(body.phone),
    guardianName: clean(body.guardianName),
    guardianPhone: clean(body.guardianPhone),
    joinedAt: asDateOrNull(body.joinedAt),
    notes: clean(body.notes),
    status: body.status,
  }
}

async function load(prisma: PrismaClient, id: string) {
  const row = await prisma.coroinha.findUnique({ where: { id }, include: withChapel })
  if (!row) throw notFound('Coroinha não encontrado.')
  return row
}

/** Impede dois cadastros ativos com o mesmo nome e data de nascimento (ou o mesmo nome, sem data). */
async function assertUnique(prisma: PrismaClient, fullName: string, birthDate: Date | null, exceptId?: string) {
  const duplicate = await prisma.coroinha.findFirst({
    where: {
      id: exceptId ? { not: exceptId } : undefined,
      fullName: { equals: fullName.trim(), mode: 'insensitive' },
      birthDate,
      archivedAt: null,
    },
  })
  if (duplicate) throw conflict('Já existe um coroinha com este nome e data de nascimento.')
}

function assertBirthDate(body: CoroinhaBody) {
  if (body.birthDate && body.birthDate > todayInBrazil()) throw invalid('A data de nascimento não pode ser futura.')
}

export async function coroinhaRoutes(app: FastifyInstance) {
  app.get(
    '/api/coroinhas',
    guard('coroinhas.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const where: Prisma.CoroinhaWhereInput = communityWhere(input.community)
      if (input.q) where.fullName = { contains: input.q, mode: 'insensitive' }
      if (input.status === 'ACTIVE' || input.status === 'INACTIVE') where.status = input.status
      if (input.archived === 'true') where.archivedAt = { not: null }
      else if (input.archived !== 'all') where.archivedAt = null
      const { page, pageSize, skip, take } = paging(input)
      const [total, rows] = await Promise.all([
        prisma.coroinha.count({ where }),
        prisma.coroinha.findMany({ where, include: withChapel, orderBy: { fullName: 'asc' }, skip, take }),
      ])
      return { items: rows.map(summary), page, pageSize, total }
    }),
  )

  app.post(
    '/api/coroinhas',
    guard('coroinhas.write', async ({ prisma, body, audit }) => {
      const input = body(coroinhaBodySchema)
      assertBirthDate(input)
      await assertUnique(prisma, input.fullName, asDateOrNull(input.birthDate))
      const chapelId = await checkedChapel(prisma, input.chapelId)
      const created = await prisma.coroinha.create({ data: dataFrom(input, chapelId ?? null), include: withChapel })
      await audit({ action: 'coroinha.create', entity: 'Coroinha', entityId: created.id })
      return summary(created)
    }),
  )

  app.get(
    '/api/coroinhas/:id',
    guard<{ id: string }>('coroinhas.read', async ({ prisma, params }) => {
      const row = await load(prisma, params.id)
      const [assignments, participants, blocks] = await Promise.all([
        prisma.scaleAssignment.findMany({
          where: { coroinhaId: row.id },
          include: { attendance: true, celebration: true },
          orderBy: { celebration: { date: 'desc' } },
        }),
        prisma.fundraisingParticipant.findMany({
          where: { coroinhaId: row.id },
          include: { campaign: true },
          orderBy: { campaign: { startsAt: 'desc' } },
        }),
        prisma.raffleParticipant.findMany({
          where: { coroinhaId: row.id },
          include: { campaign: true, ranges: { orderBy: { startNumber: 'asc' } } },
          orderBy: { createdAt: 'desc' },
        }),
      ])
      const detail: CoroinhaDetail = {
        ...summary(row),
        notes: row.notes,
        history: {
          scales: assignments.map((item) => ({
            celebrationId: item.celebrationId,
            title: item.celebration.title,
            date: dateOnly(item.celebration.date),
            time: item.celebration.time,
            role: item.role,
            status: item.celebration.status,
          })),
          attendance: assignments.flatMap((item) =>
            item.attendance
              ? [
                  {
                    celebrationId: item.celebrationId,
                    title: item.celebration.title,
                    date: dateOnly(item.celebration.date),
                    status: item.attendance.status,
                  },
                ]
              : [],
          ),
          fundraising: participants.map((item) => ({
            campaignId: item.campaignId,
            name: item.campaign.name,
            date: dateOnly(item.campaign.startsAt),
            status: item.campaign.status,
          })),
          raffles: blocks.map((item) => {
            const ranges = item.ranges.map((range) => ({ start: range.startNumber, end: range.endNumber }))
            return {
              campaignId: item.campaignId,
              campaignName: item.campaign.name,
              ranges: formatRanges(ranges),
              quantity: ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0),
              settled: item.settled,
              lost: item.lost,
              amountTotal: money(new Decimal(item.amountPix.toString()).plus(item.amountCash.toString())),
            }
          }),
        },
      }
      return detail
    }),
  )

  app.patch(
    '/api/coroinhas/:id',
    guard<{ id: string }>('coroinhas.write', async ({ prisma, params, body, audit }) => {
      const input = body(coroinhaBodySchema)
      const current = await load(prisma, params.id)
      if (current.archivedAt) throw conflict('Restaure o cadastro antes de editá-lo.', 'ARCHIVED')
      assertBirthDate(input)
      await assertUnique(prisma, input.fullName, asDateOrNull(input.birthDate), current.id)
      const chapelId = await checkedChapel(prisma, input.chapelId)
      const updated = await prisma.coroinha.update({ where: { id: current.id }, data: dataFrom(input, chapelId), include: withChapel })
      await audit({ action: 'coroinha.update', entity: 'Coroinha', entityId: updated.id })
      return summary(updated)
    }),
  )

  app.post(
    '/api/coroinhas/:id/archive',
    guard<{ id: string }>('coroinhas.write', async ({ prisma, params, audit }) => {
      const current = await load(prisma, params.id)
      const updated = await prisma.coroinha.update({
        where: { id: current.id },
        data: { status: 'INACTIVE', archivedAt: new Date() },
        include: withChapel,
      })
      await audit({ action: 'coroinha.archive', entity: 'Coroinha', entityId: updated.id })
      return summary(updated)
    }),
  )

  app.post(
    '/api/coroinhas/:id/restore',
    guard<{ id: string }>('coroinhas.write', async ({ prisma, params, audit }) => {
      const current = await load(prisma, params.id)
      const duplicate = await prisma.coroinha.findFirst({
        where: {
          id: { not: current.id },
          fullName: { equals: current.fullName, mode: 'insensitive' },
          birthDate: current.birthDate,
          archivedAt: null,
        },
      })
      if (duplicate) throw conflict('Já existe um coroinha ativo com este nome e data de nascimento.')
      const updated = await prisma.coroinha.update({
        where: { id: current.id },
        data: { status: 'ACTIVE', archivedAt: null },
        include: withChapel,
      })
      await audit({ action: 'coroinha.restore', entity: 'Coroinha', entityId: updated.id })
      return summary(updated)
    }),
  )
}
