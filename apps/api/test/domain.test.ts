import { formatRanges, parseBookNumbers, parseRanges } from '@coroinha/contracts'
import { describe, expect, it } from 'vitest'
import {
  assertRanges,
  bookBounds,
  computeRaffle,
  frequencyWarning,
  overlaps,
  summarizeFundraising,
} from '../src/domain/index'

describe('rifa no formato da planilha', () => {
  it('lê as faixas como são escritas na planilha', () => {
    expect(parseRanges('0741–0744').ranges).toEqual([{ start: 741, end: 744 }])
    expect(parseRanges('0860, 0721–0723').ranges).toEqual([{ start: 860, end: 860 }, { start: 721, end: 723 }])
    expect(parseRanges('0852–0855/0792–0795').ranges).toEqual([{ start: 852, end: 855 }, { start: 792, end: 795 }])
    expect(parseRanges('0768-0771').ranges).toEqual([{ start: 768, end: 771 }])
    expect(parseRanges('0736 e 0788').ranges).toHaveLength(2)
    expect(parseRanges('abc').error).toMatch(/Não entendi/)
    expect(parseRanges('0744–0741').error).toMatch(/invertida/)
    expect(formatRanges([{ start: 860, end: 860 }, { start: 721, end: 723 }])).toBe('0860, 0721–0723')
  })

  it('numera os blocos de 20 e expande intervalos de blocos', () => {
    expect(bookBounds(37, 20)).toEqual({ firstNumber: 721, lastNumber: 740 })
    expect(bookBounds(65, 20)).toEqual({ firstNumber: 1281, lastNumber: 1300 })
    expect(parseBookNumbers('37-43, 63-65').numbers).toEqual([37, 38, 39, 40, 41, 42, 43, 63, 64, 65])
    expect(parseBookNumbers('37-x').error).toMatch(/Não entendi/)
  })

  it('recusa cartelas fora dos blocos ou já entregues a outra pessoa', () => {
    const books = [bookBounds(37, 20), bookBounds(38, 20)]
    expect(() => assertRanges([{ start: 720, end: 723 }], books, [])).toThrow(/0720 não pertence/)
    expect(() => assertRanges([{ start: 741, end: 744 }], books, [{ name: 'Ana', ranges: [{ start: 744, end: 747 }] }])).toThrow(/com Ana/)
    expect(() => assertRanges([{ start: 741, end: 744 }, { start: 743, end: 745 }], books, [])).toThrow(/se repetem/)
    expect(() => assertRanges([{ start: 760, end: 763 }], [...books, bookBounds(39, 20)], [])).not.toThrow()
  })

  it('faz as contas por bloco e o resumo como a planilha', () => {
    const result = computeRaffle({
      unitPrice: '10.00',
      goalAmount: null,
      books: [
        { id: 'b37', number: 37, ...bookBounds(37, 20), delivered: false },
        { id: 'b39', number: 39, ...bookBounds(39, 20), delivered: true },
      ],
      participants: [
        { id: 'a', name: 'Ana', settled: true, lost: false, amountPix: '40', amountCash: '0', ranges: [{ start: 721, end: 724 }] },
        { id: 'b', name: 'Bia', settled: false, lost: false, amountPix: '0', amountCash: '0', ranges: [{ start: 725, end: 728 }] },
        { id: 'c', name: 'Caio', settled: true, lost: true, amountPix: '0', amountCash: '0', ranges: [{ start: 761, end: 780 }] },
        { id: 'd', name: 'Davi', settled: false, lost: false, amountPix: '0', amountCash: '0', ranges: [] },
        { id: 'e', name: 'Eva', settled: true, lost: false, amountPix: '30', amountCash: '10', ranges: [{ start: 729, end: 740 }] },
      ],
    })
    const [b37, b39] = result.books
    expect(b37).toMatchObject({ distributed: 20, settled: 16, missing: 4, status: 'PENDING', expectedAmount: '160.00' })
    expect(b37?.pendingRanges).toEqual([{ start: 725, end: 728 }])
    expect(b39).toMatchObject({ distributed: 20, settled: 20, status: 'DELIVERED', expectedAmount: '200.00' })
    expect(result.summary).toMatchObject({
      participants: 5,
      received: 4,
      notReceived: 1,
      ticketsDistributed: 40,
      settledParticipants: 3,
      pendingParticipants: 1,
      lostParticipants: 1,
      amountPix: '70.00',
      amountCash: '10.00',
      amountTotal: '80.00',
      deliveredAmount: '200.00',
    })
    expect(result.participants.find((item) => item.id === 'e')?.books).toEqual([37])
    expect(result.participants.find((item) => item.id === 'c')?.expectedAmount).toBe('0.00')
  })
})

describe('arrecadação e escalas', () => {
  it('soma o saldo da arrecadação', () => {
    const fundraising = summarizeFundraising(
      [
        { type: 'INCOME', amount: '80.00' },
        { type: 'INCOME', amount: '20.00' },
        { type: 'EXPENSE', amount: '15.50' },
      ],
      '100.00',
      2,
    )
    expect(fundraising.balance).toBe('84.50')
    expect(fundraising.participantCount).toBe(2)
  })

  it('alerta concentração e conflito de horário', () => {
    expect(overlaps('19:00', '19:30', 90)).toBe(true)
    expect(overlaps('19:00', '21:00', 90)).toBe(false)
    expect(frequencyWarning(5, [0, 1, 1, 2, 5])).toContain('janela recente')
    expect(frequencyWarning(1, [0, 1, 1])).toBeNull()
  })
})
