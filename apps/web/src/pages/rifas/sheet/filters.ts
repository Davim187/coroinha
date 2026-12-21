import { bookOf } from '@coroinha/contracts'
import { evaluate, type Row } from './row'

export type Filter = 'all' | 'pending' | 'notReceived' | 'settled' | 'lost'
export type Payment = 'all' | 'pix' | 'cash' | 'both' | 'onlyPix' | 'onlyCash' | 'none'
export type Sort = 'order' | 'name' | 'ticket' | 'total' | 'due'

export function situationOf(row: Row, quantity: number): Filter {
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

export type Evaluated = { row: Row; index: number; result: ReturnType<typeof evaluate> }
export type Filters = { situation: Filter; payment: Payment; book: string; due: string; sort: Sort; q: string }

export const noFilters: Filters = { situation: 'all', payment: 'all', book: '', due: '', sort: 'order', q: '' }

export function isFiltered({ situation, payment, book, due, q }: Filters) {
  return situation !== 'all' || payment !== 'all' || Boolean(book || due || q)
}

/** Linhas que passam pelos filtros, na ordem pedida. A busca aceita nome, observação ou número da cartela. */
export function applyFilters(rows: Evaluated[], { situation, payment, book, due, sort, q }: Filters, blockSize: number) {
  const term = q.trim().toLocaleLowerCase('pt-BR')
  const filtered = rows.filter(({ row, result }) => {
    if (situation !== 'all' && situationOf(row, result.quantity) !== situation) return false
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
}

export function countSituations(rows: Evaluated[]) {
  const counts: Record<Filter, number> = { all: rows.length, pending: 0, notReceived: 0, settled: 0, lost: 0 }
  for (const item of rows) counts[situationOf(item.row, item.result.quantity)] += 1
  return counts
}
