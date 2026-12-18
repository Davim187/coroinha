import type { SettingsView } from '@coroinha/contracts'
import type { PrismaClient } from '@prisma/client'

export function loadSettings(prisma: PrismaClient) {
  return prisma.setting.findUniqueOrThrow({ where: { id: 'default' } })
}

export function presentSettings(settings: Awaited<ReturnType<typeof loadSettings>>): SettingsView {
  return {
    parishName: settings.parishName,
    parishLogo: settings.parishLogo,
    celebrationDurationMinutes: settings.celebrationDurationMinutes,
    balanceWindowDays: settings.balanceWindowDays,
  }
}
