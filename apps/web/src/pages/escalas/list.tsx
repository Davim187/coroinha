import type { CelebrationSummary, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Church, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Can } from '@/components/access'
import { List } from '@/components/data'
import { DateTile } from '@/components/date-tile'
import { PageHeader, Toolbar } from '@/components/layout'
import { Pager } from '@/components/pager'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Checkbox, Select } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Segmented } from '@/components/ui/segmented'
import { api, withQuery } from '@/lib/api'
import { relativeDay } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'

const PAGE_SIZE = 20

function Row({ item }: { item: CelebrationSummary }) {
  const missing = item.requiredRoles - item.filledRoles
  return (
    <li className="border-b border-line last:border-0">
      <Link to={`/escalas/${item.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-2/70">
        <DateTile date={item.date} muted={item.status === 'COMPLETED'} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium text-ink">{item.title}</p>
          <p className="mt-0.5 truncate text-[13px] text-muted">
            {item.time}
            {item.location ? ` · ${item.location}` : ''} · {relativeDay(item.date)}
          </p>
        </div>
        <div className="hidden w-36 sm:block">
          <p className={`tabular text-right text-xs ${missing > 0 ? 'text-warning' : 'text-success'}`}>
            {missing > 0 ? `faltam ${missing}` : 'completa'} · {item.filledRoles}/{item.requiredRoles}
          </p>
          <Progress className="mt-1.5" value={item.requiredRoles ? (item.filledRoles / item.requiredRoles) * 100 : 0} tone={missing > 0 ? 'accent' : 'success'} />
        </div>
        <div className="w-28 text-right">
          <StatusBadge kind="scale" value={item.status} />
        </div>
      </Link>
    </li>
  )
}

export function ScalesPage() {
  const { values, page, set } = useSearchState({ q: '', when: 'upcoming', status: '', pending: '' })
  const query = useQuery({
    queryKey: ['celebrations', values, page],
    queryFn: () => api<Paginated<CelebrationSummary>>(withQuery('/api/celebrations', { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  const filtered = Boolean(values.q || values.status || values.pending)

  return (
    <div>
      <PageHeader
        title="Escalas"
        description="Cada celebração tem sua escala: monte as funções, publique e depois registre quem esteve presente."
        actions={
          <Can permission="scales.write">
            <Button asChild>
              <Link to="/escalas/nova">
                <Plus />
                Nova celebração
              </Link>
            </Button>
          </Can>
        }
      />
      <Toolbar>
        <Segmented
          label="Período"
          value={values.when as 'upcoming' | 'past' | 'all'}
          onChange={(when) => set({ when })}
          options={[
            { value: 'upcoming', label: 'Próximas' },
            { value: 'past', label: 'Realizadas' },
            { value: 'all', label: 'Todas' },
          ]}
        />
        <SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar celebração" />
        <Select className="sm:w-44" value={values.status} onChange={(event) => set({ status: event.target.value })} aria-label="Situação da escala">
          <option value="">Todas as situações</option>
          <option value="DRAFT">Em preparação</option>
          <option value="PUBLISHED">Publicadas</option>
          <option value="COMPLETED">Concluídas</option>
        </Select>
        <Checkbox label="Só com funções vazias" checked={values.pending === '1'} onChange={(event) => set({ pending: event.target.checked ? '1' : '' })} className="sm:ml-1" />
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          filtered ? (
            <EmptyState compact title="Nenhuma celebração com esses filtros" action={<Button variant="outline" onClick={() => set({ q: '', status: '', pending: '' })}>Limpar filtros</Button>} />
          ) : (
            <EmptyState
              icon={Church}
              title={values.when === 'past' ? 'Nenhuma celebração realizada ainda' : 'Nenhuma celebração marcada'}
              description="Crie a celebração e a escala nasce com as oito funções, pronta para preencher."
              action={
                <Can permission="scales.write">
                  <Button asChild>
                    <Link to="/escalas/nova">Nova celebração</Link>
                  </Button>
                </Can>
              }
            />
          )
        }
      >
        <List>
          {query.data?.items.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </List>
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>
    </div>
  )
}
