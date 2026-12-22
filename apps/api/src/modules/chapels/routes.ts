import type { ChapelView } from '@coroinha/contracts'
import { chapelBodySchema } from '@coroinha/validators'
import type { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { conflict, notFound } from '../../lib/errors.js'
import { guard } from '../../lib/route.js'

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

async function listChapels(prisma: PrismaClient): Promise<ChapelView[]> {
  const rows = await prisma.chapel.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { coroinhas: { where: { archivedAt: null } }, celebrations: true } } },
  })
  return rows
    .map((row) => ({ id: row.id, name: row.name, coroinhas: row._count.coroinhas, celebrations: row._count.celebrations }))
    .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
}

/** Duas capelas não podem ter o mesmo nome, nem com maiúsculas e acentos de jeitos diferentes. */
async function assertFreeName(prisma: PrismaClient, name: string, exceptId?: string) {
  const others = await prisma.chapel.findMany({ where: exceptId ? { id: { not: exceptId } } : {}, select: { name: true } })
  const taken = others.some((other) => other.name.localeCompare(name, 'pt-BR', { sensitivity: 'base' }) === 0)
  if (taken) throw conflict('Já existe uma capela com este nome.')
}

async function load(prisma: PrismaClient, id: string) {
  const row = await prisma.chapel.findUnique({ where: { id } })
  if (!row) throw notFound('Capela não encontrada.')
  return row
}

export async function chapelRoutes(app: FastifyInstance) {
  app.get(
    '/api/chapels',
    guard('authenticated', async ({ prisma }) => ({ items: await listChapels(prisma) })),
  )

  app.post(
    '/api/chapels',
    guard('admin', async ({ prisma, body, audit }) => {
      const { name } = body(chapelBodySchema)
      await assertFreeName(prisma, name)
      const created = await prisma.chapel.create({ data: { name } })
      await audit({ action: 'chapel.create', entity: 'Chapel', entityId: created.id, metadata: { name } })
      return { id: created.id, name: created.name, coroinhas: 0, celebrations: 0 } satisfies ChapelView
    }),
  )

  app.patch(
    '/api/chapels/:id',
    guard<{ id: string }>('admin', async ({ prisma, params, body, audit }) => {
      const { name } = body(chapelBodySchema)
      const current = await load(prisma, params.id)
      await assertFreeName(prisma, name, current.id)
      await prisma.chapel.update({ where: { id: current.id }, data: { name } })
      await audit({ action: 'chapel.update', entity: 'Chapel', entityId: current.id, metadata: { from: current.name, name } })
      return { items: await listChapels(prisma) }
    }),
  )

  app.delete(
    '/api/chapels/:id',
    guard<{ id: string }>('admin', async ({ prisma, params, audit }) => {
      const current = await load(prisma, params.id)
      // Arquivados também contam: o histórico deles continua ligado à capela.
      const [coroinhas, celebrations] = await Promise.all([
        prisma.coroinha.count({ where: { chapelId: current.id } }),
        prisma.celebration.count({ where: { chapelId: current.id } }),
      ])
      if (coroinhas || celebrations) {
        const parts = [coroinhas ? plural(coroinhas, 'coroinha', 'coroinhas') : null, celebrations ? plural(celebrations, 'celebração', 'celebrações') : null]
        throw conflict(`${current.name} ainda tem ${parts.filter(Boolean).join(' e ')}. Mude a comunidade deles antes de excluir.`, 'IN_USE')
      }
      await prisma.chapel.delete({ where: { id: current.id } })
      await audit({ action: 'chapel.delete', entity: 'Chapel', entityId: current.id, metadata: { name: current.name } })
      return { ok: true }
    }),
  )
}
