import type { RaffleDetail } from '@coroinha/contracts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FileDown, FileSpreadsheet, Gift, HandCoins, MoreHorizontal, PackagePlus, Pencil, Trash2, UserRound } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { Figures, MetaItem } from '@/components/data'
import { PageHeader } from '@/components/layout'
import { SaveBar } from '@/components/save-bar'
import { DetailSkeleton, EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, downloadFile } from '@/lib/api'
import { formatMoney, formatPercent, plural } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'
import { ParticipantsSheet } from '../sheet'
import { evaluate, rowOf, sameRow, toPayload, type Row } from '../sheet/row'
import { BooksDialog } from './books-dialog'
import { BooksTable } from './books-table'
import { History } from './history'
import { TicketsByBook } from './tickets-by-book'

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
  const treasurer = campaign.treasurerName ? `a ${campaign.treasurerName}` : 'ao tesoureiro'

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
              {formatMoney(campaign.unitPrice)} a cartela, blocos de {campaign.blockSize}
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

      <Figures
        className="mb-5"
        items={[
          { label: 'Coroinhas', value: summary.participants, hint: `${summary.received} receberam, ${summary.notReceived} ainda não` },
          { label: 'Prestaram contas', value: `${summary.settledParticipants} de ${summary.received}`, tone: summary.pendingParticipants ? 'warning' : 'success', hint: summary.pendingParticipants ? `faltam ${summary.pendingParticipants}${summary.lostParticipants ? `, ${summary.lostParticipants} ${summary.lostParticipants === 1 ? 'perdeu' : 'perderam'}` : ''}` : 'todos em dia' },
          { label: 'Arrecadado', value: formatMoney(summary.amountTotal), tone: 'success', hint: `Pix ${formatMoney(summary.amountPix)}, espécie ${formatMoney(summary.amountCash)}` },
          { label: `Entregue ${treasurer}`, value: formatMoney(summary.deliveredAmount), hint: `${formatMoney(summary.inHandAmount)} em mãos`, tone: Number(summary.inHandAmount) > 0 ? 'warning' : undefined },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-ink-2">
        <span className="tabular">
          <span className="font-semibold text-ink">{summary.ticketsDistributed}</span> de {summary.ticketsTotal} cartelas entregues
        </span>
        <Progress className="w-40" value={summary.ticketsTotal ? (summary.ticketsDistributed / summary.ticketsTotal) * 100 : 0} />
        {summary.goalAmount ? (
          <span className="tabular">
            Meta {formatMoney(summary.goalAmount)}, <span className="font-semibold text-ink">{formatPercent(summary.goalPercent ?? 0)}</span>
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
            <History events={campaign.events} />
          </TabsContent>
        </Tabs>
      )}

      {pending.length > 0 ? (
        <SaveBar
          message={
            <>
              {plural(pending.length, 'linha alterada', 'linhas alteradas')}
              {invalid.length ? <span className="text-danger">, {invalid.length} com erro</span> : null}
            </>
          }
        >
          <Button variant="ghost" onClick={() => setRows(campaign.participants.map(rowOf))} disabled={saving}>
            Descartar
          </Button>
          <Button onClick={saveAll} loading={saving} disabled={invalid.length > 0}>
            Salvar alterações
          </Button>
        </SaveBar>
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
