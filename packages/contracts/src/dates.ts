/** Contas de calendário em texto (AAAA-MM-DD), sem depender do fuso de quem executa. */

const DAY = 86_400_000

function utc(value: string) {
  return new Date(`${value}T00:00:00.000Z`)
}

export function isoDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

export function shiftDate(value: string, days: number) {
  return new Date(utc(value).getTime() + days * DAY).toISOString().slice(0, 10)
}

/** Dias entre duas datas; positivo quando `to` é depois de `from`. */
export function daysBetween(from: string, to: string) {
  return Math.round((utc(to).getTime() - utc(from).getTime()) / DAY)
}

/** 0 = domingo, 6 = sábado. */
export function weekdayOf(value: string) {
  return utc(value).getUTCDay()
}

export function sundayOnOrBefore(value: string) {
  return shiftDate(value, -weekdayOf(value))
}

export function sundayOnOrAfter(value: string) {
  return shiftDate(value, (7 - weekdayOf(value)) % 7)
}
