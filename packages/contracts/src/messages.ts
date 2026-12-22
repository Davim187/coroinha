import { isoDate, weekdayOf } from './dates'
import { ROLE_LABELS } from './enums'
import { LITURGICAL_COLOR_LABELS, liturgyOf } from './liturgy'
import { WEEKDAY_LABELS } from './recurrence'
import type { CelebrationDetail, ChapelRef } from './views'

export const DEFAULT_BIRTHDAY_TEMPLATE = [
  '🎂 Hoje é aniversário de *{nomes}*!',
  '',
  'Que Deus conceda saúde, alegria e muitos anos de serviço no altar.',
  '',
  '{paroquia}',
].join('\n')

export const DEFAULT_BIRTHDAY_TIME = '08:00'

/** Junta nomes como se fala: "Ana", "Ana e Bia", "Ana, Bia e Caio". */
export function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}

export function birthdayMessage(template: string, names: string[], parishName: string) {
  return template.replaceAll('{nomes}', joinNames(names)).replaceAll('{paroquia}', parishName).trim()
}

/** Dia da festa no ano pedido. Quem nasceu em 29/02 comemora em 28/02 quando o ano não é bissexto. */
export function birthdayIn(birthDate: string, year: number) {
  const month = Number(birthDate.slice(5, 7))
  const day = Number(birthDate.slice(8, 10))
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1
  return isoDate(year, month, month === 2 && day === 29 && !leap ? 28 : day)
}

/** Texto da escala pronto para o WhatsApp, em que *asteriscos* viram negrito. */
export function scaleMessage(
  celebration: Pick<CelebrationDetail, 'title' | 'date' | 'time' | 'location' | 'chapel' | 'notes' | 'roles' | 'assignments'>,
  parishName: string,
) {
  const nameOf = new Map(celebration.assignments.map((item) => [item.role, item.coroinhaName]))
  const date = celebration.date.split('-').reverse().join('/')
  const color = LITURGICAL_COLOR_LABELS[liturgyOf(celebration.date, celebration.time).color].toLowerCase()
  return [
    `*${celebration.title}*`,
    `${WEEKDAY_LABELS[weekdayOf(celebration.date)]}, ${date}, às ${celebration.time}`,
    celebration.chapel?.name ?? null,
    celebration.location,
    `Cor litúrgica: ${color}`,
    '',
    ...celebration.roles
      .filter((item) => item.enabled)
      .map((item) => `*${ROLE_LABELS[item.role]}:* ${nameOf.get(item.role) ?? 'falta definir'}`),
    ...(celebration.notes ? ['', celebration.notes] : []),
    '',
    'Quem não puder servir, avise a coordenação.',
    parishName,
  ]
    .filter((line): line is string => line !== null)
    .join('\n')
}

export type WhatsappGroup = { id: string; name: string; size: number | null }

/** O que qualquer tela precisa saber antes de oferecer o envio direto. */
export type MessageStatus = {
  /** Servidor do WhatsApp configurado no ambiente. */
  configured: boolean
  /** Configurado e com grupo escolhido. */
  ready: boolean
  groupName: string | null
}

export type MessageSettingsView = MessageStatus & {
  groupId: string | null
  birthdayEnabled: boolean
  birthdayTime: string
  birthdayTemplate: string
}

export type MessageConnection = { connected: boolean; reason: string | null; groups: WhatsappGroup[] }

export type BirthdayPerson = { coroinhaId: string; name: string; date: string; age: number; chapel: ChapelRef | null }

export type BirthdaysView = {
  today: BirthdayPerson[]
  /** Aniversários dos próximos 14 dias, sem os de hoje. */
  upcoming: BirthdayPerson[]
  /** Mensagem de hoje, ou null quando ninguém faz aniversário. */
  text: string | null
  sentAt: string | null
  automatic: boolean
}
