import type { FormSummary, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { ClipboardList, Link2, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Can } from '@/components/access'
import { PageHeader, Toolbar } from '@/components/layout'
import { Pager } from '@/components/pager'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { api, withQuery } from '@/lib/api'
import { formatDateTime, plural } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'

const PAGE_SIZE = 12

export function publicFormUrl(slug: string) {
  return `${window.location.origin}/f/${slug}`
}

export async function copyFormLink(slug: string) {
  try {
    await navigator.clipboard.writeText(publicFormUrl(slug))
    toast.success('Link copiado.')
  } catch {
    toast.error('Não foi possível copiar. Copie o endereço manualmente: ' + publicFormUrl(slug))
  }
}

export function FormsPage() {
  const { values, page, set } = useSearchState({ q: '', status: '' })
  const query = useQuery({
    queryKey: ['forms', values, page],
    queryFn: () => api<Paginated<FormSummary>>(withQuery('/api/forms', { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })
  const newButton = (
    <Can permission="forms.write">
      <Button asChild>
        <Link to="/formularios/novo">
          <Plus />
          Novo formulário
        </Link>
      </Button>
    </Can>
  )
  return (
    <div>
      <PageHeader
        title="Formulários"
        description="Monte formulários de inscrição, contribuição e o que mais precisar. Compartilhe o link e acompanhe as respostas aqui."
        actions={newButton}
      />
      <Toolbar>
        <Segmented
          label="Situação"
          value={values.status as '' | 'DRAFT' | 'OPEN' | 'CLOSED'}
          onChange={(status) => set({ status })}
          options={[
            { value: '', label: 'Todos' },
            { value: 'OPEN', label: 'Recebendo' },
            { value: 'DRAFT', label: 'Rascunhos' },
            { value: 'CLOSED', label: 'Encerrados' },
          ]}
        />
        <SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar formulário" />
      </Toolbar>
      <QueryBoundary
        query={query}
        isEmpty={query.data?.items.length === 0}
        empty={
          <EmptyState
            icon={ClipboardList}
            title={values.q || values.status ? 'Nada nesse filtro' : 'Nenhum formulário ainda'}
            description="Comece por um modelo pronto, como cadastro de coroinha ou registro de contribuição."
            action={newButton}
          />
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {query.data?.items.map((item) => (
            <article key={item.id} className="relative flex flex-col rounded-card border border-line/70 bg-surface p-5 shadow-sm dark:border-line transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <Link to={`/formularios/${item.id}`} className="min-w-0 after:absolute after:inset-0">
                  <p className="truncate text-[15px] font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{plural(item.fieldCount, 'pergunta', 'perguntas')}</p>
                </Link>
                <StatusBadge kind="form" value={item.status} />
              </div>
              {item.description ? <p className="mt-3 line-clamp-2 text-sm text-muted">{item.description}</p> : null}
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <div>
                  <p className="tabular font-figure text-[26px] leading-tight text-ink">{item.responseCount}</p>
                  <p className="text-xs text-muted">
                    {item.responseCount === 1 ? 'resposta' : 'respostas'}
                    {item.lastResponseAt ? ` · última em ${formatDateTime(item.lastResponseAt)}` : ''}
                  </p>
                </div>
                {item.status === 'OPEN' ? (
                  <Button variant="outline" size="sm" className="relative z-10" onClick={() => void copyFormLink(item.slug)}>
                    <Link2 />
                    Copiar link
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>
    </div>
  )
}
