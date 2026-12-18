import type { AuditView, BrandView } from '@coroinha/contracts'
import { settingsSchema } from '@coroinha/validators'
import type { FastifyInstance } from 'fastify'
import { loadSettings, presentSettings } from '../../lib/settings.js'
import { guard } from '../../lib/route.js'

export async function settingsRoutes(app: FastifyInstance) {
  app.get(
    '/api/settings',
    guard('authenticated', async ({ prisma }) => presentSettings(await loadSettings(prisma))),
  )

  // Rota pública (liberada em app.ts): o login e os formulários mostram a identidade da paróquia.
  app.get('/api/public/brand', async (request, reply): Promise<BrandView> => {
    const settings = await loadSettings(request.server.prisma)
    reply.header('Cache-Control', 'public, max-age=300')
    return { parishName: settings.parishName, parishLogo: settings.parishLogo }
  })

  app.patch(
    '/api/settings',
    guard('admin', async ({ prisma, body, audit }) => {
      const settings = await prisma.setting.update({ where: { id: 'default' }, data: body(settingsSchema) })
      await audit({ action: 'settings.update', entity: 'Setting', entityId: settings.id })
      return presentSettings(settings)
    }),
  )

  app.get(
    '/api/audit',
    guard('admin', async ({ prisma }) => {
      const rows = await prisma.auditLog.findMany({
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
      const items: AuditView[] = rows.map((row) => ({
        id: row.id,
        action: row.action,
        entity: row.entity,
        entityId: row.entityId,
        createdAt: row.createdAt.toISOString(),
        userName: row.user?.name ?? null,
      }))
      return { items }
    }),
  )
}
