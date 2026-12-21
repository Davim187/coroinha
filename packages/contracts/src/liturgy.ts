import { daysBetween, isoDate, shiftDate, sundayOnOrAfter, sundayOnOrBefore, weekdayOf } from './dates'

/*
 * Calendário litúrgico romano com as transferências usadas no Brasil (Epifania, Ascensão,
 * São Pedro e São Paulo, Assunção e Todos os Santos no domingo; Corpus Christi na quinta).
 * Cobre os tempos, os domingos, as solenidades e as festas. As memórias dos santos ficam
 * de fora: nelas a cor pode variar conforme a escolha da paróquia.
 */

export const LITURGICAL_COLORS = ['VERDE', 'ROXO', 'BRANCO', 'VERMELHO', 'ROSA'] as const
export type LiturgicalColor = (typeof LITURGICAL_COLORS)[number]

export const LITURGICAL_COLOR_LABELS: Record<LiturgicalColor, string> = {
  VERDE: 'Verde',
  ROXO: 'Roxo',
  BRANCO: 'Branco',
  VERMELHO: 'Vermelho',
  ROSA: 'Rosa',
}

export const LITURGICAL_SEASONS = ['ADVENT', 'CHRISTMAS', 'ORDINARY', 'LENT', 'EASTER'] as const
export type LiturgicalSeason = (typeof LITURGICAL_SEASONS)[number]

export const LITURGICAL_SEASON_LABELS: Record<LiturgicalSeason, string> = {
  ADVENT: 'Advento',
  CHRISTMAS: 'Tempo do Natal',
  ORDINARY: 'Tempo Comum',
  LENT: 'Quaresma',
  EASTER: 'Tempo Pascal',
}

const SEASON_COLORS: Record<LiturgicalSeason, LiturgicalColor> = {
  ADVENT: 'ROXO',
  CHRISTMAS: 'BRANCO',
  ORDINARY: 'VERDE',
  LENT: 'ROXO',
  EASTER: 'BRANCO',
}

export type LiturgicalSegment = { season: LiturgicalSeason; label: string; color: LiturgicalColor; start: string; end: string }

export type LiturgicalDay = {
  date: string
  season: LiturgicalSeason
  color: LiturgicalColor
  /** Nome do dia: "4º Domingo do Advento", "Natal do Senhor", "12ª semana do Tempo Comum". */
  title: string
  /** Verdadeiro em solenidades e festas. */
  feast: boolean
}

type Feast = { title: string; color: LiturgicalColor; solemn: boolean; /** Tem missa na véspera à noite. */ vigil?: boolean }

/** Domingo de Páscoa (algoritmo de Meeus para o calendário gregoriano). */
export function easterSunday(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return isoDate(year, month, day)
}

/** Primeiro domingo do Advento do ano civil. */
export function adventStart(year: number) {
  return shiftDate(sundayOnOrBefore(isoDate(year, 12, 24)), -21)
}

function anchors(year: number) {
  const easter = easterSunday(year)
  const epiphany = sundayOnOrAfter(isoDate(year, 1, 2))
  // Epifania em 7 ou 8 de janeiro empurra o Batismo do Senhor para a segunda-feira seguinte.
  const baptism = Number(epiphany.slice(8)) >= 7 ? shiftDate(epiphany, 1) : shiftDate(epiphany, 7)
  return {
    start: adventStart(year - 1),
    christmas: isoDate(year - 1, 12, 25),
    epiphany,
    baptism,
    ashes: shiftDate(easter, -46),
    easter,
    pentecost: shiftDate(easter, 49),
    end: shiftDate(adventStart(year), -1),
  }
}

/** Ano litúrgico (nomeado pelo ano da Páscoa) a que a data pertence. */
function liturgicalYearOf(date: string) {
  const year = Number(date.slice(0, 4))
  return date >= adventStart(year) ? year + 1 : year
}

function segmentsOf(year: number): LiturgicalSegment[] {
  const at = anchors(year)
  const segment = (season: LiturgicalSeason, start: string, end: string): LiturgicalSegment => ({
    season,
    label: LITURGICAL_SEASON_LABELS[season],
    color: SEASON_COLORS[season],
    start,
    end,
  })
  return [
    segment('ADVENT', at.start, shiftDate(at.christmas, -1)),
    segment('CHRISTMAS', at.christmas, at.baptism),
    segment('ORDINARY', shiftDate(at.baptism, 1), shiftDate(at.ashes, -1)),
    segment('LENT', at.ashes, shiftDate(at.easter, -1)),
    segment('EASTER', at.easter, at.pentecost),
    segment('ORDINARY', shiftDate(at.pentecost, 1), at.end),
  ]
}

/** Os tempos do ano litúrgico que contém a data, do Advento a Cristo Rei. */
export function liturgicalYear(date: string) {
  const year = liturgicalYearOf(date)
  const segments = segmentsOf(year)
  const index = segments.findIndex((segment) => date >= segment.start && date <= segment.end)
  const following = segments[index + 1] ?? segmentsOf(year + 1)[0]
  return { year, segments, index, next: following ? { ...following, inDays: daysBetween(date, following.start) } : null }
}

/** Solenidades e festas do ano, por data. As primeiras da lista têm precedência. */
function feastsOf(year: number) {
  const at = anchors(year)
  const feasts = new Map<string, Feast>()
  const add = (date: string, title: string, color: LiturgicalColor, options: { solemn?: boolean; vigil?: boolean } = {}) => {
    if (!feasts.has(date)) feasts.set(date, { title, color, solemn: options.solemn ?? false, vigil: options.vigil })
  }
  const solemn = { solemn: true }
  const obligation = { solemn: true, vigil: true }
  const day = (month: number, value: number, civil = year) => isoDate(civil, month, value)
  const previous = year - 1

  // Semana Santa, Páscoa e o que depende dela.
  add(at.ashes, 'Quarta-feira de Cinzas', 'ROXO', solemn)
  add(shiftDate(at.easter, -7), 'Domingo de Ramos', 'VERMELHO', obligation)
  add(shiftDate(at.easter, -3), 'Quinta-feira Santa', 'BRANCO', solemn)
  add(shiftDate(at.easter, -2), 'Sexta-feira Santa', 'VERMELHO', solemn)
  add(shiftDate(at.easter, -1), 'Sábado Santo', 'ROXO', solemn)
  add(at.easter, 'Páscoa da Ressurreição', 'BRANCO', obligation)
  for (let offset = 1; offset <= 6; offset += 1) add(shiftDate(at.easter, offset), 'Oitava da Páscoa', 'BRANCO', solemn)
  add(shiftDate(at.easter, 7), '2º Domingo da Páscoa, da Divina Misericórdia', 'BRANCO', obligation)
  add(shiftDate(at.easter, 42), 'Ascensão do Senhor', 'BRANCO', obligation)
  add(at.pentecost, 'Pentecostes', 'VERMELHO', obligation)
  add(shiftDate(at.easter, 56), 'Santíssima Trindade', 'BRANCO', obligation)
  add(shiftDate(at.easter, 60), 'Corpus Christi', 'BRANCO', obligation)
  add(shiftDate(at.easter, 68), 'Sagrado Coração de Jesus', 'BRANCO', solemn)
  add(shiftDate(adventStart(year), -7), 'Cristo Rei do Universo', 'BRANCO', obligation)

  // Advento e Natal (caem no ano civil anterior até 31 de dezembro).
  add(day(12, 8, previous), 'Imaculada Conceição', 'BRANCO', obligation)
  add(at.christmas, 'Natal do Senhor', 'BRANCO', obligation)
  const christmasOctaveSunday = sundayOnOrAfter(day(12, 26, previous))
  add(christmasOctaveSunday <= day(12, 31, previous) ? christmasOctaveSunday : day(12, 30, previous), 'Sagrada Família', 'BRANCO')
  add(day(1, 1), 'Santa Maria, Mãe de Deus', 'BRANCO', obligation)
  add(at.epiphany, 'Epifania do Senhor', 'BRANCO', obligation)
  add(at.baptism, 'Batismo do Senhor', 'BRANCO')

  // São José e a Anunciação saem da Semana Santa e dos domingos da Quaresma.
  const holyWeek = shiftDate(at.easter, -7)
  const inHolyDays = (date: string) => date >= holyWeek && date <= shiftDate(at.easter, 7)
  const joseph = day(3, 19)
  add(inHolyDays(joseph) ? shiftDate(holyWeek, -1) : weekdayOf(joseph) === 0 ? day(3, 20) : joseph, 'São José', 'BRANCO', solemn)
  const annunciation = day(3, 25)
  add(
    inHolyDays(annunciation) ? shiftDate(at.easter, 8) : weekdayOf(annunciation) === 0 ? day(3, 26) : annunciation,
    'Anunciação do Senhor',
    'BRANCO',
    solemn,
  )

  // Solenidades e festas do Senhor que prevalecem sobre os domingos do Tempo Comum.
  add(day(2, 2), 'Apresentação do Senhor', 'BRANCO', solemn)
  add(day(6, 24), 'Natividade de São João Batista', 'BRANCO', solemn)
  add(sundayOnOrAfter(day(6, 28)), 'São Pedro e São Paulo', 'VERMELHO', obligation)
  add(day(8, 6), 'Transfiguração do Senhor', 'BRANCO', solemn)
  add(sundayOnOrAfter(day(8, 15)), 'Assunção de Nossa Senhora', 'BRANCO', obligation)
  add(day(9, 14), 'Exaltação da Santa Cruz', 'VERMELHO', solemn)
  add(day(10, 12), 'Nossa Senhora Aparecida', 'BRANCO', solemn)
  add(day(11, 2), 'Fiéis Defuntos', 'ROXO', solemn)
  // Quando Finados cai no domingo, Todos os Santos fica no próprio dia 1º.
  add(weekdayOf(day(11, 2)) === 0 ? day(11, 1) : sundayOnOrAfter(day(11, 1)), 'Todos os Santos', 'BRANCO', obligation)
  add(day(11, 9), 'Dedicação da Basílica do Latrão', 'BRANCO', solemn)

  // Festas, que cedem lugar aos domingos.
  const minor: [number, number, string, LiturgicalColor, number?][] = [
    // Santo André fecha ou abre o ano litúrgico, conforme o início do Advento.
    [11, 30, 'Santo André', 'VERMELHO', previous],
    [11, 30, 'Santo André', 'VERMELHO'],
    [12, 12, 'Nossa Senhora de Guadalupe', 'BRANCO', previous],
    [12, 26, 'Santo Estêvão', 'VERMELHO', previous],
    [12, 27, 'São João Evangelista', 'BRANCO', previous],
    [12, 28, 'Santos Inocentes', 'VERMELHO', previous],
    [1, 25, 'Conversão de São Paulo', 'BRANCO'],
    [2, 22, 'Cátedra de São Pedro', 'BRANCO'],
    [4, 25, 'São Marcos', 'VERMELHO'],
    [5, 3, 'São Filipe e São Tiago', 'VERMELHO'],
    [5, 14, 'São Matias', 'VERMELHO'],
    [5, 31, 'Visitação de Nossa Senhora', 'BRANCO'],
    [7, 3, 'São Tomé', 'VERMELHO'],
    [7, 22, 'Santa Maria Madalena', 'BRANCO'],
    [7, 25, 'São Tiago', 'VERMELHO'],
    [8, 10, 'São Lourenço', 'VERMELHO'],
    [8, 23, 'Santa Rosa de Lima', 'BRANCO'],
    [8, 24, 'São Bartolomeu', 'VERMELHO'],
    [9, 8, 'Natividade de Nossa Senhora', 'BRANCO'],
    [9, 21, 'São Mateus', 'VERMELHO'],
    [9, 29, 'São Miguel, São Gabriel e São Rafael', 'BRANCO'],
    [10, 18, 'São Lucas', 'VERMELHO'],
    [10, 28, 'São Simão e São Judas', 'VERMELHO'],
  ]
  for (const [month, value, title, color, civil] of minor) {
    const date = day(month, value, civil)
    if (weekdayOf(date) !== 0) add(date, title, color)
  }
  return feasts
}

const feastCache = new Map<number, Map<string, Feast>>()

function feastOn(date: string) {
  const year = liturgicalYearOf(date)
  let feasts = feastCache.get(year)
  if (!feasts) {
    feasts = feastsOf(year)
    feastCache.set(year, feasts)
  }
  return feasts.get(date) ?? null
}

/** "4º Domingo do Advento" aos domingos; "4ª semana do Advento" nos outros dias. */
function ordinal(week: number, sunday: boolean, season: string) {
  return sunday ? `${week}º Domingo ${season}` : `${week}ª semana ${season}`
}

function weekTitle(date: string, season: LiturgicalSeason) {
  const at = anchors(liturgicalYearOf(date))
  const sunday = weekdayOf(date) === 0
  const weeksFrom = (start: string) => Math.floor(daysBetween(start, date) / 7) + 1
  switch (season) {
    case 'ADVENT':
      return ordinal(weeksFrom(at.start), sunday, 'do Advento')
    case 'CHRISTMAS':
      return date <= shiftDate(at.christmas, 7) ? 'Oitava do Natal' : 'Tempo do Natal'
    case 'LENT': {
      const first = shiftDate(at.easter, -42)
      if (date < first) return 'Dias depois das Cinzas'
      return date > shiftDate(at.easter, -7) ? 'Semana Santa' : ordinal(weeksFrom(first), sunday, 'da Quaresma')
    }
    case 'EASTER':
      return ordinal(weeksFrom(at.easter), sunday, 'da Páscoa')
    case 'ORDINARY': {
      if (date < at.ashes) return ordinal(weeksFrom(sundayOnOrBefore(at.baptism)), sunday, 'do Tempo Comum')
      // Depois de Pentecostes conta-se de trás para frente: Cristo Rei é sempre o 34º domingo.
      const last = shiftDate(at.end, -6)
      return ordinal(34 - daysBetween(sundayOnOrBefore(date), last) / 7, sunday, 'do Tempo Comum')
    }
  }
}

/** Cor e nome litúrgico de um dia. */
export function liturgicalDay(date: string): LiturgicalDay {
  const { segments, index } = liturgicalYear(date)
  const season = segments[index]?.season ?? 'ORDINARY'
  const feast = feastOn(date)
  // Domingos do Advento, da Quaresma e da Páscoa só cedem às celebrações do próprio tempo.
  if (feast) return { date, season, color: feast.color, title: feast.title, feast: true }
  const title = weekTitle(date, season)
  const rose = title === '3º Domingo do Advento' || title === '4º Domingo da Quaresma'
  return { date, season, color: rose ? 'ROSA' : SEASON_COLORS[season], title, feast: false }
}

/** A partir deste horário, a missa de sábado ou de véspera já é a do dia seguinte. */
const VIGIL_FROM = '16:00'

/** Dia litúrgico de uma celebração, contando a missa da véspera. */
export function liturgyOf(date: string, time: string): LiturgicalDay {
  const today = liturgicalDay(date)
  if (time < VIGIL_FROM) return today
  const tomorrow = shiftDate(date, 1)
  const next = feastOn(tomorrow)
  const strongVigil = next?.title === 'Natal do Senhor' || next?.title === 'Páscoa da Ressurreição'
  if (strongVigil) return liturgicalDay(tomorrow)
  const todayFeast = feastOn(date)
  if (weekdayOf(date) === 0 || todayFeast?.solemn) return today
  return weekdayOf(tomorrow) === 0 || next?.vigil ? liturgicalDay(tomorrow) : today
}
