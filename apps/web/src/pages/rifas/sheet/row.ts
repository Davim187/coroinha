import { bookOf, formatRanges, parseRanges, type RaffleParticipantView } from '@coroinha/contracts'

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

export const columns = ['ranges', 'due', 'pix', 'cash', 'notes'] as const
export type Column = (typeof columns)[number]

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
