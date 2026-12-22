import { useQuery } from '@tanstack/react-query'
import { ChartColumnBig, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RequirePermission, useCan } from '@/components/access'
import { CommunityFilter, useChapels } from '@/components/community'
import { Table, Td, Th } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader, SectionTitle } from '@/components/layout'
import { EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { api, downloadFile, withQuery } from '@/lib/api'
import { cn } from '@/lib/utils'
import { cellText, formats, loadPrefs, reports, savePrefs, type TableReport } from './catalog'
import { ColumnPicker } from './column-picker'
import { exportError } from './export-error'
import { MonthlyAttendance } from './monthly-attendance'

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
  const [community, setCommunity] = useState('')
  const hasChapels = Boolean(useChapels().data?.length)
  const [prefs, setPrefs] = useState(loadPrefs)
  const [downloading, setDownloading] = useState(false)
  const report = visible.find((item) => item.key === selected)
  const params = { ...(report?.period ? { from, to } : {}), ...(report?.community && community ? { community } : {}) }
  const data = useQuery({
    queryKey: ['report', selected, params],
    queryFn: () => api<TableReport>(withQuery(`/api/reports/${selected}`, { ...params, format: 'json' })),
    enabled: Boolean(report),
  })

  useEffect(() => savePrefs(prefs), [prefs])

  const allColumns = data.data?.columns ?? []
  const saved = prefs.columns[selected]?.filter((key) => allColumns.some((column) => column.key === key))
  const chosen = saved?.length ? allColumns.filter((column) => saved.includes(column.key)) : allColumns
  const chosenKeys = chosen.map((column) => column.key)
  const format = formats.find((item) => item.value === prefs.format) ?? formats[0]!

  const setColumns = (keys: string[]) => setPrefs((current) => ({ ...current, columns: { ...current.columns, [selected]: keys } }))

  const download = async () => {
    if (!report) return
    const period = [params.from, params.to].filter(Boolean).join('-a-')
    setDownloading(true)
    try {
      await downloadFile(
        withQuery(`/api/reports/${report.key}`, { ...params, format: format.value, columns: chosenKeys.length < allColumns.length ? chosenKeys.join(',') : undefined }),
        `${report.key}${period ? `-${period}` : ''}.${format.extension}`,
      )
    } catch (error) {
      exportError(error)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div>
      <PageHeader title="Relatórios" description="Monte o relatório escolhendo as colunas e baixe em PDF, Excel ou CSV. O relatório mensal de presença também pode ir por e-mail." />
      {can('scales.read') ? <MonthlyAttendance /> : null}

      <SectionTitle title="Consultas" description="Escolha o relatório, marque as colunas que devem aparecer e o formato do arquivo." />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
        <nav aria-label="Relatórios" className="flex gap-1 overflow-x-auto lg:flex-col">
          {visible.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSelected(item.key)}
              aria-current={selected === item.key || undefined}
              className={cn(
                'flex shrink-0 items-start gap-3 rounded-field px-3 py-2.5 text-left transition-colors',
                selected === item.key ? 'bg-brand text-brand-ink' : 'text-ink hover:bg-surface-3/60',
              )}
            >
              <item.icon className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} />
              <span>
                <span className="block text-base font-semibold">{item.title}</span>
                <span className={cn('hidden text-sm lg:block', selected !== item.key && 'text-muted')}>{item.description}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {report ? (
            <>
              <Card className="mb-4 grid grid-cols-1 gap-5 p-5">
                {report.period || (report.community && hasChapels) ? (
                  <div className="flex flex-wrap items-end gap-3">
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
                    {report.community && hasChapels ? (
                      <div className="w-full sm:w-auto">
                        <p className="mb-1.5 text-[15px] font-semibold text-ink">Comunidade</p>
                        <CommunityFilter value={community} onChange={setCommunity} />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <ColumnPicker columns={allColumns} chosen={chosenKeys} onChange={setColumns} />

                <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-ink-2">Formato do arquivo</p>
                    <Segmented label="Formato do arquivo" value={format.value} options={formats.map(({ value, label }) => ({ value, label }))} onChange={(value) => setPrefs((current) => ({ ...current, format: value }))} />
                  </div>
                  <Button className="ml-auto" onClick={download} loading={downloading} disabled={!allColumns.length}>
                    <Download />
                    Baixar {format.label}
                  </Button>
                </div>
              </Card>

              <QueryBoundary query={data} skeleton={<ListSkeleton rows={6} />} isEmpty={data.data?.items.length === 0} empty={<EmptyState compact title="Sem dados neste período" />}>
                {data.data ? (
                  <>
                    <Table className="max-h-[560px] overflow-y-auto">
                      <thead className="sticky top-0">
                        <tr>
                          {chosen.map((column) => (
                            <Th key={column.key} align={column.kind === 'money' || column.kind === 'number' ? 'right' : undefined}>
                              {column.label}
                            </Th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.data.items.map((row, index) => (
                          <tr key={index}>
                            {chosen.map((column) => {
                              const text = cellText(row[column.key], column.kind)
                              return (
                                <Td key={column.key} className="whitespace-nowrap" align={column.kind === 'money' || column.kind === 'number' ? 'right' : undefined}>
                                  {text === null ? <span className="text-muted">—</span> : text}
                                </Td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                    <p className="tabular mt-2 text-sm text-muted">{data.data.items.length} linhas</p>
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
