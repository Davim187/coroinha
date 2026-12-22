import type { CoroinhaSummary, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Plus, UsersRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Can } from '@/components/access'
import { ChapelTag, CommunityFilter } from '@/components/community'
import { Table, Td, Th } from '@/components/data'
import { PageHeader, Toolbar } from '@/components/layout'
import { Pager } from '@/components/pager'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { api, withQuery } from '@/lib/api'
import { ageFrom, formatDate, formatPhone } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'

const views = {
  current: { label: 'Em atividade', params: { archived: 'false' } },
  active: { label: 'Ativos', params: { archived: 'false', status: 'ACTIVE' } },
  inactive: { label: 'Inativos', params: { archived: 'false', status: 'INACTIVE' } },
  archived: { label: 'Arquivados', params: { archived: 'true' } },
} as const

type View = keyof typeof views
const PAGE_SIZE = 25

export function CoroinhasPage() {
  const navigate = useNavigate()
  const { values, page, set } = useSearchState({ q: '', view: 'current', community: '' })
  const view = (values.view in views ? values.view : 'current') as View
  const query = useQuery({
    queryKey: ['coroinhas', values.q, view, values.community, page],
    queryFn: () =>
      api<Paginated<CoroinhaSummary>>(withQuery('/api/coroinhas', { q: values.q, ...views[view].params, community: values.community, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  const filtered = Boolean(values.q || values.community) || view !== 'current'

  return (
    <div>
      <PageHeader
        title="Coroinhas"
        description="Cadastro de quem serve no altar, com responsáveis e o histórico de cada um."
        actions={
          <Can permission="coroinhas.write">
            <Button asChild>
              <Link to="/coroinhas/novo">
                <Plus />
                Cadastrar coroinha
              </Link>
            </Button>
          </Can>
        }
      />
      <Toolbar>
        <SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar pelo nome" />
        <Segmented
          label="Situação"
          value={view}
          onChange={(next) => set({ view: next })}
          options={Object.entries(views).map(([value, item]) => ({ value: value as View, label: item.label }))}
          className="overflow-x-auto"
        />
        <CommunityFilter value={values.community} onChange={(community) => set({ community })} />
        {query.data ? <span className="tabular text-sm text-muted sm:ml-auto">{query.data.total} no total</span> : null}
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          filtered ? (
            <EmptyState compact title="Ninguém encontrado" description="Ajuste a busca, a situação ou a comunidade." action={<Button variant="outline" onClick={() => set({ q: '', view: 'current', community: '' })}>Limpar filtros</Button>} />
          ) : (
            <EmptyState
              icon={UsersRound}
              title="Nenhum coroinha cadastrado"
              description="Cadastre quem serve na pastoral para começar a montar as escalas."
              action={
                <Can permission="coroinhas.write">
                  <Button asChild>
                    <Link to="/coroinhas/novo">Cadastrar coroinha</Link>
                  </Button>
                </Can>
              }
            />
          )
        }
      >
        <Table>
          <thead>
            <tr>
              <Th>Nome</Th>
              <Th className="hidden md:table-cell">Idade</Th>
              <Th className="hidden lg:table-cell">Responsável</Th>
              <Th className="hidden sm:table-cell">Contato</Th>
              <Th className="hidden xl:table-cell">Na pastoral desde</Th>
              <Th>Situação</Th>
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map((person) => (
              <tr
                key={person.id}
                className="cursor-pointer transition-colors hover:bg-surface-2/60"
                onClick={() => navigate(`/coroinhas/${person.id}`)}
              >
                <Td>
                  <Link to={`/coroinhas/${person.id}`} className="flex items-center gap-3 font-medium text-ink outline-none" onClick={(event) => event.stopPropagation()}>
                    <Avatar name={person.fullName} className="size-8 shrink-0 text-sm" />
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="leading-snug">{person.fullName}</span>
                      <ChapelTag chapel={person.chapel} />
                    </span>
                  </Link>
                </Td>
                <Td className="tabular hidden text-ink-2 md:table-cell">{person.birthDate ? `${ageFrom(person.birthDate)} anos` : <span className="text-muted">—</span>}</Td>
                <Td className="hidden text-ink-2 lg:table-cell">{person.guardianName ?? <span className="text-muted">—</span>}</Td>
                <Td className="tabular hidden text-ink-2 sm:table-cell">
                  {formatPhone(person.phone) ?? formatPhone(person.guardianPhone) ?? <span className="text-muted">—</span>}
                </Td>
                <Td className="tabular hidden text-ink-2 xl:table-cell">{formatDate(person.joinedAt)}</Td>
                <Td>{person.archivedAt ? <Badge>Arquivado</Badge> : <StatusBadge kind="person" value={person.status} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>
    </div>
  )
}
