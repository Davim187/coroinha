import type { RaffleRangeView } from './views'

const DASHES = /[\u2012-\u2015\u2212-]/

/**
 * Lê faixas de cartelas escritas à mão: "0741–0744", "0860, 0721–0723",
 * "0852–0855/0792–0795", "0768-0771", "0860". Devolve as faixas na ordem digitada,
 * ou uma mensagem de erro.
 */
export function parseRanges(text: string): { ranges: RaffleRangeView[]; error: string | null } {
  const parts = text
    .split(/[,;/]|\s+e\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
  const ranges: RaffleRangeView[] = []
  for (const part of parts) {
    const [left, right, ...rest] = part.split(DASHES).map((piece) => piece.trim())
    if (rest.length || !left || !/^\d+$/.test(left) || (right !== undefined && !/^\d+$/.test(right))) {
      return { ranges: [], error: `Não entendi "${part}". Use, por exemplo, 0741–0744 ou 0860.` }
    }
    const start = Number(left)
    const end = right === undefined ? start : Number(right)
    if (start < 1 || end < start) return { ranges: [], error: `A faixa "${part}" está invertida ou começa em zero.` }
    ranges.push({ start, end })
  }
  return { ranges, error: null }
}

export function rangeSize(range: RaffleRangeView) {
  return range.end - range.start + 1
}

/** Faixas no formato da planilha, com 4 dígitos: "0741–0744, 0860". */
export function formatRanges(ranges: RaffleRangeView[], digits = 4) {
  const pad = (value: number) => String(value).padStart(digits, '0')
  return ranges.map((range) => (range.start === range.end ? pad(range.start) : `${pad(range.start)}–${pad(range.end)}`)).join(', ')
}

/** Número do bloco físico de uma cartela (bloco 37 = cartelas 721 a 740 com blocos de 20). */
export function bookOf(number: number, blockSize: number) {
  return Math.ceil(number / blockSize)
}

/** Lê "37-43, 63-65" ou "37, 38" como números de bloco, em ordem. */
export function parseBookNumbers(text: string): { numbers: number[]; error: string | null } {
  const numbers = new Set<number>()
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:[-\u2013](\d+))?$/)
    if (!match) return { numbers: [], error: `Não entendi "${part}". Use, por exemplo, 37-43, 63.` }
    const start = Number(match[1])
    const end = match[2] ? Number(match[2]) : start
    if (start < 1 || end < start || end - start > 200) return { numbers: [], error: `Intervalo inválido: "${part}".` }
    for (let value = start; value <= end; value += 1) numbers.add(value)
  }
  return { numbers: [...numbers].sort((left, right) => left - right), error: null }
}
