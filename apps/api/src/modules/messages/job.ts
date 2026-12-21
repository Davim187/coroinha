import type { PrismaClient } from '@prisma/client'
import { env } from '../../config.js'
import { todayInBrazil } from '../../domain/index.js'
import { writeAudit } from '../../lib/route.js'
import { whatsappConfigured } from '../../lib/whatsapp.js'
import { loadBirthdays, sendBirthdays } from './service.js'

const INTERVAL = 5 * 60 * 1000

function timeInBrazil(now: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
}

/** Manda a mensagem do dia quando o horário escolhido já passou e ela ainda não saiu. */
export async function runBirthdayJob(prisma: PrismaClient, now = new Date()) {
  if (!whatsappConfigured()) return null
  const settings = await prisma.setting.findUnique({ where: { id: 'default' } })
  if (!settings?.birthdayEnabled || !settings.whatsappGroupId) return null
  if (timeInBrazil(now) < settings.birthdayTime) return null
  const today = todayInBrazil(now)
  const birthdays = await loadBirthdays(prisma, today)
  if (!birthdays.text || birthdays.sentAt) return null
  const result = await sendBirthdays(prisma, today)
  await writeAudit(prisma, { action: 'message.birthday', entity: 'GroupMessage', entityId: result.id, metadata: { automatic: true } })
  return result
}

export function startBirthdayJob(prisma: PrismaClient, log?: { info: (msg: string) => void; error: (err: unknown) => void }) {
  if (env.nodeEnv === 'test') return () => undefined
  const tick = async () => {
    try {
      const result = await runBirthdayJob(prisma)
      if (result) log?.info(`Mensagem de aniversário enviada (${result.people}).`)
    } catch (error) {
      log?.error(error)
    }
  }
  void tick()
  const timer = setInterval(() => void tick(), INTERVAL)
  return () => clearInterval(timer)
}
