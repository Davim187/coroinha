import type { RaffleDetail } from '@coroinha/contracts'
import { MoreHorizontal, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CoroinhaPicker } from '@/components/coroinha-picker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from '@/components/ui/menu'
import { formatDate, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Cell, cell } from './cell'
import { FilterBar } from './filter-bar'
import { applyFilters, countSituations, isFiltered, noFilters } from './filters'
import { centsToApi, evaluate, sameRow, type Row, type Settlement } from './row'

const settlementTone: Record<Settlement, string> = {
  yes: 'text-success',
  no: 'text-warning',
  lost: 'text-danger',
}

/**
 * Aba "Coroinhas" da planilha: quem recebeu quais cartelas, até quando presta contas e
 * quanto entregou em Pix e em espécie.
 */
export function ParticipantsSheet({
  campaign,
  rows,
  baseRows,
  setRow,
  addRow,
  onRemove,
  readOnly,
}: {
  campaign: RaffleDetail
  rows: Row[]
  baseRows: Map<string, Row>
  setRow: (key: string, patch: Partial<Row>) => void
  addRow: () => void
  onRemove: (row: Row) => void
  readOnly: boolean
}) {
  const [filters, setFilters] = useState(noFilters)
  const blockSize = campaign.blockSize
  const evaluated = useMemo(() => rows.map((row, index) => ({ row, index, result: evaluate(row, blockSize) })), [rows, blockSize])
  const visible = useMemo(() => applyFilters(evaluated, filters, blockSize), [evaluated, filters, blockSize])
  const counts = useMemo(() => countSituations(evaluated), [evaluated])
  const filtered = isFiltered(filters)

  const totals = visible.reduce(
    (sum, { result }) => ({ quantity: sum.quantity + result.quantity, pix: sum.pix + result.pix, cash: sum.cash + result.cash }),
    { quantity: 0, pix: 0, cash: 0 },
  )
  const used = useMemo(() => rows.map((row) => row.coroinhaId).filter(Boolean) as string[], [rows])

  return (
    <div>
      <FilterBar campaign={campaign} rows={rows} counts={counts} filters={filters} onChange={setFilters} onAdd={readOnly ? undefined : addRow} />

      <div className="overflow-x-auto panel">
        <table className="w-full min-w-[1320px] border-collapse text-sm">
          <thead>
            <tr className="bg-surface-2 text-sm text-muted">
              <th className="w-10 border-b border-line px-2 py-2 text-right font-medium">Nº</th>
              <th className="min-w-64 border-b border-line px-3 py-2 text-left font-medium">Coroinha</th>
              <th className="w-16 border-b border-line px-2 py-2 text-left font-medium">Bloco</th>
              <th className="min-w-44 border-b border-line px-3 py-2 text-left font-medium">Cartelas</th>
              <th className="w-12 border-b border-line px-2 py-2 text-right font-medium">Qtd.</th>
              <th className="min-w-36 border-b border-line px-3 py-2 text-left font-medium whitespace-nowrap">Prestar contas até</th>
              <th className="min-w-32 border-b border-l border-line px-3 py-2 text-left font-medium whitespace-nowrap">Prestou contas?</th>
              <th className="min-w-20 border-b border-line px-3 py-2 text-right font-medium">Pix</th>
              <th className="min-w-20 border-b border-line px-3 py-2 text-right font-medium">Espécie</th>
              <th className="min-w-24 border-b border-line px-3 py-2 text-right font-medium">Total</th>
              <th className="min-w-56 border-b border-l border-line px-3 py-2 text-left font-medium">Observações</th>
              <th className="w-10 border-b border-line" />
            </tr>
          </thead>
          <tbody>
            {visible.map(({ row, index, result }) => {
              const base = row.id ? baseRows.get(row.id) : undefined
              const changed = <K extends keyof Row>(key: K) => !base || base[key] !== row[key]
              const received = result.quantity > 0
              const dirty = !base || !sameRow(base, row)
              return (
                <tr
                  key={row.key}
                  className={cn(
                    'transition-colors hover:bg-surface-2/50',
                    !received && 'bg-warning-soft/60',
                    dirty && 'bg-brand-soft/50',
                  )}
                >
                  <td className="tabular border-b border-line px-2 py-1 text-right text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {dirty ? <span className="size-2 rounded-[2px] bg-link" aria-label="Alterado" /> : null}
                      {index + 1}
                    </span>
                  </td>
                  <td className="border-b border-line px-1.5 py-1">
                    {row.id ? (
                      row.coroinhaId ? (
                        <Link to={`/coroinhas/${row.coroinhaId}`} className="block truncate px-1.5 font-medium text-ink underline-offset-4 hover:underline">
                          {row.name}
                        </Link>
                      ) : (
                        <span className="block truncate px-1.5 font-medium text-ink">{row.name}</span>
                      )
                    ) : readOnly ? null : (
                      <CoroinhaPicker
                        value={row.coroinhaId ? { id: row.coroinhaId, name: row.name } : null}
                        exclude={used}
                        invalid={Boolean(result.errors.name)}
                        placeholder="Escolher coroinha"
                        className="[&>button]:h-8 [&>button]:shadow-none"
                        onChange={(person) => setRow(row.key, { coroinhaId: person?.id ?? null, name: person?.name ?? '' })}
                      />
                    )}
                  </td>
                  <td className="tabular border-b border-line px-2 py-1 text-ink-2">{result.books.join('/') || '—'}</td>
                  <td className="border-b border-line px-1 py-1">
                    <Cell
                      row={index}
                      column="ranges"
                      value={row.rangesText}
                      onChange={(rangesText) => setRow(row.key, { rangesText })}
                      error={result.errors.ranges}
                      changed={changed('rangesText') && Boolean(base)}
                      disabled={readOnly}
                      placeholder={received ? '' : '—'}
                      className="tabular"
                    />
                  </td>
                  <td className="tabular border-b border-line px-2 py-1 text-right text-ink-2">{result.quantity || '—'}</td>
                  <td className="border-b border-line px-1 py-1">
                    <Cell row={index} column="due" type="date" value={row.dueDate} onChange={(dueDate) => setRow(row.key, { dueDate })} changed={changed('dueDate') && Boolean(base)} disabled={readOnly} />
                  </td>
                  <td className="border-b border-l border-line px-1 py-1">
                    {received ? (
                      <select
                        value={row.settlement}
                        disabled={readOnly}
                        onChange={(event) => setRow(row.key, { settlement: event.target.value as Settlement })}
                        aria-label={`Prestou contas: ${row.name}`}
                        className={cn(cell, 'cursor-pointer font-medium', settlementTone[row.settlement], changed('settlement') && base && 'bg-brand-soft')}
                      >
                        <option value="no">Não</option>
                        <option value="yes">Sim</option>
                        <option value="lost">Perdeu a rifa</option>
                      </select>
                    ) : (
                      <Badge tone="warning">Não recebeu</Badge>
                    )}
                  </td>
                  <td className="border-b border-line px-1 py-1">
                    <Cell row={index} column="pix" inputMode="decimal" value={row.pix} onChange={(pix) => setRow(row.key, { pix })} error={result.errors.pix} changed={changed('pix') && Boolean(base)} disabled={readOnly} className="tabular text-right" placeholder="0" />
                  </td>
                  <td className="border-b border-line px-1 py-1">
                    <Cell row={index} column="cash" inputMode="decimal" value={row.cash} onChange={(cash) => setRow(row.key, { cash })} error={result.errors.cash} changed={changed('cash') && Boolean(base)} disabled={readOnly} className="tabular text-right" placeholder="0" />
                  </td>
                  <td className={cn('tabular border-b border-line px-3 py-1 text-right whitespace-nowrap', result.total ? 'font-medium text-ink' : 'text-muted')}>
                    {result.total ? formatMoney(centsToApi(result.total)) : '—'}
                  </td>
                  <td className="border-b border-l border-line px-1 py-1">
                    <Cell row={index} column="notes" value={row.notes} onChange={(notes) => setRow(row.key, { notes })} changed={changed('notes') && Boolean(base)} disabled={readOnly} />
                  </td>
                  <td className="border-b border-line px-1 py-1">
                    {!readOnly ? (
                      <DropdownMenu>
                        <DropdownTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Ações de ${row.name || 'nova linha'}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownTrigger>
                        <DropdownContent>
                          <DropdownItem icon={<Trash2 />} danger onSelect={() => onRemove(row)}>
                            {row.id ? 'Tirar da rifa' : 'Descartar linha'}
                          </DropdownItem>
                        </DropdownContent>
                      </DropdownMenu>
                    ) : null}
                  </td>
                </tr>
              )
            })}
            {visible.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-3 py-10 text-center text-sm text-muted">
                  {rows.length ? 'Ninguém nesse filtro.' : 'Ninguém na rifa ainda. Adicione uma linha para cada coroinha.'}
                </td>
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            <tr className="bg-surface-2 font-semibold text-ink">
              <td colSpan={4} className="px-3 py-2.5 text-sm">
                Total{filtered ? ' filtrado' : ''}: {visible.length} {visible.length === 1 ? 'coroinha' : 'coroinhas'}
              </td>
              <td className="tabular px-2 py-2.5 text-right">{totals.quantity}</td>
              <td colSpan={2} className="border-l border-line" />
              <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(centsToApi(totals.pix))}</td>
              <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(centsToApi(totals.cash))}</td>
              <td className="tabular px-3 py-2.5 text-right whitespace-nowrap">{formatMoney(centsToApi(totals.pix + totals.cash))}</td>
              <td colSpan={2} className="border-l border-line" />
            </tr>
          </tfoot>
        </table>
      </div>
      {!readOnly ? (
        <p className="mt-2 text-sm text-muted">
          Cartelas como na planilha: <span className="tabular">0741–0744</span>, <span className="tabular">0860, 0721–0723</span> ou{' '}
          <span className="tabular">0852–0855/0792–0795</span>. Enter desce e as setas andam entre as células. Linhas em amarelo ainda não receberam
          {campaign.participants.some((person) => person.dueDate) ? `. Prazo mais comum: ${formatDate(mostCommonDue(campaign))}` : ''}.
        </p>
      ) : null}
    </div>
  )
}

function mostCommonDue(campaign: RaffleDetail) {
  const counts = new Map<string, number>()
  for (const person of campaign.participants) if (person.dueDate) counts.set(person.dueDate, (counts.get(person.dueDate) ?? 0) + 1)
  return [...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? null
}
