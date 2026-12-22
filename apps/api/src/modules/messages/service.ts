import {
  birthdayIn,
  birthdayMessage,
  DEFAULT_BIRTHDAY_TEMPLATE,
  shiftDate,
  type BirthdayPerson,
  type BirthdaysView,
  type MessageSettingsView,
  type MessageStatus,
} from '@coroinha/contracts'
import { Prisma, type PrismaClient } from '@prisma/client'
import { dateOnly, todayInBrazil } from '../../domain/index.js'
import { chapelSelect } from '../../lib/community.js'
import { conflict, invalid } from '../../lib/errors.js'
import { loadSettings } from '../../lib/settings.js'
import { sendToGroup, UncertainDelivery, whatsappConfigured } from '../../lib/whatsapp.js'

const UPCOMING_DAYS = 14

type Settings = Awaited<ReturnType<typeof loadSettings>>

export function messageStatus(settings: Settings): MessageStatus {
  const configured = whatsappConfigured()
  return { configured, ready: configured && Boolean(settings.whatsappGroupId), groupName: settings.whatsappGroupName }
}

export function messageSettings(settings: Settings): MessageSettingsView {
  return {
    ...messageStatus(settings),
    groupId: settings.whatsappGroupId,
    birthdayEnabled: settings.birthdayEnabled,
    birthdayTime: settings.birthdayTime,
    birthdayTemplate: settings.birthdayTemplate ?? DEFAULT_BIRTHDAY_TEMPLATE,
  }
}

const birthdayKey = (day: string) => `birthday:${day}`

export async function loadBirthdays(prisma: PrismaClient, today = todayInBrazil()): Promise<BirthdaysView> {
  const [settings, people, sent] = await Promise.all([
    loadSettings(prisma),
    prisma.coroinha.findMany({
      where: { status: 'ACTIVE', archivedAt: null, birthDate: { not: null } },
      select: { id: true, fullName: true, birthDate: true, chapel: chapelSelect },
      orderBy: { fullName: 'asc' },
    }),
    prisma.groupMessage.findUnique({ where: { key: birthdayKey(today) } }),
  ])
  const limit = shiftDate(today, UPCOMING_DAYS)
  const year = Number(today.slice(0, 4))
  const list = people
    .flatMap((person): BirthdayPerson[] => {
      if (!person.birthDate) return []
      const birthDate = dateOnly(person.birthDate)
      const thisYear = birthdayIn(birthDate, year)
      const date = thisYear >= today ? thisYear : birthdayIn(birthDate, year + 1)
      if (date > limit) return []
      return [{ coroinhaId: person.id, name: person.fullName, date, age: Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4)), chapel: person.chapel }]
    })
    .sort((left, right) => left.date.localeCompare(right.date))
  const celebrating = list.filter((person) => person.date === today)
  return {
    today: celebrating,
    upcoming: list.filter((person) => person.date !== today),
    text: celebrating.length
      ? birthdayMessage(
          settings.birthdayTemplate ?? DEFAULT_BIRTHDAY_TEMPLATE,
          celebrating.map((person) => person.name),
          settings.parishName,
        )
      : null,
    sentAt: sent?.createdAt.toISOString() ?? null,
    automatic: settings.birthdayEnabled && messageStatus(settings).ready,
  }
}

/**
 * Manda um texto ao grupo escolhido. Com `key`, reserva o envio antes de falar com o WhatsApp:
 * dois pedidos ao mesmo tempo mandam uma mensagem só. Se o WhatsApp recusar, a reserva é desfeita.
 */
export async function deliver(prisma: PrismaClient, message: { kind: string; text: string; key?: string }) {
  const settings = await loadSettings(prisma)
  if (!settings.whatsappGroupId) throw invalid('Escolha o grupo do WhatsApp em Configurações.')
  const groupId = settings.whatsappGroupId
  let record: { id: string }
  try {
    record = await prisma.groupMessage.create({ data: { ...message, groupId }, select: { id: true } })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Esta mensagem já foi enviada hoje.', 'ALREADY_SENT')
    }
    throw error
  }
  try {
    await sendToGroup(groupId, message.text)
  } catch (error) {
    if (!(error instanceof UncertainDelivery)) await prisma.groupMessage.delete({ where: { id: record.id } })
    throw error
  }
  return { id: record.id, groupName: settings.whatsappGroupName }
}

export async function sendBirthdays(prisma: PrismaClient, today = todayInBrazil()) {
  const birthdays = await loadBirthdays(prisma, today)
  if (!birthdays.text) throw invalid('Nenhum coroinha faz aniversário hoje.')
  const sent = await deliver(prisma, { kind: 'BIRTHDAY', key: birthdayKey(today), text: birthdays.text })
  return { ...sent, people: birthdays.today.length }
}
