import { LITURGICAL_COLOR_LABELS, liturgyOf, ROLE_GROUPS, ROLE_LABELS, SCALE_STATUS_LABELS, type CelebrationDetail } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { RoleIcon } from '@/components/liturgical-icons'
import { LiturgicalPattern } from '@/components/liturgical-pattern'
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
  const liturgy = liturgyOf(data.date, data.time)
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
      <article className="mx-auto max-w-[720px] overflow-hidden rounded-card bg-white text-[#13214a] print:max-w-none print:rounded-none">
        <LiturgicalPattern className="h-16 [print-color-adjust:exact]" size={64} />
        <div className="px-6 pt-8 pb-10 sm:px-12 print:px-0">
        <header className="border-b-2 border-[#1f479f] pb-5">
          <h1 className="font-display text-[34px] leading-tight">{data.title}</h1>
          <p className="mt-1.5 text-base text-[#33436f] first-letter:uppercase">
            {formatDateLong(data.date)}, às {data.time}
            {data.chapel ? `, ${data.chapel.name}` : ''}
            {data.location ? `, ${data.location}` : ''}
          </p>
          <p className="mt-0.5 text-base text-[#33436f]">
            {liturgy.title}, cor litúrgica: {LITURGICAL_COLOR_LABELS[liturgy.color]}
          </p>
        </header>
        <div className="mt-8 grid grid-cols-1 gap-8">
          {ROLE_GROUPS.map((group) => {
            const roles = group.roles.filter((role) => enabled.has(role))
            if (!roles.length) return null
            return (
              <section key={group.id}>
                <h2 className="font-display text-[21px] text-[#1f479f]">{group.title}</h2>
                <dl className="mt-2">
                  {roles.map((role) => (
                    <div key={role} className="flex items-center justify-between gap-4 border-b border-[#d9e3f3] py-2.5">
                      <dt className="flex items-center gap-2.5 text-base text-[#33436f]">
                        <RoleIcon role={role} className="size-5 text-[#1f479f]" />
                        {ROLE_LABELS[role]}
                      </dt>
                      <dd className="text-[16px] font-semibold">{names.get(role) ?? '—'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
        </div>
        {data.notes ? <p className="mt-8 text-sm whitespace-pre-wrap text-[#33436f]">{data.notes}</p> : null}
        <footer className="mt-10 flex flex-wrap justify-between gap-2 text-sm text-[#52628c]">
          <span>{settings.data?.parishName ?? 'Pastoral de Coroinhas'}</span>
          <span>{SCALE_STATUS_LABELS[data.status]}</span>
        </footer>
        </div>
      </article>
    </div>
  )
}
