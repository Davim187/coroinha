import type { Paginated, RaffleListItem } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Plus, Ticket } from 'lucide-react'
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
import { formatMoney } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'

const PAGE_SIZE = 12

function RaffleCard({ item }: { item: RaffleListItem }) {
  const summary = item.summary
  const progress = summary.received ? (summary.settledParticipants / summary.received) * 100 : 0
  return (
    <Link
      to={`/rifas/${item.id}`}
      className="group flex flex-col rounded-card border border-line/70 bg-surface p-5 shadow-sm dark:border-line transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{item.name}</p>
          <p className="mt-0.5 truncate text-[13px] text-muted">Prêmio: {item.prize}</p>
        </div>
        <StatusBadge kind="raffle" value={item.status} />
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Arrecadado</p>
          <p className="tabular font-figure text-[26px] leading-tight text-ink">{formatMoney(summary.amountTotal)}</p>
        </div>
        <p className="tabular pb-1 text-right text-xs text-muted">
          {summary.ticketsDistributed} cartelas entregues
          <br />
          {summary.pendingParticipants ? <span className="text-warning">{summary.pendingParticipants} faltam prestar contas</span> : 'todos prestaram contas'}
        </p>
      </div>
      <Progress className="mt-3" value={progress} tone="success" />
      <p className="tabular mt-3 text-xs text-muted">
        {summary.settledParticipants} de {summary.received} prestaram contas · {formatMoney(summary.inHandAmount)} em mãos
      </p>
    </Link>
  )
}

export function RafflesPage() {
  const { values, page, set } = useSearchState({ q: '', status: '' })
  const query = useQuery({
    queryKey: ['raffles', values, page],
    queryFn: () => api<Paginated<RaffleListItem>>(withQuery('/api/raffles', { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  return (
    <div>
      <PageHeader
        title="Rifas"
        description="Cartelas distribuídas aos coroinhas, prestação de contas em Pix e espécie e entrega dos blocos ao tesoureiro."
        actions={
          <Can permission="raffles.write">
            <Button asChild>
              <Link to="/rifas/nova">
                <Plus />
                Nova rifa
              </Link>
            </Button>
          </Can>
        }
      />
      <Toolbar>
        <Segmented
          label="Situação"
          value={values.status as '' | 'ACTIVE' | 'DRAFT' | 'CLOSED'}
          onChange={(status) => set({ status })}
          options={[
            { value: '', label: 'Todas' },
            { value: 'ACTIVE', label: 'Em andamento' },
            { value: 'DRAFT', label: 'Rascunho' },
            { value: 'CLOSED', label: 'Encerradas' },
          ]}
        />
        <SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar rifa" />
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          <EmptyState
            icon={Ticket}
            title={values.q || values.status ? 'Nenhuma rifa nesse filtro' : 'Nenhuma rifa ainda'}
            description="Cadastre a rifa com o prêmio, o valor da cartela e os blocos que vocês pegaram."
            action={
              <Can permission="raffles.write">
                <Button asChild>
                  <Link to="/rifas/nova">Nova rifa</Link>
                </Button>
              </Can>
            }
          />
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data?.items.map((item) => (
            <RaffleCard key={item.id} item={item} />
          ))}
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>
    </div>
  )
}
