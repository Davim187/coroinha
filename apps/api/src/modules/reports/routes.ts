import {
  ATTENDANCE_LABELS,
  FUNDRAISING_STATUS_LABELS,
  MEETING_STATUS_LABELS,
  RAFFLE_STATUS_LABELS,
  ROLE_LABELS,
  SCALE_STATUS_LABELS,
  type Permission,
} from '@coroinha/contracts'
import { reportQuerySchema } from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { asDate, computeRaffle, dateOnly, dateOrNull, summarizeFundraising, todayInBrazil } from '../../domain/index.js'
import { ApiError, conflict, invalid } from '../../lib/errors.js'
import { csv, sendCsv, sendPdf } from '../../lib/http.js'
import { mailConfigured } from '../../lib/mail.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { enabledRoles } from '../celebrations/service.js'
import { sendMonthlyAttendanceReport } from './job.js'
import { buildMonthlyAttendanceReport, isValidMonth, previousMonth } from './monthly.js'
import { renderMonthlyAttendancePdf } from './pdf.js'

type ReportQuery = z.output<typeof reportQuerySchema>

/** Um relatório tabular: colunas com rótulo e chave, linhas com os valores. */
type Table = { columns: { key: string; label: string }[]; build: (prisma: PrismaClient, query: ReportQuery) => Promise<Record<string, string | number | null>[]> }

function range(query: { from?: string; to?: string }) {
  if (!query.from && !query.to) return undefined
  const filter: Prisma.DateTimeFilter = {}
  if (query.from) filter.gte = asDate(query.from)
  if (query.to) filter.lte = asDate(query.to)
  return filter
}

const tables: Record<string, { permission: Permission; filename: string; table: Table }> = {
  coroinhas: {
    permission: 'coroinhas.read',
    filename: 'coroinhas.csv',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'nascimento', label: 'Nascimento' },
        { key: 'telefone', label: 'Telefone' },
        { key: 'responsavel', label: 'Responsável' },
        { key: 'situacao', label: 'Situação' },
        { key: 'arquivado', label: 'Arquivado' },
        { key: 'entrada', label: 'Entrada' },
      ],
      async build(prisma, query) {
        const where: Prisma.CoroinhaWhereInput = {}
        if (query.status === 'ACTIVE' || query.status === 'INACTIVE') where.status = query.status
        const rows = await prisma.coroinha.findMany({ where, orderBy: { fullName: 'asc' } })
        return rows.map((row) => ({
          nome: row.fullName,
          nascimento: dateOrNull(row.birthDate),
          telefone: row.phone,
          responsavel: row.guardianName,
          situacao: row.status === 'ACTIVE' ? 'Ativo' : 'Inativo',
          arquivado: row.archivedAt ? 'Sim' : 'Não',
          entrada: dateOrNull(row.joinedAt),
        }))
      },
    },
  },
  escalas: {
    permission: 'scales.read',
    filename: 'escalas.csv',
    table: {
      columns: [
        { key: 'celebracao', label: 'Celebração' },
        { key: 'data', label: 'Data' },
        { key: 'horario', label: 'Horário' },
        { key: 'situacao', label: 'Situação' },
        { key: 'funcao', label: 'Função' },
        { key: 'coroinha', label: 'Coroinha' },
      ],
      async build(prisma, query) {
        const rows = await prisma.celebration.findMany({
          where: { date: range(query) },
          include: { assignments: { include: { coroinha: true } } },
          orderBy: [{ date: 'asc' }, { time: 'asc' }],
        })
        return rows.flatMap((celebration) => {
          const base = {
            celebracao: celebration.title,
            data: dateOnly(celebration.date),
            horario: celebration.time,
            situacao: SCALE_STATUS_LABELS[celebration.status],
          }
          const roles = enabledRoles(celebration.enabledRoles)
          if (roles.length === 0) return [{ ...base, funcao: '', coroinha: '' }]
          return roles.map((role) => ({
            ...base,
            funcao: ROLE_LABELS[role],
            coroinha: celebration.assignments.find((item) => item.role === role)?.coroinha.fullName ?? '',
          }))
        })
      },
    },
  },
  presencas: {
    permission: 'scales.read',
    filename: 'presencas.csv',
    table: {
      columns: [
        { key: 'data', label: 'Data' },
        { key: 'celebracao', label: 'Celebração' },
        { key: 'coroinha', label: 'Coroinha' },
        { key: 'funcao', label: 'Função' },
        { key: 'presenca', label: 'Presença' },
      ],
      async build(prisma, query) {
        const rows = await prisma.attendance.findMany({
          where: { assignment: { coroinhaId: query.coroinhaId, celebration: { date: range(query) } } },
          include: { assignment: { include: { coroinha: true, celebration: true } } },
          orderBy: { assignment: { celebration: { date: 'desc' } } },
        })
        return rows.map((row) => ({
          data: dateOnly(row.assignment.celebration.date),
          celebracao: row.assignment.celebration.title,
          coroinha: row.assignment.coroinha.fullName,
          funcao: ROLE_LABELS[row.assignment.role],
          presenca: ATTENDANCE_LABELS[row.status],
        }))
      },
    },
  },
  rifas: {
    permission: 'raffles.read',
    filename: 'rifas.csv',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'situacao', label: 'Situação' },
        { key: 'blocos', label: 'Blocos' },
        { key: 'cartelas', label: 'Cartelas entregues' },
        { key: 'prestaram', label: 'Prestaram contas' },
        { key: 'faltam', label: 'Faltam prestar' },
        { key: 'pix', label: 'Pix' },
        { key: 'especie', label: 'Espécie' },
        { key: 'total', label: 'Total' },
        { key: 'entregue', label: 'Entregue ao tesoureiro' },
      ],
      async build(prisma) {
        const rows = await prisma.raffleCampaign.findMany({
          include: { books: true, participants: { include: { ranges: true } } },
          orderBy: { createdAt: 'desc' },
        })
        return rows.map((campaign) => {
          const { summary } = computeRaffle({
            unitPrice: campaign.unitPrice.toString(),
            goalAmount: null,
            books: campaign.books,
            participants: campaign.participants.map((person) => ({
              id: person.id,
              name: person.name,
              settled: person.settled,
              lost: person.lost,
              amountPix: person.amountPix.toString(),
              amountCash: person.amountCash.toString(),
              ranges: person.ranges.map((range) => ({ start: range.startNumber, end: range.endNumber })),
            })),
          })
          return {
            nome: campaign.name,
            situacao: RAFFLE_STATUS_LABELS[campaign.status],
            blocos: campaign.books.length,
            cartelas: summary.ticketsDistributed,
            prestaram: summary.settledParticipants,
            faltam: summary.pendingParticipants,
            pix: summary.amountPix,
            especie: summary.amountCash,
            total: summary.amountTotal,
            entregue: summary.deliveredAmount,
          }
        })
      },
    },
  },
  arrecadacoes: {
    permission: 'fundraising.read',
    filename: 'arrecadacoes.csv',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'categoria', label: 'Categoria' },
        { key: 'situacao', label: 'Situação' },
        { key: 'inicio', label: 'Início' },
        { key: 'participantes', label: 'Participantes' },
        { key: 'entradas', label: 'Entradas' },
        { key: 'saidas', label: 'Saídas' },
        { key: 'saldo', label: 'Saldo' },
      ],
      async build(prisma, query) {
        const rows = await prisma.fundraisingCampaign.findMany({
          where: { startsAt: range(query) },
          include: { transactions: true, participants: true },
          orderBy: { startsAt: 'desc' },
        })
        return rows.map((campaign) => {
          const totals = summarizeFundraising(
            campaign.transactions.map((item) => ({ type: item.type, amount: item.amount.toString() })),
            null,
            campaign.participants.length,
          )
          return {
            nome: campaign.name,
            categoria: campaign.category,
            situacao: FUNDRAISING_STATUS_LABELS[campaign.status],
            inicio: dateOnly(campaign.startsAt),
            participantes: totals.participantCount,
            entradas: totals.income,
            saidas: totals.expense,
            saldo: totals.balance,
          }
        })
      },
    },
  },
  reunioes: {
    permission: 'meetings.read',
    filename: 'reunioes.csv',
    table: {
      columns: [
        { key: 'titulo', label: 'Título' },
        { key: 'data', label: 'Data' },
        { key: 'inicio', label: 'Início' },
        { key: 'termino', label: 'Término' },
        { key: 'local', label: 'Local' },
        { key: 'situacao', label: 'Situação' },
        { key: 'responsavel', label: 'Responsável' },
        { key: 'participantes', label: 'Participantes' },
      ],
      async build(prisma, query) {
        const rows = await prisma.meeting.findMany({
          where: { date: range(query) },
          include: { organizer: true, participants: true },
          orderBy: { date: 'asc' },
        })
        return rows.map((meeting) => ({
          titulo: meeting.title,
          data: dateOnly(meeting.date),
          inicio: meeting.startTime,
          termino: meeting.endTime,
          local: meeting.location,
          situacao: MEETING_STATUS_LABELS[meeting.status],
          responsavel: meeting.organizer.name,
          participantes: meeting.participants.length,
        }))
      },
    },
  },
}

const monthlyQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
})

function resolveMonth(month: string | undefined) {
  const value = month ?? previousMonth(asDate(todayInBrazil()))
  if (!isValidMonth(value)) throw invalid('Informe o mês no formato AAAA-MM.')
  return value
}

export async function reportRoutes(app: FastifyInstance) {
  for (const [path, { permission, filename, table }] of Object.entries(tables)) {
    app.get(
      `/api/reports/${path}`,
      guard(['reports.read', permission], async ({ prisma, query, reply }) => {
        const input = query(reportQuerySchema)
        const items = await table.build(prisma, input)
        if (input.format === 'csv') {
          return sendCsv(
            reply,
            filename,
            csv(
              table.columns.map((column) => column.label),
              items.map((item) => table.columns.map((column) => item[column.key])),
            ),
          )
        }
        return { columns: table.columns, items }
      }),
    )
  }

  app.get(
    '/api/reports/presencas-mensal',
    guard(['reports.read', 'scales.read'], async ({ prisma, query, reply }) => {
      const input = query(monthlyQuerySchema)
      const month = resolveMonth(input.month)
      const report = await buildMonthlyAttendanceReport(prisma, month)
      if (input.format === 'pdf') {
        const settings = await loadSettings(prisma)
        return sendPdf(reply, `presencas-${month}.pdf`, await renderMonthlyAttendancePdf(settings.parishName, report))
      }
      if (input.format === 'csv') {
        return sendCsv(
          reply,
          `presencas-mensal-${month}.csv`,
          csv(
            ['Coroinha', 'Funções', 'Presentes', 'Ausentes', 'Atrasos', 'Justificadas', 'Sem registro', 'Taxa de presença %'],
            report.people.map((item) => [
              item.name,
              item.assignments,
              item.present,
              item.absent,
              item.late,
              item.justified,
              item.unrecorded,
              item.presenceRate ?? '',
            ]),
          ),
        )
      }
      return report
    }),
  )

  app.post(
    '/api/reports/presencas-mensal/enviar',
    guard(['reports.read', 'scales.read'], async ({ prisma, body, audit }) => {
      if (!mailConfigured()) {
        throw new ApiError(503, 'SMTP', 'Configure SMTP_HOST e SMTP_FROM para enviar o relatório por e-mail.')
      }
      const month = resolveMonth(body(z.object({ month: z.string().optional() })).month)
      const result = await sendMonthlyAttendanceReport(prisma, month)
      if (!result.ok) {
        throw conflict(
          result.reason === 'no-users' ? 'Não há usuários ativos para receber o e-mail.' : 'Não foi possível enviar o relatório.',
          'REPORT',
        )
      }
      await audit({
        action: 'report.attendance.email',
        entity: 'Report',
        entityId: month,
        metadata: { recipients: result.recipients, month },
      })
      return { ok: true, month, recipients: result.recipients, mailConfigured: true }
    }),
  )

  app.get(
    '/api/reports/presencas-mensal/status',
    guard('reports.read', async ({ prisma }) => {
      const settings = await loadSettings(prisma)
      return {
        mailConfigured: mailConfigured(),
        lastAttendanceReportMonth: settings.lastAttendanceReportMonth,
        suggestedMonth: previousMonth(asDate(todayInBrazil())),
      }
    }),
  )
}
