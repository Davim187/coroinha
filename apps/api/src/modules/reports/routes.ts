import { reportQuerySchema } from '@coroinha/validators'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { asDate, todayInBrazil } from '../../domain/index.js'
import { ApiError, conflict, invalid } from '../../lib/errors.js'
import { csv, sendCsv, sendPdf, sendXlsx } from '../../lib/http.js'
import { mailConfigured } from '../../lib/mail.js'
import { pdfColors, pdfHeading, pdfTable, renderPdf } from '../../lib/pdf.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { renderXlsx } from '../../lib/xlsx.js'
import { display, fileName, periodLabel, pickColumns } from './format.js'
import { sendMonthlyAttendanceReport } from './job.js'
import { buildMonthlyAttendanceReport, isValidMonth, previousMonth } from './monthly.js'
import { renderMonthlyAttendancePdf } from './pdf.js'
import { tables } from './tables.js'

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
  for (const [path, { permission, filename, title, table }] of Object.entries(tables)) {
    app.get(
      `/api/reports/${path}`,
      guard(['reports.read', permission], async ({ prisma, query, reply }) => {
        const input = query(reportQuerySchema)
        const items = await table.build(prisma, input)
        // A tela recebe todas as colunas para escolher; os arquivos saem só com as escolhidas.
        if (input.format === 'json') return { columns: table.columns, items }

        const columns = pickColumns(table.columns, input.columns)
        if (input.format === 'xlsx') {
          return sendXlsx(
            reply,
            fileName(filename, input, 'xlsx'),
            renderXlsx(
              title,
              columns.map((column) => ({ label: column.label, kind: column.kind ?? 'text' })),
              items.map((item) => columns.map((column) => item[column.key])),
            ),
          )
        }
        if (input.format === 'pdf') {
          const settings = await loadSettings(prisma)
          const period = periodLabel(input)
          const rows = items.map((item) => columns.map((column) => display(item[column.key], column.kind, 'pdf')))
          const pdf = await renderPdf(
            (doc) => {
              pdfHeading(doc, settings.parishName, `Relatório de ${title.toLowerCase()}`)
              const generated = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
              doc.font('Helvetica').fontSize(9).fillColor(pdfColors.muted)
              doc.text([period, `${items.length} ${items.length === 1 ? 'linha' : 'linhas'}`, `Gerado em ${generated}`].filter(Boolean).join(' · '))
              doc.moveDown(0.8)
              if (rows.length) pdfTable(doc, columns.map((column) => ({ label: column.label, align: column.kind === 'money' || column.kind === 'number' ? 'right' : 'left' })), rows)
              else doc.font('Helvetica').fontSize(11).fillColor(pdfColors.ink).text('Nenhum dado encontrado para os filtros escolhidos.')
            },
            { layout: columns.length > 5 ? 'landscape' : 'portrait' },
          )
          return sendPdf(reply, fileName(filename, input, 'pdf'), pdf)
        }
        return sendCsv(
          reply,
          fileName(filename, input, 'csv'),
          csv(
            columns.map((column) => column.label),
            items.map((item) => columns.map((column) => display(item[column.key], column.kind, 'csv'))),
          ),
        )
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
