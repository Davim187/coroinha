const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function parts(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return { year: year ?? 2000, month: month ?? 1, day: day ?? 1 }
}

function localDate(value: string) {
  const { year, month, day } = parts(value)
  return new Date(year, month - 1, day)
}

export function formatDate(value?: string | null) {
  if (!value) return '—'
  const { year, month, day } = parts(value)
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`
}

/** "dom., 3 de nov." */
export function formatDateShort(value: string) {
  const date = localDate(value)
  return `${WEEKDAYS[date.getDay()]?.slice(0, 3)}, ${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
}

/** "domingo, 3 de novembro de 2026" */
export function formatDateLong(value: string) {
  return localDate(value).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function dayParts(value: string) {
  const date = localDate(value)
  return { day: date.getDate(), month: MONTHS_SHORT[date.getMonth()] ?? '', weekday: WEEKDAYS[date.getDay()] ?? '' }
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** "hoje", "amanhã", "em 5 dias", "há 2 dias" */
export function relativeDay(value: string) {
  const today = localDate(todayInput())
  const diff = Math.round((localDate(value).getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'amanhã'
  if (diff === -1) return 'ontem'
  if (diff > 1) return `em ${diff} dias`
  return `há ${-diff} dias`
}

export function ageFrom(birthDate: string | null) {
  if (!birthDate) return null
  const birth = parts(birthDate)
  const today = parts(todayInput())
  let age = today.year - birth.year
  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) age -= 1
  return age
}

export function formatMoney(value?: string | null) {
  if (value === null || value === undefined || value === '') return '—'
  const negative = value.startsWith('-')
  const [whole, fraction = '00'] = value.replace('-', '').split('.')
  const grouped = Number(whole || 0).toLocaleString('pt-BR')
  return `${negative ? '−' : ''}R$ ${grouped},${fraction.padEnd(2, '0').slice(0, 2)}`
}

export function formatPhone(value?: string | null) {
  if (!value) return null
  const digits = value.replace(/\D/g, '')
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return value
}

export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

export function numberRange(start: number, end: number) {
  return start === end ? String(start) : `${start}–${end}`
}

export function todayInput() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function currentMonth() {
  return todayInput().slice(0, 7)
}

export function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split('-').map(Number)
  const date = new Date(year || 2000, (monthNumber || 1) - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(year || 2000, (monthNumber || 1) - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

export function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) return '—'
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
}
