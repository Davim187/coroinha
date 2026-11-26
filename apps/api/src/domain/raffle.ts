import type { RaffleBookStatus, RaffleRangeView } from '@coroinha/contracts'
import Decimal from 'decimal.js'
import { money } from './common.js'

export type BookInput = {
  id: string
  number: number
  firstNumber: number
  lastNumber: number
  delivered: boolean
}

export type ParticipantInput = {
  id: string
  name: string
  settled: boolean
  lost: boolean
  amountPix: Decimal.Value
  amountCash: Decimal.Value
  ranges: RaffleRangeView[]
}

/** Primeira e última cartela de um bloco numerado (bloco 37 com 20 cartelas = 721 a 740). */
export function bookBounds(number: number, blockSize: number) {
  return { firstNumber: (number - 1) * blockSize + 1, lastNumber: number * blockSize }
}

function overlaps(left: RaffleRangeView, right: RaffleRangeView) {
  return left.start <= right.end && right.start <= left.end
}

function pad(value: number) {
  return String(value).padStart(4, '0')
}

function label(range: RaffleRangeView) {
  return range.start === range.end ? pad(range.start) : `${pad(range.start)}–${pad(range.end)}`
}

/**
 * Confere as faixas de um participante: dentro dos blocos cadastrados, sem
 * sobreposição entre si nem com as cartelas de outras pessoas.
 */
export function assertRanges(
  ranges: RaffleRangeView[],
  books: { firstNumber: number; lastNumber: number }[],
  others: { name: string; ranges: RaffleRangeView[] }[],
) {
  ranges.forEach((range, index) => {
    for (let number = range.start; number <= range.end; number += 1) {
      if (!books.some((book) => number >= book.firstNumber && number <= book.lastNumber)) {
        throw new Error(`A cartela ${pad(number)} não pertence a nenhum bloco desta rifa. Cadastre o bloco antes.`)
      }
    }
    for (const other of ranges.slice(index + 1)) {
      if (overlaps(range, other)) throw new Error(`As faixas ${label(range)} e ${label(other)} se repetem.`)
    }
    for (const person of others) {
      const clash = person.ranges.find((item) => overlaps(item, range))
      if (clash) throw new Error(`As cartelas ${label(range)} cruzam com ${label(clash)}, que estão com ${person.name}.`)
    }
  })
}

export function countTickets(ranges: RaffleRangeView[]) {
  return ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0)
}

function ticketsInside(range: RaffleRangeView, book: { firstNumber: number; lastNumber: number }) {
  return Math.max(0, Math.min(range.end, book.lastNumber) - Math.max(range.start, book.firstNumber) + 1)
}

/** Une faixas encostadas para mostrar "0732–0735" em vez de várias pontas. */
function merge(ranges: RaffleRangeView[]) {
  const sorted = [...ranges].sort((left, right) => left.start - right.start)
  const merged: RaffleRangeView[] = []
  for (const range of sorted) {
    const last = merged.at(-1)
    if (last && range.start <= last.end + 1) last.end = Math.max(last.end, range.end)
    else merged.push({ ...range })
  }
  return merged
}

/**
 * Faz as contas da planilha: por bloco (entregues, prestadas, faltam, valor) e geral
 * (quem recebeu, quem prestou contas, Pix, espécie, entregue ao tesoureiro, em mãos).
 * Cartelas de quem perdeu contam como prestadas, sem valor recebido.
 */
export function computeRaffle(input: {
  unitPrice: Decimal.Value
  goalAmount: Decimal.Value | null
  books: BookInput[]
  participants: ParticipantInput[]
}) {
  const price = new Decimal(input.unitPrice)
  const books = [...input.books].sort((left, right) => left.number - right.number)

  const bookViews = books.map((book) => {
    const size = book.lastNumber - book.firstNumber + 1
    let distributed = 0
    let settled = 0
    const pending: RaffleRangeView[] = []
    for (const person of input.participants) {
      for (const range of person.ranges) {
        const inside = ticketsInside(range, book)
        if (!inside) continue
        distributed += inside
        if (person.settled || person.lost) settled += inside
        else pending.push({ start: Math.max(range.start, book.firstNumber), end: Math.min(range.end, book.lastNumber) })
      }
    }
    const status: RaffleBookStatus = book.delivered
      ? 'DELIVERED'
      : distributed === 0
        ? 'EMPTY'
        : settled === size
          ? 'READY'
          : 'PENDING'
    return {
      id: book.id,
      number: book.number,
      firstNumber: book.firstNumber,
      lastNumber: book.lastNumber,
      size,
      distributed,
      settled,
      missing: size - settled,
      pendingRanges: merge(pending),
      expectedAmount: money(price.times(settled)),
      delivered: book.delivered,
      status,
    }
  })

  const participantViews = input.participants.map((person) => {
    const quantity = countTickets(person.ranges)
    const pix = new Decimal(person.amountPix)
    const cash = new Decimal(person.amountCash)
    const numbers = new Set<number>()
    for (const range of person.ranges) {
      for (const book of books) if (ticketsInside(range, book)) numbers.add(book.number)
    }
    return {
      id: person.id,
      quantity,
      books: [...numbers].sort((left, right) => left - right),
      received: quantity > 0,
      amountPix: money(pix),
      amountCash: money(cash),
      amountTotal: money(pix.plus(cash)),
      expectedAmount: money(person.lost ? 0 : price.times(quantity)),
    }
  })

  const received = input.participants.filter((person) => person.ranges.length > 0)
  const pix = input.participants.reduce((sum, person) => sum.plus(person.amountPix), new Decimal(0))
  const cash = input.participants.reduce((sum, person) => sum.plus(person.amountCash), new Decimal(0))
  const total = pix.plus(cash)
  const delivered = bookViews
    .filter((book) => book.delivered)
    .reduce((sum, book) => sum.plus(book.expectedAmount), new Decimal(0))
  const goal = input.goalAmount === null ? null : new Decimal(input.goalAmount)

  return {
    books: bookViews,
    participants: participantViews,
    summary: {
      participants: input.participants.length,
      received: received.length,
      notReceived: input.participants.length - received.length,
      ticketsTotal: bookViews.reduce((sum, book) => sum + book.size, 0),
      ticketsDistributed: participantViews.reduce((sum, person) => sum + person.quantity, 0),
      settledParticipants: received.filter((person) => person.settled || person.lost).length,
      pendingParticipants: received.filter((person) => !person.settled && !person.lost).length,
      lostParticipants: input.participants.filter((person) => person.lost).length,
      amountPix: money(pix),
      amountCash: money(cash),
      amountTotal: money(total),
      expectedAmount: money(price.times(participantViews.reduce((sum, person) => sum + person.quantity, 0))),
      deliveredAmount: money(delivered),
      inHandAmount: money(total.minus(delivered)),
      goalAmount: goal ? money(goal) : null,
      goalPercent: goal && goal.greaterThan(0) ? Math.round(total.div(goal).times(1000).toNumber()) / 10 : null,
    },
  }
}
