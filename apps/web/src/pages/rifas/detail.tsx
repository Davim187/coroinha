import { formatRanges, parseBookNumbers, type RaffleBookView, type RaffleDetail } from '@coroinha/contracts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileDown, FileSpreadsheet, Gift, HandCoins, MoreHorizontal, PackagePlus, Pencil, Trash2, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { MetaItem, Stat } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, downloadFile } from '@/lib/api'
import { formatDateTime, formatMoney, plural, todayInput } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'
import { evaluate, ParticipantsSheet, rowOf, sameRow, toPayload, type Row } from './sheet'

export function RaffleDetailPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['raffle', id], queryFn: () => api<RaffleDetail>(`/api/raffles/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Detail campaign={query.data} /> : null}
    </QueryBoundary>
  )
}

let newRowCounter = 0

function Detail({ campaign }: { campaign: RaffleDetail }) {
  const can = useCan()
  const client = useQueryClient()
  const navigate = useNavigate()
  const canWrite = can('raffles.write')
  const closed = campaign.status === 'CLOSED'
  const readOnly = !canWrite || closed
  const treasurer = campaign.treasurerName || 'tesoureiro'

  const baseRows = useMemo(() => new Map(campaign.participants.map((person) => [person.id, rowOf(person)])), [campaign.participants])
  const [rows, setRows] = useState<Row[]>(() => campaign.participants.map(rowOf))
  const [saving, setSaving] = useState(false)
  const [booksOpen, setBooksOpen] = useState(false)
  const [removing, setRemoving] = useState<Row | null>(null)
  const remove = useConfirm()

  useEffect(() => {
    setRows((current) => {
      const fresh = current.filter((row) => !row.id)
      return [...campaign.participants.map(rowOf), ...fresh]
    })
  }, [campaign.participants])

  const pending = rows.filter((row) => !row.id || !sameRow(baseRows.get(row.id)!, row))
  const invalid = pending.filter((row) => !evaluate(row, campaign.blockSize).valid)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => pending.length > 0 && currentLocation.pathname !== nextLocation.pathname)

  async function refresh() {
    await Promise.all(['raffle', 'raffles', 'dashboard', 'coroinha'].map((key) => client.invalidateQueries({ queryKey: [key] })))
  }

  function setRow(key: string, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function addRow() {
    newRowCounter += 1
    const due = campaign.participants.find((person) => person.dueDate)?.dueDate ?? ''
    setRows((current) => [
      ...current,
      { key: `new-${newRowCounter}`, id: null, coroinhaId: null, name: '', rangesText: '', dueDate: due, settlement: 'no', pix: '', cash: '', notes: '' },
    ])
    setTimeout(() => document.querySelector<HTMLButtonElement>('tbody tr:last-child [aria-haspopup="dialog"]')?.click(), 50)
  }

  async function saveAll() {
    setSaving(true)
    let done = 0
    try {
      for (const row of pending) {
        const body = JSON.stringify(toPayload(row, campaign.blockSize))
        if (row.id) await api(`/api/raffles/${campaign.id}/participants/${row.id}`, { method: 'PATCH', body })
        else {
          await api(`/api/raffles/${campaign.id}/participants`, { method: 'POST', body })
          setRows((current) => current.filter((item) => item.key !== row.key))
        }
        done += 1
      }
      toast.success(`${plural(done, 'linha salva', 'linhas salvas')}.`)
    } catch (error) {
      const failed = pending[done]
      toast.error(`${failed?.name ? `${failed.name}: ` : ''}${errorMessage(error, 'Não foi possível salvar.')}`)
    } finally {
      setSaving(false)
      await refresh()
    }
  }

  const removeParticipant = useAction((row: Row) => api(`/api/raffles/${campaign.id}/participants/${row.id}`, json('DELETE')), {
    success: 'Retirado da rifa.',
    onSuccess: refresh,
  })
  const destroy = useAction(() => api(`/api/raffles/${campaign.id}`, json('DELETE')), {
    success: 'Rifa excluída.',
    invalidate: [['raffles'], ['dashboard']],
    onSuccess: () => navigate('/rifas', { replace: true }),
  })

  function askRemove(row: Row) {
    if (!row.id) return setRows((current) => current.filter((item) => item.key !== row.key))
    setRemoving(row)
  }

  function download(kind: 'csv' | 'pdf') {
    downloadFile(`/api/raffles/${campaign.id}/export.${kind}`, `rifa-${campaign.name}.${kind}`).catch((error) => toast.error(errorMessage(error, 'Não foi possível exportar.')))
  }

  const summary = campaign.summary

  return (
    <div className={cn(pending.length > 0 && 'pb-20')}>
      <PageHeader
        back={{ to: '/rifas', label: 'Rifas' }}
        title={campaign.name}
        meta={
          <>
            <StatusBadge kind="raffle" value={campaign.status} />
            <MetaItem icon={Gift}>{campaign.prize}</MetaItem>
            <MetaItem icon={HandCoins}>
              {formatMoney(campaign.unitPrice)} a cartela · blocos de {campaign.blockSize}
            </MetaItem>
            {campaign.treasurerName ? <MetaItem icon={UserRound}>Tesoureiro: {campaign.treasurerName}</MetaItem> : null}
          </>
        }
        actions={
          <>
            {!readOnly ? (
              <Button variant="outline" onClick={() => setBooksOpen(true)}>
                <PackagePlus />
                Cadastrar blocos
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
                    <Link to={`/rifas/${campaign.id}/editar`}>
                      <Pencil />
                      Editar rifa
                    </Link>
                  </DropdownItem>
                ) : null}
                <DropdownItem icon={<FileDown />} onSelect={() => download('pdf')}>
                  Prestação de contas (PDF)
                </DropdownItem>
                <DropdownItem icon={<FileSpreadsheet />} onSelect={() => download('csv')}>
                  Baixar planilha (CSV)
                </DropdownItem>
                {canWrite ? (
                  <>
                    <DropdownSeparator />
                    <DropdownItem icon={<Trash2 />} danger onSelect={remove.ask}>
                      Excluir rifa
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat
          label="Coroinhas"
          value={summary.participants}
          hint={`${summary.received} receberam · ${summary.notReceived} ainda não`}
        />
        <Stat
          label="Prestaram contas"
          value={
            <>
              {summary.settledParticipants}
              <span className="text-base text-muted"> / {summary.received}</span>
            </>
          }
          tone={summary.pendingParticipants ? 'warning' : 'success'}
          hint={summary.pendingParticipants ? `faltam ${summary.pendingParticipants}${summary.lostParticipants ? ` · ${summary.lostParticipants} perderam` : ''}` : 'todos em dia'}
        />
        <Stat
          label="Arrecadado"
          value={formatMoney(summary.amountTotal)}
          tone="success"
          hint={`Pix ${formatMoney(summary.amountPix)} · espécie ${formatMoney(summary.amountCash)}`}
        />
        <Stat
          label={`Entregue ao ${treasurer}`}
          value={formatMoney(summary.deliveredAmount)}
          hint={`${formatMoney(summary.inHandAmount)} em mãos`}
          tone={Number(summary.inHandAmount) > 0 ? 'warning' : undefined}
        />
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-2">
        <span className="tabular">
          <span className="font-semibold text-ink">{summary.ticketsDistributed}</span> de {summary.ticketsTotal} cartelas entregues
        </span>
        <Progress className="w-40" value={summary.ticketsTotal ? (summary.ticketsDistributed / summary.ticketsTotal) * 100 : 0} />
        {summary.goalAmount ? (
          <span className="tabular">
            Meta {formatMoney(summary.goalAmount)} · <span className="font-semibold text-ink">{summary.goalPercent}%</span>
          </span>
        ) : null}
      </div>

      {campaign.books.length === 0 ? (
        <EmptyState
          icon={PackagePlus}
          title="Cadastre os blocos da rifa"
          description={`Informe os números dos blocos que vocês pegaram, por exemplo 37-43, 63-65. Cada bloco tem ${campaign.blockSize} cartelas.`}
          action={!readOnly ? <Button onClick={() => setBooksOpen(true)}>Cadastrar blocos</Button> : null}
        />
      ) : (
        <Tabs defaultValue="coroinhas">
          <TabsList className="mb-4">
            <TabsTrigger value="coroinhas" count={campaign.participants.length}>Coroinhas</TabsTrigger>
            <TabsTrigger value="blocos" count={campaign.books.length}>Blocos</TabsTrigger>
            <TabsTrigger value="cartelas">Cartelas por bloco</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
          </TabsList>
          <TabsContent value="coroinhas">
            <ParticipantsSheet campaign={campaign} rows={rows} baseRows={baseRows} setRow={setRow} addRow={addRow} onRemove={askRemove} readOnly={readOnly} />
          </TabsContent>
          <TabsContent value="blocos">
            <BooksTable campaign={campaign} readOnly={readOnly} onChanged={refresh} />
          </TabsContent>
          <TabsContent value="cartelas">
            <TicketsByBook campaign={campaign} />
          </TabsContent>
          <TabsContent value="historico">
            {campaign.events.length ? (
              <ol className="overflow-hidden rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
                {campaign.events.map((event) => (
                  <li key={event.id} className="flex flex-col gap-0.5 border-b border-line px-4 py-2.5 last:border-0 sm:flex-row sm:items-center sm:gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">
                      <span className="font-medium text-ink">{event.subject}</span> · {event.action}
                      {event.note ? <span className="text-muted"> — {event.note}</span> : null}
                    </p>
                    <span className="tabular shrink-0 text-xs text-muted">
                      {event.userName} · {formatDateTime(event.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState compact title="Sem alterações registradas" />
            )}
          </TabsContent>
        </Tabs>
      )}

      {pending.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 animate-rise border-t border-line bg-surface/95 backdrop-blur lg:left-[256px]">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 lg:px-10">
            <p className="text-sm text-ink-2">
              {plural(pending.length, 'linha alterada', 'linhas alteradas')}
              {invalid.length ? <span className="text-danger"> · {invalid.length} com erro</span> : null}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setRows(campaign.participants.map(rowOf))} disabled={saving}>
                Descartar
              </Button>
              <Button onClick={saveAll} loading={saving} disabled={invalid.length > 0}>
                Salvar alterações
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <BooksDialog campaign={campaign} open={booksOpen} onOpenChange={setBooksOpen} onSaved={refresh} />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Tirar ${removing?.name ?? ''} da rifa?`}
        description="As cartelas dessa pessoa voltam a ficar sem dono e os valores lançados saem do total."
        confirmLabel="Tirar da rifa"
        danger
        pending={removeParticipant.isPending}
        onConfirm={() => removing && removeParticipant.mutateAsync(removing)}
      />
      <ConfirmDialog
        open={remove.open}
        onOpenChange={remove.setOpen}
        title="Excluir esta rifa?"
        description="Blocos, cartelas, prestações de contas e histórico serão apagados. Não dá para desfazer."
        confirmLabel="Excluir"
        danger
        pending={destroy.isPending}
        onConfirm={() => destroy.mutateAsync()}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Sair sem salvar?"
        description="As mudanças digitadas na planilha serão perdidas."
        confirmLabel="Sair sem salvar"
        danger
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  )
}

function BooksTable({ campaign, readOnly, onChanged }: { campaign: RaffleDetail; readOnly: boolean; onChanged: () => Promise<void> }) {
  const treasurer = campaign.treasurerName || 'tesoureiro'
  const update = useAction(
    (input: { book: RaffleBookView; delivered: boolean; deliveredAt?: string | null }) =>
      api(
        `/api/raffles/${campaign.id}/books/${input.book.id}`,
        json('PATCH', { delivered: input.delivered, deliveredAt: input.delivered ? (input.deliveredAt ?? input.book.deliveredAt ?? todayInput()) : null, deliveredNote: input.book.deliveredNote }),
      ),
    { onSuccess: onChanged },
  )
  const removeBook = useAction((book: RaffleBookView) => api(`/api/raffles/${campaign.id}/books/${book.id}`, json('DELETE')), {
    success: 'Bloco removido.',
    onSuccess: onChanged,
  })
  const totals = campaign.books.reduce(
    (sum, book) => ({ settled: sum.settled + book.settled, distributed: sum.distributed + book.distributed, size: sum.size + book.size, value: sum.value + Number(book.expectedAmount) }),
    { settled: 0, distributed: 0, size: 0, value: 0 },
  )

  return (
    <div className="overflow-x-auto rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead>
          <tr className="bg-surface-2 text-xs text-muted">
            <th className="border-b border-line px-3 py-2 text-left font-medium">Bloco</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Faixa</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Situação</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Prestadas (de {campaign.blockSize})</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Faltam prestar contas</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Entregues</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Valor (R$)</th>
            <th className="border-b border-l border-line px-3 py-2 text-left font-medium">Entregue ao {treasurer}?</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Data da entrega</th>
            <th className="w-10 border-b border-line" />
          </tr>
        </thead>
        <tbody>
          {campaign.books.map((book) => (
            <tr key={book.id} className="hover:bg-surface-2/50">
              <td className="tabular border-b border-line px-3 py-2 font-semibold text-ink">{book.number}</td>
              <td className="tabular border-b border-line px-3 py-2 whitespace-nowrap text-ink-2">{formatRanges([{ start: book.firstNumber, end: book.lastNumber }])}</td>
              <td className="border-b border-line px-3 py-2">
                {book.status === 'PENDING' ? (
                  <span className="text-sm font-medium text-warning">Faltam {book.missing}</span>
                ) : book.status === 'DELIVERED' ? (
                  <Badge tone="success" dot>
                    Entregue ao {treasurer}
                  </Badge>
                ) : (
                  <StatusBadge kind="book" value={book.status} />
                )}
              </td>
              <td className="tabular border-b border-line px-3 py-2 text-right">{book.settled}</td>
              <td className="tabular border-b border-line px-3 py-2 text-ink-2">
                {book.pendingRanges.length ? formatRanges(book.pendingRanges) : <span className="text-muted">—</span>}
                {book.distributed < book.size ? <span className="ml-1 text-xs text-muted">({book.size - book.distributed} sem dono)</span> : null}
              </td>
              <td className="tabular border-b border-line px-3 py-2 text-right">{book.distributed}</td>
              <td className="tabular border-b border-line px-3 py-2 text-right">{formatMoney(book.expectedAmount)}</td>
              <td className="border-b border-l border-line px-3 py-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm has-disabled:cursor-not-allowed">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--success)]"
                    checked={book.delivered}
                    disabled={readOnly || update.isPending}
                    onChange={(event) => update.mutate({ book, delivered: event.target.checked })}
                  />
                  {book.delivered ? 'Sim' : 'Não'}
                </label>
              </td>
              <td className="border-b border-line px-1 py-1">
                {book.delivered ? (
                  <input
                    type="date"
                    defaultValue={book.deliveredAt ?? ''}
                    disabled={readOnly}
                    onBlur={(event) => event.target.value !== (book.deliveredAt ?? '') && update.mutate({ book, delivered: true, deliveredAt: event.target.value || null })}
                    className="h-8 rounded-lg border border-transparent bg-transparent px-2 text-sm text-ink outline-none hover:border-line-strong focus:border-ring"
                    aria-label={`Data de entrega do bloco ${book.number}`}
                  />
                ) : (
                  <span className="px-2 text-muted">—</span>
                )}
              </td>
              <td className="border-b border-line px-1 py-1">
                {!readOnly && book.distributed === 0 ? (
                  <Button variant="ghost" size="icon-sm" aria-label={`Remover bloco ${book.number}`} onClick={() => removeBook.mutate(book)}>
                    <Trash2 />
                  </Button>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-surface-2 font-semibold text-ink">
            <td colSpan={3} className="px-3 py-2.5">Total · {campaign.books.length} blocos</td>
            <td className="tabular px-3 py-2.5 text-right">{totals.settled}</td>
            <td />
            <td className="tabular px-3 py-2.5 text-right">{totals.distributed}</td>
            <td className="tabular px-3 py-2.5 text-right">{formatMoney(totals.value.toFixed(2))}</td>
            <td colSpan={3} className="border-l border-line px-3 py-2.5 text-sm font-normal text-ink-2">
              Entregue: <span className="font-semibold text-ink">{formatMoney(campaign.summary.deliveredAmount)}</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function TicketsByBook({ campaign }: { campaign: RaffleDetail }) {
  const owners = campaign.participants.flatMap((person) => person.ranges.map((range) => ({ ...range, person })))
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {campaign.books.map((book) => {
        const inside = owners
          .filter((item) => item.start <= book.lastNumber && book.firstNumber <= item.end)
          .sort((left, right) => left.start - right.start)
        return (
          <section key={book.id} className="rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <p className="font-semibold text-ink">Bloco {book.number}</p>
              <span className="tabular text-xs text-muted">{formatRanges([{ start: book.firstNumber, end: book.lastNumber }])}</span>
            </header>
            <ul className="px-1 py-1">
              {inside.map((item) => {
                const start = Math.max(item.start, book.firstNumber)
                const end = Math.min(item.end, book.lastNumber)
                const state = item.person.lost ? 'text-danger' : item.person.settled ? 'text-success' : 'text-warning'
                return (
                  <li key={`${item.person.id}-${item.start}`} className="flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm">
                    <span className="tabular w-24 shrink-0 text-ink-2">{formatRanges([{ start, end }])}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">{item.person.name}</span>
                    <span className={cn('size-2 shrink-0 rounded-full bg-current', state)} title={item.person.lost ? 'Perdeu' : item.person.settled ? 'Prestou contas' : 'Falta prestar'} />
                  </li>
                )
              })}
              {inside.length === 0 ? <li className="px-3 py-3 text-sm text-muted">Nenhuma cartela entregue.</li> : null}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function BooksDialog({ campaign, open, onOpenChange, onSaved }: { campaign: RaffleDetail; open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => Promise<void> }) {
  const [text, setText] = useState('')
  useEffect(() => {
    if (open) setText('')
  }, [open])
  const parsed = parseBookNumbers(text)
  const existing = new Set(campaign.books.map((book) => book.number))
  const fresh = parsed.numbers.filter((number) => !existing.has(number))
  const add = useAction(() => api(`/api/raffles/${campaign.id}/books`, json('POST', { numbers: fresh })), {
    success: 'Blocos cadastrados.',
    onSuccess: async () => {
      onOpenChange(false)
      await onSaved()
    },
  })
  const first = fresh[0]
  const last = fresh.at(-1)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Cadastrar blocos" description={`Números dos blocos que vocês pegaram. Cada bloco tem ${campaign.blockSize} cartelas.`}>
        <div className="grid grid-cols-1 gap-4">
          <Field label="Blocos" error={text ? parsed.error ?? undefined : undefined} hint="Ex.: 37-43, 63-65">
            <Input autoFocus value={text} onChange={(event) => setText(event.target.value)} placeholder="37-43, 63-65" />
          </Field>
          {fresh.length && first && last ? (
            <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
              {plural(fresh.length, 'bloco novo', 'blocos novos')}: {fresh.join(', ')}. Cartelas de{' '}
              {String((first - 1) * campaign.blockSize + 1).padStart(4, '0')} a {String(last * campaign.blockSize).padStart(4, '0')} (nos blocos listados).
              {parsed.numbers.length > fresh.length ? ' Os que já existem foram ignorados.' : ''}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={!fresh.length} loading={add.isPending} onClick={() => add.mutate()}>
              Cadastrar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
