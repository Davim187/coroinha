import type { FundraisingListItem, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { HandCoins, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Can } from '@/components/access'
import { PageHeader, Toolbar } from '@/components/layout'
import { Pager } from '@/components/pager'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Segmented } from '@/components/ui/segmented'
import { api, withQuery } from '@/lib/api'
import { formatDate, formatMoney, formatPercent, plural } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'

const PAGE_SIZE = 12

export function FundraisingPage() {
  const { values, page, set } = useSearchState({ q: '', status: '' })
  const query = useQuery({
    queryKey: ['fundraisings', values, page],
    queryFn: () => api<Paginated<FundraisingListItem>>(withQuery('/api/fundraisings', { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  return (
    <div>
      <PageHeader
        title="Arrecadações"
        description="Campanhas, eventos e contribuições. O saldo vem dos lançamentos de entrada e saída."
        actions={
          <Can permission="fundraising.write">
            <Button asChild>
              <Link to="/arrecadacoes/nova">
                <Plus />
                Nova arrecadação
              </Link>
            </Button>
          </Can>
        }
      />
      <Toolbar>
        <Segmented
          label="Situação"
          value={values.status as '' | 'ONGOING' | 'CLOSED'}
          onChange={(status) => set({ status })}
          options={[
            { value: '', label: 'Todas' },
            { value: 'ONGOING', label: 'Em andamento' },
            { value: 'CLOSED', label: 'Encerradas' },
          ]}
        />
        <SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar arrecadação" />
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          <EmptyState
            icon={HandCoins}
            title={values.q || values.status ? 'Nada nesse filtro' : 'Nenhuma arrecadação ainda'}
            description="Crie uma campanha para registrar entradas, saídas e quem participou."
            action={
              <Can permission="fundraising.write">
                <Button asChild>
                  <Link to="/arrecadacoes/nova">Nova arrecadação</Link>
                </Button>
              </Can>
            }
          />
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data?.items.map((item) => (
            <Link
              key={item.id}
              to={`/arrecadacoes/${item.id}`}
              className="flex flex-col rounded-card border border-line/70 bg-surface p-5 shadow-sm dark:border-line transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold text-ink">{item.name}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {item.category} · {plural(item.totals.participantCount, 'participante', 'participantes')}
                  </p>
                </div>
                <StatusBadge kind="fundraising" value={item.status} />
              </div>
              <p className="mt-5 text-xs text-muted">Saldo</p>
              <p className={`tabular font-figure text-[26px] leading-tight ${item.totals.balance.startsWith('-') ? 'text-danger' : 'text-ink'}`}>{formatMoney(item.totals.balance)}</p>
              {item.totals.goalAmount ? (
                <>
                  <Progress className="mt-3" value={item.totals.goalPercent ?? 0} tone="success" />
                  <p className="tabular mt-1.5 text-xs text-muted">
                    {formatPercent(item.totals.goalPercent ?? 0)} da meta de {formatMoney(item.totals.goalAmount)}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-xs text-muted">Desde {formatDate(item.startsAt)}</p>
              )}
            </Link>
          ))}
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>
    </div>
  )
}
