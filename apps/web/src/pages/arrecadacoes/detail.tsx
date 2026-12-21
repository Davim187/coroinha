import type { FundraisingDetail, TransactionType } from '@coroinha/contracts'
import { transactionSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, CalendarClock, FileDown, FileSpreadsheet, MoreHorizontal, Pencil, Plus, Tag, Trash2, UserMinus, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { CoroinhaPicker, type PickedCoroinha } from '@/components/coroinha-picker'
import { List, ListRow, MetaItem, Figures, Table, Td, Th } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Dialog, SheetContent } from '@/components/ui/dialog'
import { Checkbox, Input } from '@/components/ui/input'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { Segmented } from '@/components/ui/segmented'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, downloadFile } from '@/lib/api'
import { formatDate, formatMoney, formatPercent, todayInput } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'

type Transaction = FundraisingDetail['transactions'][number]

export function FundraisingDetailPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['fundraising', id], queryFn: () => api<FundraisingDetail>(`/api/fundraisings/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Detail campaign={query.data} /> : null}
    </QueryBoundary>
  )
}

function Detail({ campaign }: { campaign: FundraisingDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const canWrite = can('fundraising.write')
  const open = campaign.status === 'ONGOING'
  const [sheet, setSheet] = useState<{ editing: Transaction | null } | null>(null)
  const [person, setPerson] = useState<PickedCoroinha | null>(null)
  const remove = useConfirm()
  const key = ['fundraising', campaign.id]
  const invalidate = [key, ['fundraisings'], ['dashboard']]

  const addParticipant = useAction((picked: PickedCoroinha) => api(`/api/fundraisings/${campaign.id}/participants`, json('POST', { coroinhaId: picked.id })), {
    success: 'Participante adicionado.',
    invalidate,
    onSuccess: () => setPerson(null),
  })
  const removeParticipant = useAction((coroinhaId: string) => api(`/api/fundraisings/${campaign.id}/participants/${coroinhaId}`, json('DELETE')), {
    success: 'Participante removido.',
    invalidate,
  })
  const destroy = useAction(() => api(`/api/fundraisings/${campaign.id}`, json('DELETE')), {
    success: 'Arrecadação excluída.',
    invalidate: [['fundraisings'], ['dashboard']],
    onSuccess: () => navigate('/arrecadacoes', { replace: true }),
  })

  function download(kind: 'csv' | 'pdf') {
    downloadFile(`/api/fundraisings/${campaign.id}/export.${kind}`, `arrecadacao-${campaign.name}.${kind}`).catch((error) =>
      toast.error(errorMessage(error, 'Não foi possível exportar.')),
    )
  }

  const totals = campaign.totals
  const revisionsByTransaction = new Map<string, number>()
  for (const revision of campaign.revisions) revisionsByTransaction.set(revision.transactionId, (revisionsByTransaction.get(revision.transactionId) ?? 0) + 1)

  return (
    <div>
      <PageHeader
        back={{ to: '/arrecadacoes', label: 'Arrecadações' }}
        title={campaign.name}
        description={campaign.description ?? undefined}
        meta={
          <>
            <StatusBadge kind="fundraising" value={campaign.status} />
            <MetaItem icon={Tag}>{campaign.category}</MetaItem>
            <MetaItem icon={CalendarClock}>
              {formatDate(campaign.startsAt)}
              {campaign.endsAt ? ` a ${formatDate(campaign.endsAt)}` : ' em diante'}
            </MetaItem>
          </>
        }
        actions={
          <>
            {canWrite && open ? (
              <Button onClick={() => setSheet({ editing: null })}>
                <Plus />
                Novo lançamento
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Mais ações">
                  <MoreHorizontal />
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                {canWrite ? (
                  <DropdownItem asChild>
                    <Link to={`/arrecadacoes/${campaign.id}/editar`}>
                      <Pencil />
                      Editar arrecadação
                    </Link>
                  </DropdownItem>
                ) : null}
                <DropdownItem icon={<FileDown />} onSelect={() => download('pdf')}>
                  Demonstrativo (PDF)
                </DropdownItem>
                <DropdownItem icon={<FileSpreadsheet />} onSelect={() => download('csv')}>
                  Lançamentos (CSV)
                </DropdownItem>
                {canWrite ? (
                  <>
                    <DropdownSeparator />
                    <DropdownItem icon={<Trash2 />} danger onSelect={remove.ask}>
                      Excluir arrecadação
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </DropdownMenu>
          </>
        }
      />

      <Figures
        className="mb-6"
        items={[
          { label: 'Saldo', value: formatMoney(totals.balance), tone: totals.balance.startsWith('-') ? 'danger' : undefined, hint: totals.goalAmount ? `${formatPercent(totals.goalPercent ?? 0)} da meta de ${formatMoney(totals.goalAmount)}` : undefined },
          { label: 'Entradas', value: formatMoney(totals.income), tone: 'success' },
          { label: 'Saídas', value: formatMoney(totals.expense) },
          { label: 'Participantes', value: totals.participantCount, hint: 'coroinhas envolvidos' },
        ]}
      />

      <Tabs defaultValue="lancamentos">
        <TabsList className="mb-4">
          <TabsTrigger value="lancamentos" count={campaign.transactions.length}>Lançamentos</TabsTrigger>
          <TabsTrigger value="participantes" count={campaign.participants.length}>Participantes</TabsTrigger>
        </TabsList>

        <TabsContent value="lancamentos">
          {campaign.transactions.length === 0 ? (
            <EmptyState
              compact
              title="Nenhum lançamento"
              description="Registre cada entrada ou saída de dinheiro desta campanha."
              action={canWrite && open ? <Button onClick={() => setSheet({ editing: null })}>Novo lançamento</Button> : null}
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Data</Th>
                  <Th>Descrição</Th>
                  <Th className="hidden md:table-cell">Coroinha</Th>
                  <Th className="hidden lg:table-cell">Lançado por</Th>
                  <Th align="right">Valor</Th>
                  {canWrite ? <Th className="w-10" /> : null}
                </tr>
              </thead>
              <tbody>
                {campaign.transactions.map((item) => (
                  <tr key={item.id}>
                    <Td className="tabular whitespace-nowrap text-ink-2">{formatDate(item.date)}</Td>
                    <Td>
                      <span className="flex items-center gap-2">
                        {item.type === 'INCOME' ? <ArrowDownLeft className="size-4 shrink-0 text-success" /> : <ArrowUpRight className="size-4 shrink-0 text-danger" />}
                        {item.description}
                      </span>
                      {revisionsByTransaction.get(item.id) ? <span className="mt-0.5 block pl-6 text-sm text-muted">corrigido {revisionsByTransaction.get(item.id)}×</span> : null}
                    </Td>
                    <Td className="hidden text-ink-2 md:table-cell">{item.coroinhaName ?? <span className="text-muted">—</span>}</Td>
                    <Td className="hidden text-ink-2 lg:table-cell">{item.recordedBy}</Td>
                    <Td align="right" className={cn('font-medium whitespace-nowrap', item.type === 'INCOME' ? 'text-success' : 'text-danger')}>
                      {item.type === 'EXPENSE' ? '−' : '+'} {formatMoney(item.amount)}
                    </Td>
                    {canWrite ? (
                      <Td className="py-2">
                        <Button variant="ghost" size="icon-sm" aria-label="Corrigir lançamento" disabled={!open && !can('admin')} onClick={() => setSheet({ editing: item })}>
                          <Pencil />
                        </Button>
                      </Td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="participantes">
          {canWrite && open ? (
            <div className="mb-4 flex max-w-lg gap-2">
              <CoroinhaPicker className="flex-1" value={person} onChange={setPerson} exclude={campaign.participants.map((item) => item.coroinhaId)} placeholder="Adicionar coroinha" />
              <Button disabled={!person} loading={addParticipant.isPending} onClick={() => person && addParticipant.mutate(person)}>
                Adicionar
              </Button>
            </div>
          ) : null}
          {campaign.participants.length === 0 ? (
            <EmptyState compact icon={UsersRound} title="Ninguém participando ainda" description="Adicione os coroinhas que ajudaram nesta arrecadação." />
          ) : (
            <List>
              {campaign.participants.map((item) => (
                <ListRow
                  key={item.id}
                  leading={<Avatar name={item.coroinhaName} className="size-8 text-sm" />}
                  title={<Link to={`/coroinhas/${item.coroinhaId}`} className="hover:underline">{item.coroinhaName}</Link>}
                  subtitle={item.note ?? undefined}
                  trailing={
                    canWrite && open ? (
                      <Button variant="ghost" size="icon-sm" aria-label={`Remover ${item.coroinhaName}`} onClick={() => removeParticipant.mutate(item.coroinhaId)}>
                        <UserMinus />
                      </Button>
                    ) : null
                  }
                />
              ))}
            </List>
          )}
        </TabsContent>
      </Tabs>

      <TransactionSheet campaignId={campaign.id} state={sheet} onClose={() => setSheet(null)} />

      <ConfirmDialog
        open={remove.open}
        onOpenChange={remove.setOpen}
        title="Excluir esta arrecadação?"
        description="A campanha, os participantes e todos os lançamentos serão apagados. Não dá para desfazer."
        confirmLabel="Excluir"
        danger
        pending={destroy.isPending}
        onConfirm={() => destroy.mutateAsync()}
      />
    </div>
  )
}

type Values = { type: TransactionType; amount: string; date: string; description: string; addParticipant: boolean; correctionNote: string }

function TransactionSheet({ campaignId, state, onClose }: { campaignId: string; state: { editing: Transaction | null } | null; onClose: () => void }) {
  const editing = state?.editing ?? null
  const [person, setPerson] = useState<PickedCoroinha | null>(null)
  const form = useForm<Values>({ resolver: zodResolver(transactionSchema) as unknown as Resolver<Values> })
  useEffect(() => {
    if (!state) return
    form.reset({
      type: editing?.type ?? 'INCOME',
      amount: editing?.amount.replace('.', ',') ?? '',
      date: editing?.date ?? todayInput(),
      description: editing?.description ?? '',
      addParticipant: true,
      correctionNote: '',
    })
    setPerson(editing?.coroinhaId ? { id: editing.coroinhaId, name: editing.coroinhaName ?? '' } : null)
  }, [state, editing, form])
  const save = useAction(
    (values: Values) =>
      api(
        editing ? `/api/fundraisings/${campaignId}/transactions/${editing.id}` : `/api/fundraisings/${campaignId}/transactions`,
        json(editing ? 'PATCH' : 'POST', { ...values, coroinhaId: person?.id ?? null, correctionNote: editing ? values.correctionNote : null }),
      ),
    {
      success: editing ? 'Lançamento corrigido.' : 'Lançamento registrado.',
      invalidate: [['fundraising', campaignId], ['fundraisings'], ['dashboard']],
      onSuccess: onClose,
    },
  )
  const type = form.watch('type')
  const errors = form.formState.errors
  return (
    <Dialog open={state !== null} onOpenChange={(value) => !value && onClose()}>
      <SheetContent
        title={editing ? 'Corrigir lançamento' : 'Novo lançamento'}
        description={editing ? 'O valor anterior fica guardado no histórico de correções.' : 'Entradas somam ao saldo; saídas subtraem.'}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" form="transaction-form" loading={save.isPending}>
              {editing ? 'Salvar correção' : 'Registrar'}
            </Button>
          </>
        }
      >
        <form id="transaction-form" noValidate className="grid grid-cols-1 gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <Segmented
            label="Tipo"
            value={type}
            onChange={(value) => form.setValue('type', value)}
            options={[
              { value: 'INCOME', label: 'Entrada' },
              { value: 'EXPENSE', label: 'Saída' },
            ]}
            className="w-full [&>button]:flex-1"
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Valor (R$)" error={errors.amount?.message}>
              <Input inputMode="decimal" placeholder="0,00" autoFocus {...form.register('amount')} />
            </Field>
            <Field label="Data" error={errors.date?.message}>
              <Input type="date" {...form.register('date')} />
            </Field>
          </div>
          <Field label="Descrição" error={errors.description?.message}>
            <Input placeholder={type === 'INCOME' ? 'Venda de bolos no domingo' : 'Compra de material'} {...form.register('description')} />
          </Field>
          <Field label="Coroinha" optional hint="Se a contribuição foi de alguém específico.">
            <CoroinhaPicker value={person} onChange={setPerson} />
          </Field>
          {person && !editing ? <Checkbox label="Contar como participante da arrecadação" {...form.register('addParticipant')} /> : null}
          {editing ? (
            <Field label="Motivo da correção" error={errors.correctionNote?.message}>
              <Input placeholder="Valor digitado errado" {...form.register('correctionNote', { required: 'Informe o motivo da correção.', minLength: { value: 3, message: 'Informe o motivo da correção.' } })} />
            </Field>
          ) : null}
        </form>
      </SheetContent>
    </Dialog>
  )
}
