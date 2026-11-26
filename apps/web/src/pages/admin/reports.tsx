import type { Permission } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, ChartColumnBig, Church, ClipboardList, FileDown, FileSpreadsheet, HandCoins, Mail, Ticket, UsersRound, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { RequirePermission, useCan } from '@/components/access'
import { Stat, Table, Td, Th } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader, SectionTitle } from '@/components/layout'
import { EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api, downloadFile, withQuery } from '@/lib/api'
import { currentMonth, formatDate, monthLabel, shiftMonth } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'

type Report = { key: string; title: string; description: string; permission: Permission; icon: LucideIcon; period: boolean }

const reports: Report[] = [
  { key: 'escalas', title: 'Escalas', description: 'Funções e nomes de cada celebração.', permission: 'scales.read', icon: Church, period: true },
  { key: 'presencas', title: 'Presenças', description: 'Quem esteve em cada celebração.', permission: 'scales.read', icon: ClipboardList, period: true },
  { key: 'coroinhas', title: 'Coroinhas', description: 'Cadastro completo, inclusive arquivados.', permission: 'coroinhas.read', icon: UsersRound, period: false },
  { key: 'rifas', title: 'Rifas', description: 'Campanhas, números vendidos e valores.', permission: 'raffles.read', icon: Ticket, period: false },
  { key: 'arrecadacoes', title: 'Arrecadações', description: 'Saldo e participantes por campanha.', permission: 'fundraising.read', icon: HandCoins, period: true },
  { key: 'reunioes', title: 'Reuniões', description: 'Agenda e situação das reuniões.', permission: 'meetings.read', icon: CalendarCheck, period: true },
]

type TableReport = { columns: { key: string; label: string }[]; items: Record<string, string | number | null>[] }

type MonthlyReport = {
  label: string
  summary: { celebrations: number; publishedOrCompleted: number; withoutAttendance: number; assignments: number; present: number; absent: number; late: number; justified: number; unrecorded: number }
  mostServed: { name: string; assignments: number }[]
  mostAbsent: { name: string; absent: number; justified: number }[]
  people: { coroinhaId: string; name: string; assignments: number; present: number; absent: number; late: number; justified: number; unrecorded: number; presenceRate: number | null }[]
}

function exportError(error: unknown) {
  toast.error(errorMessage(error, 'Não foi possível exportar.'))
}

export function ReportsPage() {
  return (
    <RequirePermission permission="reports.read">
      <Reports />
    </RequirePermission>
  )
}

function Reports() {
  const can = useCan()
  const visible = reports.filter((report) => can(report.permission))
  const [selected, setSelected] = useState(visible[0]?.key ?? '')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const report = visible.find((item) => item.key === selected)
  const params = report?.period ? { from, to } : {}
  const data = useQuery({
    queryKey: ['report', selected, params],
    queryFn: () => api<TableReport>(withQuery(`/api/reports/${selected}`, { ...params, format: 'json' })),
    enabled: Boolean(report),
  })

  return (
    <div>
      <PageHeader title="Relatórios" description="Consulte na tela e baixe em planilha. O relatório mensal de presença também pode ir por e-mail." />
      {can('scales.read') ? <MonthlyAttendance /> : null}

      <SectionTitle title="Consultas" description="Escolha um relatório para ver os dados e exportar." />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Relatórios" className="flex gap-1 overflow-x-auto lg:flex-col">
          {visible.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelected(item.key)}
              aria-current={selected === item.key}
              className={cn(
                'flex shrink-0 items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                selected === item.key ? 'bg-surface shadow-xs ring-1 ring-line' : 'hover:bg-surface-2',
              )}
            >
              <item.icon className={cn('mt-0.5 size-4', selected === item.key ? 'text-accent' : 'text-muted')} strokeWidth={1.75} />
              <span>
                <span className="block text-sm font-medium text-ink">{item.title}</span>
                <span className="hidden text-xs text-muted lg:block">{item.description}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {report ? (
            <>
              <div className="mb-4 flex flex-wrap items-end gap-3">
                {report.period ? (
                  <>
                    <Field label="De" className="w-40">
                      <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
                    </Field>
                    <Field label="Até" className="w-40">
                      <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
                    </Field>
                  </>
                ) : null}
                <Button
                  variant="outline"
                  className="ml-auto"
                  onClick={() => downloadFile(withQuery(`/api/reports/${report.key}`, { ...params, format: 'csv' }), `${report.key}.csv`).catch(exportError)}
                >
                  <FileSpreadsheet />
                  Baixar CSV
                </Button>
              </div>
              <QueryBoundary query={data} skeleton={<ListSkeleton rows={6} />} isEmpty={data.data?.items.length === 0} empty={<EmptyState compact title="Sem dados neste período" />}>
                {data.data ? (
                  <>
                    <Table className="max-h-[560px] overflow-y-auto">
                      <thead className="sticky top-0">
                        <tr>
                          {data.data.columns.map((column) => (
                            <Th key={column.key}>{column.label}</Th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.data.items.map((row, index) => (
                          <tr key={index}>
                            {data.data!.columns.map((column) => {
                              const value = row[column.key]
                              const text = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDate(value) : value
                              return (
                                <Td key={column.key} className="whitespace-nowrap">
                                  {text === null || text === '' || text === undefined ? <span className="text-muted">—</span> : text}
                                </Td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    <p className="tabular mt-2 text-xs text-muted">{data.data.items.length} linhas</p>
                  </>
                ) : null}
              </QueryBoundary>
            </>
          ) : (
            <EmptyState compact icon={ChartColumnBig} title="Nenhum relatório disponível para o seu perfil" />
          )}
        </div>
      </div>
    </div>
  )
}

function MonthlyAttendance() {
  const [month, setMonth] = useState(shiftMonth(currentMonth(), -1))
  const status = useQuery({
    queryKey: ['monthly-report-status'],
    queryFn: () => api<{ mailConfigured: boolean; lastAttendanceReportMonth: string | null }>('/api/reports/presencas-mensal/status'),
  })
  const report = useQuery({
    queryKey: ['monthly-report', month],
    queryFn: () => api<MonthlyReport>(withQuery('/api/reports/presencas-mensal', { month, format: 'json' })),
    enabled: /^\d{4}-\d{2}$/.test(month),
  })
  const send = useAction(() => api<{ recipients: number }>('/api/reports/presencas-mensal/enviar', json('POST', { month })), {
    success: (result) => `Relatório enviado para ${result.recipients} usuários.`,
    invalidate: [['monthly-report-status']],
  })
  const data = report.data
  return (
    <Card className="mb-10 p-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-[22px] text-ink">Presença do mês</h2>
          <p className="mt-0.5 max-w-[62ch] text-sm text-muted">
            Quem mais serviu e quem mais faltou nas escalas.
            {status.data?.mailConfigured
              ? ` Enviado automaticamente por e-mail no início de cada mês${status.data.lastAttendanceReportMonth ? ` (último: ${monthLabel(status.data.lastAttendanceReportMonth)})` : ''}.`
              : ' O envio por e-mail ainda não está configurado no servidor.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Mês" className="w-44">
            <Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </Field>
          <Button variant="outline" size="icon" aria-label="Baixar PDF" onClick={() => downloadFile(withQuery('/api/reports/presencas-mensal', { month, format: 'pdf' }), `presencas-${month}.pdf`).catch(exportError)}>
            <FileDown />
          </Button>
          <Button variant="outline" size="icon" aria-label="Baixar CSV" onClick={() => downloadFile(withQuery('/api/reports/presencas-mensal', { month, format: 'csv' }), `presencas-${month}.csv`).catch(exportError)}>
            <FileSpreadsheet />
          </Button>
          {status.data?.mailConfigured ? (
            <Button variant="outline" onClick={() => send.mutate()} loading={send.isPending}>
              <Mail />
              Enviar por e-mail
            </Button>
          ) : null}
        </div>
      </div>
      <QueryBoundary query={report} skeleton={<ListSkeleton rows={3} />}>
        {data ? (
          data.summary.celebrations === 0 ? (
            <p className="text-sm text-muted">Nenhuma celebração em {monthLabel(month)}.</p>
          ) : (
            <div className="grid gap-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Celebrações" value={data.summary.celebrations} hint={`${data.summary.withoutAttendance} sem presença completa`} tone={data.summary.withoutAttendance ? 'warning' : undefined} />
                <Stat label="Presentes" value={data.summary.present + data.summary.late} hint={`${data.summary.late} com atraso`} tone="success" />
                <Stat label="Faltas" value={data.summary.absent} hint={`+ ${data.summary.justified} justificadas`} tone={data.summary.absent ? 'danger' : undefined} />
                <Stat label="Sem registro" value={data.summary.unrecorded} hint={`de ${data.summary.assignments} funções`} />
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <Ranking title="Mais serviram" items={data.mostServed.map((item) => ({ name: item.name, value: `${item.assignments} funções` }))} empty="Ninguém escalado." />
                <Ranking title="Mais faltaram" items={data.mostAbsent.map((item) => ({ name: item.name, value: `${item.absent + item.justified} ausências` }))} empty="Nenhuma ausência." />
              </div>
            </div>
          )
        ) : null}
      </QueryBoundary>
    </Card>
  )
}

function Ranking({ title, items, empty }: { title: string; items: { name: string; value: string }[]; empty: string }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium text-ink-2">{title}</p>
      {items.length ? (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {items.map((item, index) => (
            <li key={item.name} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="tabular w-4 text-muted">{index + 1}</span>
              <span className="flex-1 truncate text-ink">{item.name}</span>
              <span className="tabular text-muted">{item.value}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </div>
  )
}
