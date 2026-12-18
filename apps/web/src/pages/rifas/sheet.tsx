import { bookOf, formatRanges, parseRanges, type RaffleDetail, type RaffleParticipantView } from '@coroinha/contracts'
import { MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { CoroinhaPicker } from '@/components/coroinha-picker'
import { SearchBox } from '@/components/search-box'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownTrigger } from '@/components/ui/menu'
import { Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { formatDate, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

export type Settlement = 'no' | 'yes' | 'lost'

/** Linha da planilha como o usuário digitou, ainda em texto. */
export type Row = {
  key: string
  id: string | null
  coroinhaId: string | null
  name: string
  rangesText: string
  dueDate: string
  settlement: Settlement
  pix: string
  cash: string
  notes: string
}

type Filter = 'all' | 'pending' | 'notReceived' | 'settled' | 'lost'
type Payment = 'all' | 'pix' | 'cash' | 'both' | 'onlyPix' | 'onlyCash' | 'none'
type Sort = 'order' | 'name' | 'ticket' | 'total' | 'due'

function situationOf(row: Row, quantity: number): Filter {
  if (!quantity) return 'notReceived'
  if (row.settlement === 'lost') return 'lost'
  return row.settlement === 'yes' ? 'settled' : 'pending'
}

function matchesPayment(payment: Payment, pix: number, cash: number) {
  if (payment === 'pix') return pix > 0
  if (payment === 'cash') return cash > 0
  if (payment === 'both') return pix > 0 && cash > 0
  if (payment === 'onlyPix') return pix > 0 && cash === 0
  if (payment === 'onlyCash') return cash > 0 && pix === 0
  if (payment === 'none') return pix === 0 && cash === 0
  return true
}
const columns = ['ranges', 'due', 'pix', 'cash', 'notes'] as const
type Column = (typeof columns)[number]

/** "40", "40,00", "R$ 1.234,50" em centavos; null se inválido. */
export function toCents(value: string) {
  const text = value.trim().replace(/\s/g, '').replace(/^R\$/i, '')
  if (!text) return 0
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  return Math.round(Number(normalized) * 100)
}

export function centsToApi(cents: number) {
  return (cents / 100).toFixed(2)
}

function moneyInput(value: string) {
  return Number(value) ? value.replace(/\.00$/, '').replace('.', ',') : ''
}

export function rowOf(person: RaffleParticipantView): Row {
  return {
    key: person.id,
    id: person.id,
    coroinhaId: person.coroinhaId,
    name: person.name,
    rangesText: formatRanges(person.ranges),
    dueDate: person.dueDate ?? '',
    settlement: person.lost ? 'lost' : person.settled ? 'yes' : 'no',
    pix: moneyInput(person.amountPix),
    cash: moneyInput(person.amountCash),
    notes: person.notes ?? '',
  }
}

export function sameRow(left: Row, right: Row) {
  return (
    left.coroinhaId === right.coroinhaId &&
    left.name === right.name &&
    formatRanges(parseRanges(left.rangesText).ranges) === formatRanges(parseRanges(right.rangesText).ranges) &&
    left.dueDate === right.dueDate &&
    left.settlement === right.settlement &&
    toCents(left.pix) === toCents(right.pix) &&
    toCents(left.cash) === toCents(right.cash) &&
    left.notes.trim() === right.notes.trim()
  )
}

/** Converte a linha e aponta o que está errado em cada célula. */
export function evaluate(row: Row, blockSize: number) {
  const parsed = parseRanges(row.rangesText)
  const pix = toCents(row.pix)
  const cash = toCents(row.cash)
  const errors: Partial<Record<Column | 'name', string>> = {}
  if (parsed.error) errors.ranges = parsed.error
  if (pix === null) errors.pix = 'Valor inválido'
  if (cash === null) errors.cash = 'Valor inválido'
  if (row.name.trim().length < 2) errors.name = 'Escolha o coroinha'
  const quantity = parsed.ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0)
  const books = [...new Set(parsed.ranges.flatMap((range) => [bookOf(range.start, blockSize), bookOf(range.end, blockSize)]))]
  return {
    ranges: parsed.ranges,
    quantity,
    books,
    pix: pix ?? 0,
    cash: cash ?? 0,
    total: (pix ?? 0) + (cash ?? 0),
    errors,
    valid: Object.keys(errors).length === 0,
  }
}

export function toPayload(row: Row, blockSize: number) {
  const result = evaluate(row, blockSize)
  return {
    coroinhaId: row.coroinhaId,
    name: row.name.trim(),
    dueDate: row.dueDate || null,
    ranges: result.ranges,
    settled: row.settlement !== 'no',
    lost: row.settlement === 'lost',
    amountPix: centsToApi(result.pix),
    amountCash: centsToApi(result.cash),
    notes: row.notes.trim() || null,
  }
}

function focusCell(row: number, column: Column) {
  document.querySelector<HTMLInputElement>(`[data-cell="${row}:${column}"]`)?.focus()
}

function onCellKey(event: KeyboardEvent<HTMLInputElement>, row: number, column: Column) {
  const index = columns.indexOf(column)
  const input = event.currentTarget
  const atEnd = input.type === 'date' || input.selectionStart === input.value.length
  const atStart = input.type === 'date' || input.selectionStart === 0
  if (event.key === 'Enter' || (event.key === 'ArrowDown' && input.type !== 'date')) {
    event.preventDefault()
    focusCell(row + (event.shiftKey ? -1 : 1), column)
  } else if (event.key === 'ArrowUp' && input.type !== 'date') {
    event.preventDefault()
    focusCell(row - 1, column)
  } else if (event.key === 'ArrowRight' && atEnd && index < columns.length - 1 && input.type !== 'date') {
    event.preventDefault()
    focusCell(row, columns[index + 1]!)
  } else if (event.key === 'ArrowLeft' && atStart && index > 0 && input.type !== 'date') {
    event.preventDefault()
    focusCell(row, columns[index - 1]!)
  }
}

const cell =
  'h-8 w-full rounded-lg border border-transparent bg-transparent px-2 text-sm text-ink outline-none transition placeholder:text-muted/50 hover:border-line-strong focus:border-ring focus:bg-surface focus:ring-2 focus:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60'

function Cell({
  row,
  column,
  value,
  onChange,
  error,
  changed,
  disabled,
  className,
  type = 'text',
  placeholder,
  inputMode,
}: {
  row: number
  column: Column
  value: string
  onChange: (value: string) => void
  error?: string
  changed?: boolean
  disabled?: boolean
  className?: string
  type?: 'text' | 'date'
  placeholder?: string
  inputMode?: 'decimal' | 'text'
}) {
  return (
    <input
      data-cell={`${row}:${column}`}
      type={type}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      inputMode={inputMode}
      title={error}
      aria-invalid={error ? true : undefined}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => onCellKey(event, row, column)}
      className={cn(cell, changed && 'bg-accent-soft/60', error && 'border-danger bg-danger-soft/50 text-danger', className)}
    />
  )
}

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
  const [filter, setFilter] = useState<Filter>('all')
  const [payment, setPayment] = useState<Payment>('all')
  const [book, setBook] = useState('')
  const [due, setDue] = useState('')
  const [sort, setSort] = useState<Sort>('order')
  const [q, setQ] = useState('')
  const blockSize = campaign.blockSize

  const evaluated = useMemo(() => rows.map((row, index) => ({ row, index, result: evaluate(row, blockSize) })), [rows, blockSize])
  const dueDates = useMemo(() => [...new Set(rows.map((row) => row.dueDate).filter(Boolean))].sort(), [rows])

  const visible = useMemo(() => {
    const term = q.trim().toLocaleLowerCase('pt-BR')
    const filtered = evaluated.filter(({ row, result }) => {
      if (filter !== 'all' && situationOf(row, result.quantity) !== filter) return false
      if (payment !== 'all' && !matchesPayment(payment, result.pix, result.cash)) return false
      if (book && !result.ranges.some((range) => bookOf(range.start, blockSize) <= Number(book) && Number(book) <= bookOf(range.end, blockSize))) return false
      if (due && row.dueDate !== due) return false
      if (!term) return true
      if (row.name.toLocaleLowerCase('pt-BR').includes(term) || row.notes.toLocaleLowerCase('pt-BR').includes(term)) return true
      const number = Number(term)
      return Number.isInteger(number) && result.ranges.some((range) => number >= range.start && number <= range.end)
    })
    if (sort === 'order') return filtered
    return [...filtered].sort((left, right) => {
      if (sort === 'name') return left.row.name.localeCompare(right.row.name, 'pt-BR')
      if (sort === 'total') return right.result.total - left.result.total
      if (sort === 'ticket') return (left.result.ranges[0]?.start ?? Infinity) - (right.result.ranges[0]?.start ?? Infinity)
      return (left.row.dueDate || '9999').localeCompare(right.row.dueDate || '9999')
    })
  }, [evaluated, filter, payment, book, due, sort, q, blockSize])

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: evaluated.length, pending: 0, notReceived: 0, settled: 0, lost: 0 }
    for (const item of evaluated) result[situationOf(item.row, item.result.quantity)] += 1
    return result
  }, [evaluated])
  const filtered = filter !== 'all' || payment !== 'all' || Boolean(book || due || q)
  function clearFilters() {
    setFilter('all')
    setPayment('all')
    setBook('')
    setDue('')
    setQ('')
  }

  const totals = visible.reduce(
    (sum, { result }) => ({ quantity: sum.quantity + result.quantity, pix: sum.pix + result.pix, cash: sum.cash + result.cash }),
    { quantity: 0, pix: 0, cash: 0 },
  )
  const used = useMemo(() => rows.map((row) => row.coroinhaId).filter(Boolean) as string[], [rows])

  return (
    <div>
      <div className="mb-3 flex flex-col gap-2 lg:flex-row lg:items-center">
        <Segmented
          label="Situação"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Todos ${counts.all}` },
            { value: 'pending', label: `Falta prestar ${counts.pending}` },
            { value: 'notReceived', label: `Não receberam ${counts.notReceived}` },
            { value: 'settled', label: `Prestaram ${counts.settled}` },
            { value: 'lost', label: `Perderam ${counts.lost}` },
          ]}
          className="overflow-x-auto"
        />
        <SearchBox value={q} onChange={setQ} placeholder="Nome, observação ou nº da cartela" />
        {!readOnly ? (
          <Button variant="outline" size="sm" className="lg:ml-auto" onClick={addRow}>
            <Plus />
            Adicionar linha
          </Button>
        ) : null}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Select className="w-48" value={payment} onChange={(event) => setPayment(event.target.value as Payment)} aria-label="Forma de pagamento">
          <option value="all">Qualquer pagamento</option>
          <option value="pix">Pagou com Pix</option>
          <option value="cash">Pagou em espécie</option>
          <option value="both">Pix e espécie</option>
          <option value="onlyPix">Só Pix</option>
          <option value="onlyCash">Só espécie</option>
          <option value="none">Sem valor lançado</option>
        </Select>
        <Select className="w-36" value={book} onChange={(event) => setBook(event.target.value)} aria-label="Bloco">
          <option value="">Todos os blocos</option>
          {campaign.books.map((item) => (
            <option key={item.id} value={item.number}>
              Bloco {item.number}
            </option>
          ))}
        </Select>
        <Select className="w-44" value={due} onChange={(event) => setDue(event.target.value)} aria-label="Prazo">
          <option value="">Qualquer prazo</option>
          {dueDates.map((date) => (
            <option key={date} value={date}>
              Prazo {formatDate(date)}
            </option>
          ))}
        </Select>
        <Select className="w-44" value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label="Ordenar">
          <option value="order">Ordem da planilha</option>
          <option value="name">Nome (A–Z)</option>
          <option value="ticket">Número da cartela</option>
          <option value="total">Maior valor</option>
          <option value="due">Prazo</option>
        </Select>
        {filtered ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Limpar filtros
          </Button>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
        <table className="w-full min-w-[1320px] border-collapse text-sm">
          <thead>
            <tr className="bg-surface-2 text-xs text-muted">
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
                    !received && 'bg-warning-soft/35',
                    dirty && 'bg-accent-soft/25',
                  )}
                >
                  <td className="tabular border-b border-line px-2 py-1 text-right text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {dirty ? <span className="size-1.5 rounded-full bg-accent" aria-label="Alterado" /> : null}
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
                        className={cn(cell, 'cursor-pointer font-medium', settlementTone[row.settlement], changed('settlement') && base && 'bg-accent-soft/60')}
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
                Total{filtered ? ' filtrado' : ''} · {visible.length} {visible.length === 1 ? 'coroinha' : 'coroinhas'}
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
        <p className="mt-2 text-xs text-muted">
          Cartelas como na planilha: <span className="tabular">0741–0744</span>, <span className="tabular">0860, 0721–0723</span> ou{' '}
          <span className="tabular">0852–0855/0792–0795</span>. Enter desce · setas andam entre células · linhas laranja ainda não receberam
          {campaign.participants.some((person) => person.dueDate) ? ` · prazo mais comum ${formatDate(mostCommonDue(campaign))}` : ''}.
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
