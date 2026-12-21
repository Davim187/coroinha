import { shiftDate, weekdayOf } from './dates'

export const WEEKDAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const

/** Semanas do mês em que a missa acontece: todas, da 1ª à 4ª, ou só a última. */
export const MONTH_WEEKS = ['ALL', '1', '2', '3', '4', 'LAST'] as const
export type MonthWeek = (typeof MONTH_WEEKS)[number]

export const MONTH_WEEK_LABELS: Record<MonthWeek, string> = {
  ALL: 'Toda semana',
  '1': 'Só a primeira do mês',
  '2': 'Só a segunda do mês',
  '3': 'Só a terceira do mês',
  '4': 'Só a quarta do mês',
  LAST: 'Só a última do mês',
}

/** Quantas celebrações podem ser criadas de uma vez. */
export const MAX_RECURRING = 60

function matchesWeek(date: string, week: MonthWeek) {
  if (week === 'ALL') return true
  if (week === 'LAST') return shiftDate(date, 7).slice(0, 7) !== date.slice(0, 7)
  return Math.ceil(Number(date.slice(8)) / 7) === Number(week)
}

/** Datas dos dias da semana escolhidos dentro do período, em ordem. */
export function recurringDates({ from, to, weekdays, week = 'ALL' }: { from: string; to: string; weekdays: number[]; week?: MonthWeek }) {
  const dates: string[] = []
  if (!from || !to || !weekdays.length) return dates
  for (let date = from; date <= to && dates.length < MAX_RECURRING; date = shiftDate(date, 1)) {
    if (weekdays.includes(weekdayOf(date)) && matchesWeek(date, week)) dates.push(date)
  }
  return dates
}
