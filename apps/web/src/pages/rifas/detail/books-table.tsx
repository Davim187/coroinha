import { formatRanges, type RaffleBookView, type RaffleDetail } from '@coroinha/contracts'
import { Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/status'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { formatMoney, todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

/** Aba "Blocos" da planilha: quanto de cada bloco já foi prestado e o que foi entregue ao tesoureiro. */
export function BooksTable({ campaign, readOnly, onChanged }: { campaign: RaffleDetail; readOnly: boolean; onChanged: () => Promise<void> }) {
  const treasurer = campaign.treasurerName ? `a ${campaign.treasurerName}` : 'ao tesoureiro'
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
    <div className="overflow-x-auto panel">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead>
          <tr className="bg-surface-2 text-sm text-muted">
            <th className="border-b border-line px-3 py-2 text-left font-medium">Bloco</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Faixa</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Situação</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Prestadas (de {campaign.blockSize})</th>
            <th className="border-b border-line px-3 py-2 text-left font-medium">Faltam prestar contas</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Entregues</th>
            <th className="border-b border-line px-3 py-2 text-right font-medium">Valor (R$)</th>
            <th className="border-b border-l border-line px-3 py-2 text-left font-medium">Entregue {treasurer}?</th>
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
                    Entregue {treasurer}
                  </Badge>
                ) : (
                  <StatusBadge kind="book" value={book.status} />
                )}
              </td>
              <td className="tabular border-b border-line px-3 py-2 text-right">{book.settled}</td>
              <td className="tabular border-b border-line px-3 py-2 text-ink-2">
                {book.pendingRanges.length ? formatRanges(book.pendingRanges) : <span className="text-muted">—</span>}
                {book.distributed < book.size ? <span className="ml-1 text-sm text-muted">({book.size - book.distributed} sem dono)</span> : null}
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
                    className="h-8 rounded-mark border border-transparent bg-transparent px-2 text-sm text-ink outline-none hover:border-line-strong focus:border-ring"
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
            <td colSpan={3} className="px-3 py-2.5">Total de {campaign.books.length} blocos</td>
            <td className="tabular px-3 py-2.5 text-right">{totals.settled}</td>
            <td />
            <td className="tabular px-3 py-2.5 text-right">{totals.distributed}</td>
            <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(totals.value.toFixed(2))}</td>
            <td colSpan={3} className="border-l border-line px-3 py-2.5 text-sm font-normal text-ink-2">
              Entregue: <span className="font-semibold text-ink">{formatMoney(campaign.summary.deliveredAmount)}</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
