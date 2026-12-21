import { useQuery } from '@tanstack/react-query'
import { FileDown, FileSpreadsheet, Mail } from 'lucide-react'
import { useState } from 'react'
import { Figures } from '@/components/data'
import { Field } from '@/components/form'
import { ListSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api, downloadFile, withQuery } from '@/lib/api'
import { currentMonth, monthLabel, shiftMonth } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'
import { exportError } from './export-error'

type MonthlyReport = {
  label: string
  summary: { celebrations: number; publishedOrCompleted: number; withoutAttendance: number; assignments: number; present: number; absent: number; late: number; justified: number; unrecorded: number }
  mostServed: { name: string; assignments: number }[]
  mostAbsent: { name: string; absent: number; justified: number }[]
  people: { coroinhaId: string; name: string; assignments: number; present: number; absent: number; late: number; justified: number; unrecorded: number; presenceRate: number | null }[]
}

/** Resumo de presença de um mês, com PDF, CSV e envio por e-mail. */
export function MonthlyAttendance() {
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
          <h2 className="text-[19px] font-bold text-ink">Presença do mês</h2>
          <p className="mt-0.5 max-w-[62ch] text-[15px] text-muted">
            Quem mais serviu e quem mais faltou nas escalas.
            {status.data?.mailConfigured
              ? ` Enviado automaticamente por e-mail no início de cada mês${status.data.lastAttendanceReportMonth ? ` (último: ${monthLabel(status.data.lastAttendanceReportMonth)})` : ''}.`
              : ' O envio por e-mail ainda não está configurado no servidor.'}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Mês" className="w-52">
            <Input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </Field>
          <Button variant="outline" onClick={() => downloadFile(withQuery('/api/reports/presencas-mensal', { month, format: 'pdf' }), `presencas-${month}.pdf`).catch(exportError)}>
            <FileDown />
            PDF
          </Button>
          <Button variant="outline" onClick={() => downloadFile(withQuery('/api/reports/presencas-mensal', { month, format: 'csv' }), `presencas-${month}.csv`).catch(exportError)}>
            <FileSpreadsheet />
            CSV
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
            <p className="text-[15px] text-muted">Nenhuma celebração em {monthLabel(month)}.</p>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              <Figures
                items={[
                  { label: 'Celebrações', value: data.summary.celebrations, hint: `${data.summary.withoutAttendance} sem presença completa`, tone: data.summary.withoutAttendance ? 'warning' : undefined },
                  { label: 'Presentes', value: data.summary.present + data.summary.late, hint: `${data.summary.late} com atraso`, tone: 'success' },
                  { label: 'Faltas', value: data.summary.absent, hint: `+ ${data.summary.justified} justificadas`, tone: data.summary.absent ? 'danger' : undefined },
                  { label: 'Sem registro', value: data.summary.unrecorded, hint: `de ${data.summary.assignments} funções` },
                ]}
              />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
      <p className="mb-2 text-base font-semibold text-ink">{title}</p>
      {items.length ? (
        <ol className="divide-y divide-line border-y border-line">
          {items.map((item, index) => (
            <li key={item.name} className="flex items-center gap-3 py-2 text-[15px]">
              <span className="tabular w-5 text-muted">{index + 1}</span>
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
