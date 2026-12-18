import { ROLE_GROUPS, ROLE_LABELS, SCALE_STATUS_LABELS, type CelebrationDetail } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { formatDateLong } from '@/lib/format'

export function PrintScalePage() {
  const { id } = useParams()
  const celebration = useQuery({ queryKey: ['celebration', id], queryFn: () => api<CelebrationDetail>(`/api/celebrations/${id}`) })
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<{ parishName: string }>('/api/settings') })
  if (celebration.isLoading) return <p className="p-10 text-muted">Carregando escala…</p>
  if (!celebration.data) return <p className="p-10 text-muted">Escala não encontrada.</p>
  const data = celebration.data
  const names = new Map(data.assignments.map((item) => [item.role, item.coroinhaName]))
  const enabled = new Set(data.roles.filter((item) => item.enabled).map((item) => item.role))

  return (
    <div className="min-h-dvh bg-surface-2 py-10 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-5 flex max-w-[720px] justify-end px-4">
        <Button onClick={() => window.print()}>
          <Printer />
          Imprimir
        </Button>
      </div>
      <article className="mx-auto max-w-[720px] bg-white px-14 py-12 text-[#2e0b12] shadow-md print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="border-b-2 border-[#b8893a] pb-5">
          <p className="text-xs font-semibold tracking-[0.14em] text-[#7b1626] uppercase">{settings.data?.parishName ?? 'Pastoral de Coroinhas'}</p>
          <h1 className="mt-2 font-display text-[38px] leading-tight">{data.title}</h1>
          <p className="mt-1.5 text-[15px] text-[#4f2a2f] first-letter:uppercase">
            {formatDateLong(data.date)} · {data.time}
            {data.location ? ` · ${data.location}` : ''}
          </p>
        </header>
        <div className="mt-8 grid grid-cols-1 gap-8">
          {ROLE_GROUPS.map((group) => {
            const roles = group.roles.filter((role) => enabled.has(role))
            if (!roles.length) return null
            return (
              <section key={group.id}>
                <h2 className="text-lg font-bold text-[#7b1626]">{group.title}</h2>
                <dl className="mt-2">
                  {roles.map((role) => (
                    <div key={role} className="flex items-baseline justify-between gap-4 border-b border-dotted border-[#d9c7ae] py-2.5">
                      <dt className="text-[15px] text-[#4f2a2f]">{ROLE_LABELS[role]}</dt>
                      <dd className="text-[16px] font-semibold">{names.get(role) ?? '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
        </div>
        {data.notes ? <p className="mt-8 text-sm whitespace-pre-wrap text-[#4f2a2f]">{data.notes}</p> : null}
        <footer className="mt-10 text-xs text-[#6f514b]">Situação: {SCALE_STATUS_LABELS[data.status]}</footer>
      </article>
    </div>
  )
}
