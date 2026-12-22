import type { DashboardData } from '@coroinha/contracts'
import { Link } from 'react-router-dom'
import { useCan } from '@/components/access'
import { Card, CardHeader } from '@/components/ui/card'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Números da pastoral em linhas, cada uma levando à lista que explica o número. */
export function Today({ data, community }: { data: DashboardData; community: string }) {
  const can = useCan()
  // As listas abrem já na comunidade escolhida no painel.
  const scoped = (path: string) => (community ? `${path}${path.includes('?') ? '&' : '?'}community=${encodeURIComponent(community)}` : path)
  const rows: { to: string; label: string; value: string | number; pending?: boolean }[] = [
    { to: scoped('/coroinhas?view=active'), label: 'Coroinhas ativos', value: data.coroinhasActive },
    ...(can('scales.read')
      ? [
          { to: scoped('/escalas?pending=1'), label: 'Funções a preencher', value: data.pendingRoles, pending: data.pendingRoles > 0 },
          { to: scoped('/escalas?when=past'), label: 'Presenças a registrar', value: data.attendancePending, pending: data.attendancePending > 0 },
        ]
      : []),
    ...(data.raffleReceived !== null ? [{ to: '/rifas?status=ACTIVE', label: 'Recebido nas rifas', value: formatMoney(data.raffleReceived) }] : []),
    ...(data.fundraisingBalance !== null ? [{ to: '/arrecadacoes?status=ONGOING', label: 'Saldo das arrecadações', value: formatMoney(data.fundraisingBalance) }] : []),
  ]
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Pastoral hoje" className="pb-1" />
      <ul className="pb-2">
        {rows.map((row) => (
          <li key={row.to}>
            <Link to={row.to} className="flex min-h-11 items-center justify-between gap-4 px-5 py-1.5 transition-colors hover:bg-surface-2">
              <span className="text-base text-ink-2">{row.label}</span>
              <span className={cn('font-figure text-[20px]', row.pending ? 'text-warning' : 'text-ink')}>{row.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
