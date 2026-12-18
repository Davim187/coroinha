import type { FormAnswer, FormDetail, FormResponseView, Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileSpreadsheet, Inbox, Link2, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { DescriptionList, Stat, Table, Td, Th } from '@/components/data'
import { PageHeader, SectionTitle } from '@/components/layout'
import { Pager } from '@/components/pager'
import { SearchBox } from '@/components/search-box'
import { DetailSkeleton, EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, SheetContent } from '@/components/ui/dialog'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { api, downloadFile, withQuery } from '@/lib/api'
import { formatDate, formatDateTime } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'
import { useSearchState } from '@/lib/use-search-state'
import { copyFormLink, publicFormUrl } from './list'

const PAGE_SIZE = 25
const TABLE_COLUMNS = 4

export function FormDetailPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['form', id], queryFn: () => api<FormDetail>(`/api/forms/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Detail form={query.data} /> : null}
    </QueryBoundary>
  )
}

function display(field: FormDetail['fields'][number] | undefined, value: FormAnswer | undefined) {
  if (value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ')
  if (field?.type === 'DATE') return formatDate(value)
  if (field?.type === 'MONEY') return `R$ ${value}`
  return value
}

function Detail({ form }: { form: FormDetail }) {
  const navigate = useNavigate()
  const can = useCan()
  const canWrite = can('forms.write')
  const { values, page, set } = useSearchState({ q: '' })
  const [selected, setSelected] = useState<FormResponseView | null>(null)
  const removeForm = useConfirm()
  const removeResponse = useConfirm()

  const responses = useQuery({
    queryKey: ['form-responses', form.id, values, page],
    queryFn: () => api<Paginated<FormResponseView>>(withQuery(`/api/forms/${form.id}/responses`, { ...values, page, pageSize: PAGE_SIZE })),
    placeholderData: (previous) => previous,
  })

  const deleteForm = useAction(() => api(`/api/forms/${form.id}`, json('DELETE')), {
    success: 'Formulário excluído.',
    invalidate: [['forms']],
    onSuccess: () => navigate('/formularios', { replace: true }),
  })
  const deleteResponse = useAction((responseId: string) => api(`/api/forms/${form.id}/responses/${responseId}`, json('DELETE')), {
    success: 'Resposta excluída.',
    invalidate: [['form-responses', form.id], ['form', form.id], ['forms']],
    onSuccess: () => setSelected(null),
  })

  const columns = form.fields.slice(0, TABLE_COLUMNS)

  return (
    <div>
      <PageHeader
        back={{ to: '/formularios', label: 'Formulários' }}
        title={form.title}
        description={form.description ?? undefined}
        meta={<StatusBadge kind="form" value={form.status} />}
        actions={
          <>
            {form.status === 'OPEN' ? (
              <>
                <Button variant="outline" onClick={() => void copyFormLink(form.slug)}>
                  <Link2 />
                  Copiar link
                </Button>
                <Button variant="outline" asChild>
                  <a href={publicFormUrl(form.slug)} target="_blank" rel="noreferrer">
                    <ExternalLink />
                    Abrir
                  </a>
                </Button>
              </>
            ) : null}
            {canWrite ? (
              <Button asChild>
                <Link to={`/formularios/${form.id}/editar`}>
                  <Pencil />
                  Editar
                </Link>
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Mais ações">
                  <MoreHorizontal />
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                <DropdownItem
                  icon={<FileSpreadsheet />}
                  disabled={form.responseCount === 0}
                  onSelect={() => void downloadFile(`/api/forms/${form.id}/responses?format=csv`, `respostas-${form.slug}.csv`)}
                >
                  Exportar respostas (CSV)
                </DropdownItem>
                {canWrite ? (
                  <>
                    <DropdownSeparator />
                    <DropdownItem danger icon={<Trash2 />} onSelect={removeForm.ask}>
                      Excluir formulário
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </DropdownMenu>
          </>
        }
      />

      {form.status === 'DRAFT' ? (
        <p className="mb-6 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
          Este formulário é um rascunho: o link só passa a funcionar quando a situação for “Recebendo respostas”.
        </p>
      ) : null}

      <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Respostas" value={form.responseCount} />
        <Stat label="Perguntas" value={form.fields.length} />
        <Stat label="Última resposta" value={<span className="text-[20px]">{form.lastResponseAt ? formatDateTime(form.lastResponseAt) : '—'}</span>} />
      </div>

      <SectionTitle title="Respostas" actions={<SearchBox value={values.q} onChange={(q) => set({ q })} placeholder="Buscar nas respostas" />} />
      <QueryBoundary
        query={responses}
        isEmpty={responses.data?.items.length === 0}
        empty={
          <EmptyState
            icon={Inbox}
            compact
            title={values.q ? 'Nenhuma resposta encontrada' : 'Nenhuma resposta ainda'}
            description={form.status === 'OPEN' ? 'Compartilhe o link para começar a receber respostas.' : undefined}
          />
        }
      >
        <Table>
          <thead>
            <tr>
              <Th>Enviada em</Th>
              {columns.map((field) => (
                <Th key={field.id} className="max-w-56 truncate">
                  {field.label}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {responses.data?.items.map((item) => (
              <tr key={item.id} className="cursor-pointer transition-colors hover:bg-surface-2/60" onClick={() => setSelected(item)}>
                <Td className="tabular whitespace-nowrap text-muted">
                  <button type="button" className="text-left hover:text-ink focus-visible:underline focus-visible:outline-none" onClick={() => setSelected(item)}>
                    {formatDateTime(item.createdAt)}
                  </button>
                </Td>
                {columns.map((field) => (
                  <Td key={field.id} className="max-w-56 truncate">
                    {display(field, item.answers[field.id])}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
        <Pager page={page} pageSize={PAGE_SIZE} total={responses.data?.total ?? 0} onPage={(next) => set({ page: next })} />
      </QueryBoundary>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        {selected ? (
          <SheetContent
            title="Resposta"
            description={`Enviada em ${formatDateTime(selected.createdAt)}${selected.submittedBy ? ` por ${selected.submittedBy}` : ''}`}
            footer={
              canWrite ? (
                <Button variant="danger-ghost" onClick={removeResponse.ask}>
                  <Trash2 />
                  Excluir resposta
                </Button>
              ) : undefined
            }
          >
            <DescriptionList
              className="sm:grid-cols-1"
              items={form.fields.map((field) => ({ label: field.label, value: display(field, selected.answers[field.id]) }))}
            />
          </SheetContent>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={removeResponse.open}
        onOpenChange={removeResponse.setOpen}
        title="Excluir esta resposta?"
        description="A resposta some da lista e da exportação. Não dá para desfazer."
        confirmLabel="Excluir resposta"
        danger
        pending={deleteResponse.isPending}
        onConfirm={() => selected && deleteResponse.mutateAsync(selected.id)}
      />
      <ConfirmDialog
        open={removeForm.open}
        onOpenChange={removeForm.setOpen}
        title="Excluir o formulário?"
        description={`“${form.title}” e ${form.responseCount === 1 ? 'a resposta recebida' : `as ${form.responseCount} respostas recebidas`} serão apagados. Não dá para desfazer.`}
        confirmLabel="Excluir formulário"
        danger
        pending={deleteForm.isPending}
        onConfirm={() => deleteForm.mutateAsync()}
      />
    </div>
  )
}
