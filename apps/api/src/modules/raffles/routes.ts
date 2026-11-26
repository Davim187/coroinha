import { BOOK_STATUS_LABELS, formatRanges, RAFFLE_STATUS_LABELS } from '@coroinha/contracts'
import {
  listQuerySchema,
  raffleBodySchema,
  raffleBookSchema,
  raffleBooksSchema,
  raffleParticipantSchema,
  type RaffleBody,
  type RaffleParticipantBody,
} from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { asDate, assertRanges, bookBounds, clean, normalizeMoney } from '../../domain/index.js'
import { conflict, invalid, notFound, rule } from '../../lib/errors.js'
import { csv, paginate, sendCsv, sendPdf } from '../../lib/http.js'
import { formatDateBr, pdfHeading, renderPdf } from '../../lib/pdf.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { assertOpen, listItem, loadCampaign, participantSnapshot, presentCampaign, raffleInclude, rangesOf } from './service.js'

type Id = { id: string }

function optionalDate(value: string | null | undefined) {
  return typeof value === 'string' ? asDate(value) : null
}

function campaignData(body: RaffleBody) {
  const unitPrice = normalizeMoney(body.unitPrice)
  if (Number(unitPrice) <= 0) throw invalid('O valor da cartela deve ser maior que zero.')
  return {
    name: body.name.trim(),
    description: clean(body.description),
    prize: body.prize.trim(),
    unitPrice,
    blockSize: body.blockSize,
    treasurerName: clean(body.treasurerName),
    startsAt: optionalDate(body.startsAt),
    endsAt: optionalDate(body.endsAt),
    drawAt: optionalDate(body.drawAt),
    goalAmount: typeof body.goalAmount === 'string' ? normalizeMoney(body.goalAmount) : null,
    notes: clean(body.notes),
    status: body.status,
  }
}

function lockCampaign(tx: Prisma.TransactionClient, id: string) {
  return tx.$queryRaw`SELECT id FROM "RaffleCampaign" WHERE id = ${id} FOR UPDATE`
}

async function participantData(prisma: PrismaClient | Prisma.TransactionClient, campaignId: string, body: RaffleParticipantBody) {
  let name = body.name.trim()
  if (body.coroinhaId) {
    const person = await prisma.coroinha.findUnique({ where: { id: body.coroinhaId } })
    if (!person) throw invalid('Coroinha não encontrado.')
    name = person.fullName
  }
  const lost = body.lost
  return {
    campaignId,
    coroinhaId: body.coroinhaId || null,
    name,
    dueDate: optionalDate(body.dueDate),
    settled: body.settled || lost,
    lost,
    amountPix: normalizeMoney(body.amountPix),
    amountCash: normalizeMoney(body.amountCash),
    notes: clean(body.notes),
  }
}

/** Confere as faixas contra os blocos e as cartelas dos outros participantes. */
async function checkRanges(tx: Prisma.TransactionClient, campaignId: string, body: RaffleParticipantBody, exceptId?: string) {
  const campaign = await loadCampaign(tx, campaignId)
  rule(() =>
    assertRanges(
      body.ranges,
      campaign.books,
      campaign.participants.filter((person) => person.id !== exceptId).map((person) => ({ name: person.name, ranges: rangesOf(person) })),
    ),
  )
  if (body.coroinhaId && campaign.participants.some((person) => person.coroinhaId === body.coroinhaId && person.id !== exceptId)) {
    throw conflict('Este coroinha já está nesta rifa. Edite a linha dele.')
  }
}

export async function raffleRoutes(app: FastifyInstance) {
  app.get(
    '/api/raffles',
    guard('raffles.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const where: Prisma.RaffleCampaignWhereInput = {}
      if (input.q) where.name = { contains: input.q, mode: 'insensitive' }
      if (input.status === 'DRAFT' || input.status === 'ACTIVE' || input.status === 'CLOSED') where.status = input.status
      const rows = await prisma.raffleCampaign.findMany({ where, include: raffleInclude, orderBy: { createdAt: 'desc' } })
      return paginate(rows.map(listItem), input)
    }),
  )

  app.post(
    '/api/raffles',
    guard('raffles.write', async ({ prisma, body, audit }) => {
      const created = await prisma.raffleCampaign.create({ data: campaignData(body(raffleBodySchema)) })
      await audit({ action: 'raffle.create', entity: 'RaffleCampaign', entityId: created.id })
      return presentCampaign(prisma, created.id)
    }),
  )

  app.get('/api/raffles/:id', guard<Id>('raffles.read', ({ prisma, params }) => presentCampaign(prisma, params.id)))

  app.patch(
    '/api/raffles/:id',
    guard<Id>('raffles.write', async ({ prisma, params, body, audit }) => {
      const input = body(raffleBodySchema)
      const current = await loadCampaign(prisma, params.id)
      if (current.books.length && input.blockSize !== current.blockSize) {
        throw invalid('Não dá para mudar o tamanho do bloco depois que os blocos foram cadastrados.')
      }
      await prisma.raffleCampaign.update({ where: { id: current.id }, data: campaignData(input) })
      await audit({ action: 'raffle.update', entity: 'RaffleCampaign', entityId: current.id })
      return presentCampaign(prisma, current.id)
    }),
  )

  app.delete(
    '/api/raffles/:id',
    guard<Id>('raffles.write', async ({ prisma, params, audit }) => {
      const current = await loadCampaign(prisma, params.id)
      await prisma.raffleCampaign.delete({ where: { id: current.id } })
      await audit({ action: 'raffle.delete', entity: 'RaffleCampaign', entityId: current.id })
      return { ok: true }
    }),
  )

  app.post(
    '/api/raffles/:id/books',
    guard<Id>('raffles.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(raffleBooksSchema)
      const campaign = await loadCampaign(prisma, params.id)
      assertOpen(campaign)
      const existing = new Set(campaign.books.map((book) => book.number))
      const fresh = [...new Set(input.numbers)].filter((number) => !existing.has(number))
      if (!fresh.length) throw conflict('Esses blocos já estão na rifa.')
      await prisma.$transaction([
        prisma.raffleBook.createMany({
          data: fresh.map((number) => ({ campaignId: campaign.id, number, ...bookBounds(number, campaign.blockSize) })),
        }),
        prisma.raffleEvent.create({
          data: { campaignId: campaign.id, subject: 'Blocos', userId: auth.id, action: 'Blocos cadastrados', note: fresh.join(', ') },
        }),
      ])
      await audit({ action: 'raffle.books', entity: 'RaffleCampaign', entityId: campaign.id })
      return presentCampaign(prisma, campaign.id)
    }),
  )

  app.patch(
    '/api/raffles/:id/books/:bookId',
    guard<{ id: string; bookId: string }>('raffles.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(raffleBookSchema)
      const book = await prisma.raffleBook.findFirst({ where: { id: params.bookId, campaignId: params.id } })
      if (!book) throw notFound('Bloco não encontrado.')
      await prisma.$transaction([
        prisma.raffleBook.update({
          where: { id: book.id },
          data: {
            delivered: input.delivered,
            deliveredAt: input.delivered ? optionalDate(input.deliveredAt) : null,
            deliveredNote: clean(input.deliveredNote),
          },
        }),
        prisma.raffleEvent.create({
          data: {
            campaignId: params.id,
            subject: `Bloco ${book.number}`,
            userId: auth.id,
            action: input.delivered ? 'Entregue ao tesoureiro' : 'Entrega desfeita',
            before: { delivered: book.delivered },
            after: { delivered: input.delivered, deliveredAt: input.deliveredAt ?? null },
            note: clean(input.deliveredNote),
          },
        }),
      ])
      await audit({ action: 'raffle.book', entity: 'RaffleBook', entityId: book.id })
      return presentCampaign(prisma, params.id)
    }),
  )

  app.delete(
    '/api/raffles/:id/books/:bookId',
    guard<{ id: string; bookId: string }>('raffles.write', async ({ prisma, params, audit }) => {
      const campaign = await loadCampaign(prisma, params.id)
      const book = campaign.books.find((item) => item.id === params.bookId)
      if (!book) throw notFound('Bloco não encontrado.')
      const used = campaign.participants.some((person) =>
        person.ranges.some((range) => range.startNumber <= book.lastNumber && book.firstNumber <= range.endNumber),
      )
      if (used) throw conflict(`O bloco ${book.number} tem cartelas com coroinhas. Tire as cartelas antes de remover.`)
      await prisma.raffleBook.delete({ where: { id: book.id } })
      await audit({ action: 'raffle.books', entity: 'RaffleCampaign', entityId: campaign.id })
      return presentCampaign(prisma, campaign.id)
    }),
  )

  app.post(
    '/api/raffles/:id/participants',
    guard<Id>('raffles.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(raffleParticipantSchema)
      const campaign = await loadCampaign(prisma, params.id)
      assertOpen(campaign)
      await prisma.$transaction(async (tx) => {
        await lockCampaign(tx, campaign.id)
        await checkRanges(tx, campaign.id, input)
        const created = await tx.raffleParticipant.create({
          data: {
            ...(await participantData(tx, campaign.id, input)),
            ranges: { create: input.ranges.map((range) => ({ campaignId: campaign.id, startNumber: range.start, endNumber: range.end })) },
          },
          include: { ranges: true },
        })
        await tx.raffleEvent.create({
          data: { campaignId: campaign.id, subject: created.name, userId: auth.id, action: 'Incluído na rifa', after: participantSnapshot(created) },
        })
      })
      await audit({ action: 'raffle.participant', entity: 'RaffleCampaign', entityId: campaign.id })
      return presentCampaign(prisma, campaign.id)
    }),
  )

  app.patch(
    '/api/raffles/:id/participants/:participantId',
    guard<{ id: string; participantId: string }>('raffles.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(raffleParticipantSchema)
      const campaign = await loadCampaign(prisma, params.id)
      assertOpen(campaign)
      const current = campaign.participants.find((person) => person.id === params.participantId)
      if (!current) throw notFound('Participante não encontrado.')
      await prisma.$transaction(async (tx) => {
        await lockCampaign(tx, campaign.id)
        await checkRanges(tx, campaign.id, input, current.id)
        await tx.raffleRange.deleteMany({ where: { participantId: current.id } })
        const updated = await tx.raffleParticipant.update({
          where: { id: current.id },
          data: {
            ...(await participantData(tx, campaign.id, input)),
            ranges: { create: input.ranges.map((range) => ({ campaignId: campaign.id, startNumber: range.start, endNumber: range.end })) },
          },
          include: { ranges: true },
        })
        await tx.raffleEvent.create({
          data: {
            campaignId: campaign.id,
            subject: updated.name,
            userId: auth.id,
            action: 'Prestação atualizada',
            before: participantSnapshot(current),
            after: participantSnapshot(updated),
          },
        })
      })
      await audit({ action: 'raffle.participant', entity: 'RaffleParticipant', entityId: current.id })
      return presentCampaign(prisma, campaign.id)
    }),
  )

  app.delete(
    '/api/raffles/:id/participants/:participantId',
    guard<{ id: string; participantId: string }>('raffles.write', async ({ auth, prisma, params, audit }) => {
      const campaign = await loadCampaign(prisma, params.id)
      assertOpen(campaign)
      const current = campaign.participants.find((person) => person.id === params.participantId)
      if (!current) throw notFound('Participante não encontrado.')
      await prisma.$transaction([
        prisma.raffleParticipant.delete({ where: { id: current.id } }),
        prisma.raffleEvent.create({
          data: { campaignId: campaign.id, subject: current.name, userId: auth.id, action: 'Removido da rifa', before: participantSnapshot(current) },
        }),
      ])
      await audit({ action: 'raffle.participant', entity: 'RaffleCampaign', entityId: campaign.id })
      return presentCampaign(prisma, campaign.id)
    }),
  )

  app.get(
    '/api/raffles/:id/export.csv',
    guard<Id>('raffles.read', async ({ prisma, params, reply }) => {
      const campaign = await presentCampaign(prisma, params.id)
      const situation = (person: (typeof campaign.participants)[number]) =>
        !person.received ? 'Ainda não recebeu' : person.lost ? 'Perdeu a rifa' : person.settled ? 'Prestou contas' : 'Falta prestar contas'
      const content = csv(
        ['Coroinha', 'Bloco', 'Cartelas', 'Qtd.', 'Situação', 'Prestar contas até', 'Pix (R$)', 'Espécie (R$)', 'Total (R$)', 'Observações'],
        campaign.participants.map((person) => [
          person.name,
          person.books.join('/'),
          formatRanges(person.ranges),
          person.quantity,
          situation(person),
          person.dueDate,
          person.amountPix,
          person.amountCash,
          person.amountTotal,
          person.notes,
        ]),
      )
      return sendCsv(reply, `rifa-${campaign.name}.csv`, content)
    }),
  )

  app.get(
    '/api/raffles/:id/export.pdf',
    guard<Id>('raffles.read', async ({ prisma, params, reply }) => {
      const campaign = await presentCampaign(prisma, params.id)
      const settings = await loadSettings(prisma)
      const summary = campaign.summary
      const buffer = await renderPdf((doc) => {
        pdfHeading(doc, settings.parishName, 'Prestação de contas da rifa')
        doc.font('Times-Bold').fontSize(16).text(campaign.name)
        doc.moveDown(0.3)
        doc.font('Times-Roman').fontSize(12)
        doc.text(`Prêmio: ${campaign.prize} · Situação: ${RAFFLE_STATUS_LABELS[campaign.status]}`)
        doc.text(`Cartelas entregues: ${summary.ticketsDistributed} de ${summary.ticketsTotal} · R$ ${campaign.unitPrice} cada`)
        doc.text(`Coroinhas: ${summary.received} receberam, ${summary.notReceived} ainda não receberam, ${summary.settledParticipants} prestaram contas, ${summary.pendingParticipants} faltam`)
        doc.text(`Arrecadado: Pix R$ ${summary.amountPix} · Espécie R$ ${summary.amountCash} · Total R$ ${summary.amountTotal}`)
        doc.text(`Entregue${campaign.treasurerName ? ` a ${campaign.treasurerName}` : ' ao tesoureiro'}: R$ ${summary.deliveredAmount} · Em mãos: R$ ${summary.inHandAmount}`)
        doc.moveDown(0.8)
        doc.font('Times-Bold').fontSize(14).text('Blocos')
        doc.moveDown(0.3)
        doc.font('Times-Roman').fontSize(11)
        for (const book of campaign.books) {
          const pending = book.pendingRanges.length ? ` · faltam ${formatRanges(book.pendingRanges)}` : ''
          const when = book.deliveredAt ? ` em ${formatDateBr(book.deliveredAt)}` : ''
          doc.text(`Bloco ${book.number} (${formatRanges([{ start: book.firstNumber, end: book.lastNumber }])}): ${book.settled}/${book.size} prestadas, R$ ${book.expectedAmount} · ${BOOK_STATUS_LABELS[book.status]}${book.delivered ? when : ''}${pending}`)
        }
        doc.moveDown(0.8)
        doc.font('Times-Bold').fontSize(14).text('Coroinhas')
        doc.moveDown(0.3)
        doc.font('Times-Roman').fontSize(11)
        for (const person of campaign.participants) {
          const state = !person.received ? 'ainda não recebeu' : person.lost ? 'perdeu a rifa' : person.settled ? 'prestou contas' : 'falta prestar contas'
          doc.text(`${person.name} — ${person.received ? `${formatRanges(person.ranges)} (${person.quantity})` : '—'} · ${state} · Pix R$ ${person.amountPix} · Espécie R$ ${person.amountCash}`)
        }
      })
      return sendPdf(reply, `rifa-${campaign.id}.pdf`, buffer)
    }),
  )
}
