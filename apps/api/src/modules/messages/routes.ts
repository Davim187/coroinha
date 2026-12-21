import type { MessageConnection } from '@coroinha/contracts'
import { messageSettingsSchema, scaleMessageSchema } from '@coroinha/validators'
import type { FastifyInstance } from 'fastify'
import { ApiError } from '../../lib/errors.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { whatsappConfigured, whatsappConnected, whatsappGroups } from '../../lib/whatsapp.js'
import { getCelebration } from '../celebrations/service.js'
import { deliver, loadBirthdays, messageSettings, messageStatus, sendBirthdays } from './service.js'

export async function messageRoutes(app: FastifyInstance) {
  app.get(
    '/api/messages/status',
    guard('authenticated', async ({ prisma }) => messageStatus(await loadSettings(prisma))),
  )

  app.get(
    '/api/messages/settings',
    guard('admin', async ({ prisma }) => messageSettings(await loadSettings(prisma))),
  )

  app.patch(
    '/api/messages/settings',
    guard('admin', async ({ prisma, body, audit }) => {
      const { groupId, groupName, ...birthday } = body(messageSettingsSchema)
      const settings = await prisma.setting.update({
        where: { id: 'default' },
        data: { ...birthday, whatsappGroupId: groupId, whatsappGroupName: groupId ? groupName : null },
      })
      await audit({ action: 'message.settings', entity: 'Setting', entityId: settings.id })
      return messageSettings(settings)
    }),
  )

  // Consulta o número conectado. Uma falha aqui é informação para a tela, não um erro da página.
  app.get(
    '/api/messages/connection',
    guard('admin', async (): Promise<MessageConnection> => {
      if (!whatsappConfigured()) return { connected: false, reason: 'O servidor do WhatsApp ainda não foi configurado.', groups: [] }
      try {
        if (!(await whatsappConnected())) {
          return { connected: false, reason: 'O número está desconectado. Leia o QR code outra vez no servidor do WhatsApp.', groups: [] }
        }
        return { connected: true, reason: null, groups: await whatsappGroups() }
      } catch (error) {
        if (error instanceof ApiError) return { connected: false, reason: error.message, groups: [] }
        throw error
      }
    }),
  )

  app.post(
    '/api/messages/test',
    guard('admin', async ({ prisma, audit }) => {
      const settings = await loadSettings(prisma)
      const sent = await deliver(prisma, { kind: 'TEST', text: `Teste do sistema da ${settings.parishName}. As mensagens da pastoral vão chegar neste grupo.` })
      await audit({ action: 'message.test', entity: 'GroupMessage', entityId: sent.id })
      return { groupName: sent.groupName }
    }),
  )

  app.get(
    '/api/messages/birthdays',
    guard('coroinhas.read', async ({ prisma }) => loadBirthdays(prisma)),
  )

  app.post(
    '/api/messages/birthdays',
    guard('coroinhas.write', async ({ prisma, audit }) => {
      const sent = await sendBirthdays(prisma)
      await audit({ action: 'message.birthday', entity: 'GroupMessage', entityId: sent.id })
      return { groupName: sent.groupName }
    }),
  )

  app.post(
    '/api/messages/scale',
    guard('scales.write', async ({ prisma, body, audit }) => {
      const { celebrationId, text } = body(scaleMessageSchema)
      const celebration = await getCelebration(prisma, celebrationId)
      const sent = await deliver(prisma, { kind: 'SCALE', text })
      await audit({ action: 'message.scale', entity: 'Celebration', entityId: celebration.id })
      return { groupName: sent.groupName }
    }),
  )
}
