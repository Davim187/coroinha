import Decimal from 'decimal.js'

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP })

export function todayInBrazil(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now)
}

export function asDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

export function dateOnly(value: Date) {
  return value.toISOString().slice(0, 10)
}

export function addDays(value: Date, days: number) {
  const next = new Date(value)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function clean(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text : null
}

export function normalizeMoney(value: string) {
  const raw = value.trim().replace(',', '.')
  const [whole, fraction = ''] = raw.split('.')
  return `${whole}.${fraction.padEnd(2, '0').slice(0, 2)}`
}

export function money(value: Decimal.Value) {
  return new Decimal(value).toDecimalPlaces(2).toFixed(2)
}

export function dateOrNull(value: Date | null | undefined) {
  return value ? dateOnly(value) : null
}

export function asDateOrNull(value: string | null | undefined) {
  return value ? asDate(value) : null
}
