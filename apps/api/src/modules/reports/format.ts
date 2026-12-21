import { formatDateBr } from '../../lib/pdf.js'
import type { XlsxKind } from '../../lib/xlsx.js'
import type { Cell, Column } from './tables.js'

/** Colunas pedidas, na ordem pedida; chaves desconhecidas são ignoradas e nenhuma válida traz todas. */
export function pickColumns(columns: Column[], keys: string[] | undefined) {
  if (!keys?.length) return columns
  const picked = keys.map((key) => columns.find((column) => column.key === key)).filter((column): column is Column => Boolean(column))
  return picked.length ? [...new Set(picked)] : columns
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false })

/** Valor como texto para PDF (`pdf`) ou CSV (`csv`): datas em DD/MM/AAAA e dinheiro com vírgula. */
export function display(value: Cell | undefined, kind: XlsxKind | undefined, target: 'pdf' | 'csv') {
  if (value === null || value === undefined || value === '') return ''
  if (kind === 'date' && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDateBr(value)
  if (kind === 'money' && Number.isFinite(Number(value))) return target === 'pdf' ? brl.format(Number(value)) : decimal.format(Number(value))
  return String(value)
}

/** "Período: 01/12/2026 a 31/12/2026", ou só um dos lados quando o outro está vazio. */
export function periodLabel(query: { from?: string; to?: string }) {
  if (query.from && query.to) return `Período: ${formatDateBr(query.from)} a ${formatDateBr(query.to)}`
  if (query.from) return `A partir de ${formatDateBr(query.from)}`
  if (query.to) return `Até ${formatDateBr(query.to)}`
  return null
}

export function fileName(base: string, query: { from?: string; to?: string }, extension: string) {
  const period = [query.from, query.to].filter(Boolean).join('-a-')
  return `${base}${period ? `-${period}` : ''}.${extension}`
}
