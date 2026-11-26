import {
  FUNDRAISING_STATUS_LABELS,
  TRANSACTION_LABELS,
  type FundraisingDetail,
  type FundraisingListItem,
} from '@coroinha/contracts'
import {
  fundraisingBodySchema,
  listQuerySchema,
  participantSchema,
  transactionSchema,
  type FundraisingBody,
} from '@coroinha/validators'
import type { FinancialTransaction, Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { asDate, clean, dateOnly, money, normalizeMoney, summarizeFundraising } from '../../domain/index.js'
import { conflict, invalid, locked, notFound } from '../../lib/errors.js'
import { csv, paginate, sendCsv, sendPdf } from '../../lib/http.js'
import { formatDateBr, pdfHeading, renderPdf } from '../../lib/pdf.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'

type Id = { id: string }

const include = {
  participants: { include: { coroinha: true }, orderBy: { createdAt: 'asc' as const } },
  transactions: {
    include: { coroinha: true, recordedBy: true, revisions: { include: { user: true }, orderBy: { createdAt: 'desc' as const } } },
    orderBy: [{ date: 'desc' as const }, { createdAt: 'desc' as const }],
  },
} satisfies Prisma.FundraisingCampaignInclude

type CampaignRecord = Prisma.FundraisingCampaignGetPayload<{ include: typeof include }>

function listItem(campaign: CampaignRecord): FundraisingListItem {
  return {
    id: campaign.id,
    name: campaign.name,
    category: campaign.category,
    status: campaign.status,
    startsAt: dateOnly(campaign.startsAt),
    endsAt: campaign.endsAt ? dateOnly(campaign.endsAt) : null,
    totals: summarizeFundraising(
      campaign.transactions.map((item) => ({ type: item.type, amount: item.amount.toString() })),
      campaign.goalAmount?.toString() ?? null,
      campaign.participants.length,
    ),
  }
}

function present(campaign: CampaignRecord): FundraisingDetail {
  return {
    ...listItem(campaign),
    description: campaign.description,
    notes: campaign.notes,
    participants: campaign.participants.map((item) => ({
      id: item.id,
      coroinhaId: item.coroinhaId,
      coroinhaName: item.coroinha.fullName,
      note: item.note,
    })),
    transactions: campaign.transactions.map((item) => ({
      id: item.id,
      type: item.type,
      amount: money(item.amount.toString()),
      date: dateOnly(item.date),
      description: item.description,
      coroinhaId: item.coroinhaId,
      coroinhaName: item.coroinha?.fullName ?? null,
      recordedBy: item.recordedBy.name,
      createdAt: item.createdAt.toISOString(),
    })),
    revisions: campaign.transactions.flatMap((item) =>
      item.revisions.map((revision) => ({
        id: revision.id,
        transactionId: revision.transactionId,
        note: revision.note,
        createdAt: revision.createdAt.toISOString(),
        userName: revision.user.name,
      })),
    ),
  }
}

async function load(prisma: PrismaClient, id: string) {
  const campaign = await prisma.fundraisingCampaign.findUnique({ where: { id }, include })
  if (!campaign) throw notFound('Arrecadação não encontrada.')
  return campaign
}

async function detail(prisma: PrismaClient, id: string) {
  return present(await load(prisma, id))
}

function assertOpen(campaign: { status: string }) {
  if (campaign.status === 'CLOSED') throw locked('A arrecadação está encerrada.')
}

function campaignData(body: FundraisingBody) {
  return {
    name: body.name.trim(),
    description: clean(body.description),
    category: body.category.trim(),
    startsAt: asDate(body.startsAt),
    endsAt: body.endsAt ? asDate(body.endsAt) : null,
    goalAmount: body.goalAmount ? normalizeMoney(body.goalAmount) : null,
    notes: clean(body.notes),
    status: body.status,
  }
}

function positiveAmount(value: string) {
  const amount = normalizeMoney(value)
  if (Number(amount) <= 0) throw invalid('O valor deve ser maior que zero.')
  return amount
}

function transactionSnapshot(item: FinancialTransaction) {
  return {
    type: item.type,
    amount: money(item.amount.toString()),
    date: dateOnly(item.date),
    description: item.description,
    coroinhaId: item.coroinhaId,
  }
}

export async function fundraisingRoutes(app: FastifyInstance) {
  app.get(
    '/api/fundraisings',
    guard('fundraising.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const where: Prisma.FundraisingCampaignWhereInput = {}
      if (input.q) where.name = { contains: input.q, mode: 'insensitive' }
      if (input.status === 'ONGOING' || input.status === 'CLOSED') where.status = input.status
      const rows = await prisma.fundraisingCampaign.findMany({ where, include, orderBy: { startsAt: 'desc' } })
      return paginate(rows.map(listItem), input)
    }),
  )

  app.post(
    '/api/fundraisings',
    guard('fundraising.write', async ({ prisma, body, audit }) => {
      const created = await prisma.fundraisingCampaign.create({ data: campaignData(body(fundraisingBodySchema)) })
      await audit({ action: 'fundraising.create', entity: 'FundraisingCampaign', entityId: created.id })
      return detail(prisma, created.id)
    }),
  )

  app.get('/api/fundraisings/:id', guard<Id>('fundraising.read', ({ prisma, params }) => detail(prisma, params.id)))

  app.patch(
    '/api/fundraisings/:id',
    guard<Id>('fundraising.write', async ({ prisma, params, body, audit }) => {
      const input = body(fundraisingBodySchema)
      const current = await load(prisma, params.id)
      await prisma.fundraisingCampaign.update({ where: { id: current.id }, data: campaignData(input) })
      await audit({ action: 'fundraising.update', entity: 'FundraisingCampaign', entityId: current.id })
      return detail(prisma, current.id)
    }),
  )

  app.delete(
    '/api/fundraisings/:id',
    guard<Id>('fundraising.write', async ({ prisma, params, audit }) => {
      const current = await load(prisma, params.id)
      await prisma.$transaction([
        prisma.financialRevision.deleteMany({ where: { transaction: { campaignId: current.id } } }),
        prisma.financialTransaction.deleteMany({ where: { campaignId: current.id } }),
        prisma.fundraisingCampaign.delete({ where: { id: current.id } }),
      ])
      await audit({ action: 'fundraising.delete', entity: 'FundraisingCampaign', entityId: current.id })
      return { ok: true }
    }),
  )

  app.post(
    '/api/fundraisings/:id/participants',
    guard<Id>('fundraising.write', async ({ prisma, params, body }) => {
      const input = body(participantSchema)
      const campaign = await load(prisma, params.id)
      assertOpen(campaign)
      const person = await prisma.coroinha.findUnique({ where: { id: input.coroinhaId } })
      if (!person || person.archivedAt) throw invalid('Selecione um coroinha válido.')
      if (campaign.participants.some((item) => item.coroinhaId === person.id)) {
        throw conflict('Este coroinha já participa desta arrecadação.')
      }
      await prisma.fundraisingParticipant.create({
        data: { campaignId: campaign.id, coroinhaId: person.id, note: clean(input.note) },
      })
      return detail(prisma, campaign.id)
    }),
  )

  app.delete(
    '/api/fundraisings/:id/participants/:coroinhaId',
    guard<{ id: string; coroinhaId: string }>('fundraising.write', async ({ prisma, params }) => {
      const campaign = await load(prisma, params.id)
      assertOpen(campaign)
      await prisma.fundraisingParticipant.deleteMany({ where: { campaignId: campaign.id, coroinhaId: params.coroinhaId } })
      return detail(prisma, campaign.id)
    }),
  )

  app.post(
    '/api/fundraisings/:id/transactions',
    guard<Id>('fundraising.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(transactionSchema)
      const campaign = await load(prisma, params.id)
      assertOpen(campaign)
      const amount = positiveAmount(input.amount)
      if (input.coroinhaId && !(await prisma.coroinha.findUnique({ where: { id: input.coroinhaId } }))) {
        throw invalid('Coroinha não encontrado.')
      }
      await prisma.$transaction(async (tx) => {
        await tx.financialTransaction.create({
          data: {
            campaignId: campaign.id,
            type: input.type,
            amount,
            date: asDate(input.date),
            description: input.description.trim(),
            coroinhaId: input.coroinhaId || null,
            recordedById: auth.id,
          },
        })
        if (input.addParticipant && input.coroinhaId) {
          await tx.fundraisingParticipant.upsert({
            where: { campaignId_coroinhaId: { campaignId: campaign.id, coroinhaId: input.coroinhaId } },
            update: {},
            create: { campaignId: campaign.id, coroinhaId: input.coroinhaId },
          })
        }
      })
      await audit({ action: 'fundraising.transaction', entity: 'FundraisingCampaign', entityId: campaign.id })
      return detail(prisma, campaign.id)
    }),
  )

  app.patch(
    '/api/fundraisings/:id/transactions/:transactionId',
    guard<{ id: string; transactionId: string }>('fundraising.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(transactionSchema)
      const current = await prisma.financialTransaction.findFirst({
        where: { id: params.transactionId, campaignId: params.id },
        include: { campaign: true },
      })
      if (!current) throw notFound('Lançamento não encontrado.')
      if (auth.role !== 'ADMIN') assertOpen(current.campaign)
      if (!input.correctionNote || input.correctionNote.trim().length < 3) throw invalid('Informe o motivo da correção.')
      const amount = positiveAmount(input.amount)
      await prisma.$transaction(async (tx) => {
        const updated = await tx.financialTransaction.update({
          where: { id: current.id },
          data: {
            type: input.type,
            amount,
            date: asDate(input.date),
            description: input.description.trim(),
            coroinhaId: input.coroinhaId || null,
          },
        })
        await tx.financialRevision.create({
          data: {
            transactionId: current.id,
            userId: auth.id,
            before: transactionSnapshot(current),
            after: transactionSnapshot(updated),
            note: input.correctionNote?.trim(),
          },
        })
      })
      await audit({ action: 'fundraising.transaction', entity: 'FinancialTransaction', entityId: current.id })
      return detail(prisma, current.campaignId)
    }),
  )

  app.get(
    '/api/fundraisings/:id/export.csv',
    guard<Id>('fundraising.read', async ({ prisma, params, reply }) => {
      const campaign = await detail(prisma, params.id)
      const content = csv(
        ['Data', 'Tipo', 'Descrição', 'Valor', 'Coroinha', 'Registrado por'],
        campaign.transactions.map((item) => [
          item.date,
          TRANSACTION_LABELS[item.type],
          item.description,
          item.amount,
          item.coroinhaName,
          item.recordedBy,
        ]),
      )
      return sendCsv(reply, `arrecadacao-${campaign.name}.csv`, content)
    }),
  )

  app.get(
    '/api/fundraisings/:id/export.pdf',
    guard<Id>('fundraising.read', async ({ prisma, params, reply }) => {
      const campaign = await detail(prisma, params.id)
      const settings = await loadSettings(prisma)
      const buffer = await renderPdf((doc) => {
        pdfHeading(doc, settings.parishName, 'Demonstrativo da arrecadação')
        doc.font('Times-Bold').fontSize(16).text(campaign.name)
        doc.moveDown(0.3)
        doc.font('Times-Roman').fontSize(12)
        doc.text(`Situação: ${FUNDRAISING_STATUS_LABELS[campaign.status]}`)
        doc.text(`Entradas: R$ ${campaign.totals.income}`)
        doc.text(`Saídas: R$ ${campaign.totals.expense}`)
        doc.text(`Saldo: R$ ${campaign.totals.balance}`)
        doc.text(`Coroinhas participantes: ${campaign.totals.participantCount}`)
        doc.moveDown(0.8)
        for (const item of campaign.transactions) {
          doc.font('Times-Bold').text(`${formatDateBr(item.date)} — ${TRANSACTION_LABELS[item.type]} — R$ ${item.amount}`)
          doc.font('Times-Roman').text(item.description)
          doc.moveDown(0.25)
        }
      })
      return sendPdf(reply, `arrecadacao-${campaign.id}.pdf`, buffer)
    }),
  )
}
