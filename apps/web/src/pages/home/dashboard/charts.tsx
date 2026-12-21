import type { DashboardData } from '@coroinha/contracts'
import type { ReactElement } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader } from '@/components/ui/card'

const tick = { fontSize: 13, fill: 'var(--muted)' }
const tooltip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: 9, fontSize: 14, color: 'var(--ink)' },
  itemStyle: { color: 'var(--ink)' },
  cursor: { fill: 'var(--surface-2)' },
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[15px] text-ink-2">
      <span aria-hidden className={`size-3 rounded-[3px] ${className}`} />
      {label}
    </span>
  )
}

function Plot({ empty, children }: { empty: string | null; children: ReactElement }) {
  if (empty) return <p className="px-5 pb-5 text-base text-muted">{empty}</p>
  return (
    <div className="h-64 px-3 pb-4">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  )
}

export function Charts({ data }: { data: DashboardData }) {
  if (!data.attendanceChart.length && !data.participationChart.length) return null
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader
          title="Presença nas últimas celebrações"
          actions={
            data.attendanceChart.length ? (
              <>
                <Key className="bg-brand" label="Presentes" />
                <Key className="bg-accent" label="Ausências" />
              </>
            ) : null
          }
        />
        <Plot empty={data.attendanceChart.length ? null : 'As presenças registradas aparecem aqui.'}>
          <BarChart data={data.attendanceChart} barGap={2}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} width={28} />
            <Tooltip {...tooltip} />
            <Bar dataKey="present" name="Presentes" fill="var(--brand)" radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Bar dataKey="absent" name="Ausências" fill="var(--accent)" radius={[3, 3, 0, 0]} maxBarSize={22} />
          </BarChart>
        </Plot>
      </Card>
      <Card>
        <CardHeader title="Quem mais serviu" description="Funções assumidas no período usado para equilibrar as escalas." />
        <Plot empty={data.participationChart.length ? null : 'A divisão das escalas recentes aparece aqui.'}>
          <BarChart data={data.participationChart} layout="vertical" margin={{ left: 8 }}>
            <CartesianGrid stroke="var(--line)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={tick} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={128} tick={{ ...tick, fill: 'var(--ink-2)' }} axisLine={false} tickLine={false} />
            <Tooltip {...tooltip} />
            <Bar dataKey="count" name="Funções" fill="var(--brand)" radius={[0, 3, 3, 0]} maxBarSize={16} />
          </BarChart>
        </Plot>
      </Card>
    </div>
  )
}
