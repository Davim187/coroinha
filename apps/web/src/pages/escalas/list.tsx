import type { CelebrationSummary, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Plus, Repeat, WandSparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Can } from '@/components/access'
import { ChapelTag, CommunityFilter } from '@/components/community'
import { List } from '@/components/data'
import { PageHeader, Toolbar } from '@/components/layout'
import { ChaliceIcon } from '@/components/liturgical-icons'
import { CelebrationDate } from '@/components/liturgy'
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
import { cn } from '@/lib/utils'
import { FillDialog } from './fill-dialog'

const PAGE_SIZE = 20

function Row({ item }: { item: CelebrationSummary }) {
  const missing = item.requiredRoles - item.filledRoles
  return (
    <li className="border-b border-line last:border-0">
      <Link to={`/escalas/${item.id}`} className="flex items-start gap-4 px-4 py-3 transition-colors hover:bg-surface-2 sm:items-center sm:px-5">
        <CelebrationDate date={item.date} time={item.time} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="line-clamp-2 text-base leading-snug font-semibold text-ink">{item.title}</span>
            <ChapelTag chapel={item.chapel} />
          </p>
          <p className="truncate text-[15px] text-muted">
            {relativeDay(item.date)}, às {item.time}
            {item.location ? `, ${item.location}` : ''}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 sm:hidden">
            <StatusBadge kind="scale" value={item.status} />
            <span className={cn('tabular text-[15px]', missing > 0 ? 'text-warning' : 'text-success')}>{missing > 0 ? `Faltam ${missing} de ${item.requiredRoles}` : 'Completa'}</span>
          </div>
        </div>
        <div className="hidden w-32 sm:block">
          <p className={cn('tabular text-[15px]', missing > 0 ? 'text-warning' : 'text-success')}>{missing > 0 ? `Faltam ${missing} de ${item.requiredRoles}` : 'Completa'}</p>
          <Progress className="mt-1" value={item.requiredRoles ? (item.filledRoles / item.requiredRoles) * 100 : 0} tone={missing > 0 ? 'brand' : 'success'} />
        </div>
        <div className="hidden w-28 shrink-0 text-right sm:block">
          <StatusBadge kind="scale" value={item.status} />
        </div>
      </Link>
    </li>
  )
}

export function ScalesPage() {
  const { values, page, set } = useSearchState({ q: '', when: 'upcoming', status: '', pending: '', community: '' })
  const query = useQuery({
    queryKey: ['celebrations', values, page],
    queryFn: () => api<Paginated<CelebrationSummary>>(withQuery('/api/celebrations', { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  const [fillOpen, setFillOpen] = useState(false)
  const filtered = Boolean(values.q || values.status || values.pending || values.community)

  return (
    <div>
      <PageHeader
        title="Escalas"
        description="Cada celebração tem sua escala: monte as funções, publique e depois registre quem esteve presente."
        actions={
          <Can permission="scales.write">
            <Button variant="outline" onClick={() => setFillOpen(true)}>
              <WandSparkles />
              Preencher vagas
            </Button>
            <Button variant="outline" asChild>
              <Link to="/escalas/repetir">
                <Repeat />
                Repetir missas
              </Link>
            </Button>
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
        <Select className="sm:w-52" value={values.status} onChange={(event) => set({ status: event.target.value })} aria-label="Situação da escala">
          <option value="">Todas as situações</option>
          <option value="DRAFT">Em preparação</option>
          <option value="PUBLISHED">Publicadas</option>
          <option value="COMPLETED">Concluídas</option>
        </Select>
        <CommunityFilter value={values.community} onChange={(community) => set({ community })} />
        <Checkbox label="Só com funções vazias" checked={values.pending === '1'} onChange={(event) => set({ pending: event.target.checked ? '1' : '' })} className="sm:ml-1" />
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          filtered ? (
            <EmptyState compact title="Nenhuma celebração com esses filtros" action={<Button variant="outline" onClick={() => set({ q: '', status: '', pending: '', community: '' })}>Limpar filtros</Button>} />
          ) : (
            <EmptyState
              icon={ChaliceIcon}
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
      <FillDialog open={fillOpen} onOpenChange={setFillOpen} />
    </div>
  )
}
