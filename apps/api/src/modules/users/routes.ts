import { DEFAULT_PERMISSIONS, type UserRole, type UserView } from '@coroinha/contracts'
import { createUserSchema, listQuerySchema, resetPasswordSchema, userBodySchema } from '@coroinha/validators'
import type { Prisma, PrismaClient, User } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { conflict, notFound } from '../../lib/errors.js'
import { paging, presentUser } from '../../lib/http.js'
import { guard } from '../../lib/route.js'
import { hashPassword, revokeAllSessions } from '../auth/session.js'

function present(user: User): UserView {
  return { ...presentUser(user), createdAt: user.createdAt.toISOString() }
}

function permissionsFor(role: UserRole, requested?: string[]) {
  if (role === 'ADMIN') return DEFAULT_PERMISSIONS.ADMIN
  return requested ?? DEFAULT_PERMISSIONS[role]
}

async function assertKeepsAnAdmin(prisma: PrismaClient, current: User, nextRole: UserRole, nextStatus: string) {
  if (current.role !== 'ADMIN' || current.status !== 'ACTIVE') return
  if (nextRole === 'ADMIN' && nextStatus === 'ACTIVE') return
  const others = await prisma.user.count({ where: { role: 'ADMIN', status: 'ACTIVE', id: { not: current.id } } })
  if (others === 0) throw conflict('Deve permanecer ao menos um administrador ativo.', 'LAST_ADMIN')
}

async function assertEmailFree(prisma: PrismaClient, email: string, exceptId?: string) {
  const duplicate = await prisma.user.findFirst({ where: { email, id: exceptId ? { not: exceptId } : undefined } })
  if (duplicate) throw conflict('Já existe um usuário com este e-mail.')
}

async function loadUser(prisma: PrismaClient, id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw notFound('Usuário não encontrado.')
  return user
}

export async function userRoutes(app: FastifyInstance) {
  app.get(
    '/api/users',
    guard('admin', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const where: Prisma.UserWhereInput = {}
      if (input.q) {
        where.OR = [
          { name: { contains: input.q, mode: 'insensitive' } },
          { email: { contains: input.q, mode: 'insensitive' } },
        ]
      }
      if (input.status === 'ACTIVE' || input.status === 'INACTIVE') where.status = input.status
      const { page, pageSize, skip, take } = paging(input)
      const [total, rows] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({ where, orderBy: { name: 'asc' }, skip, take }),
      ])
      return { items: rows.map(present), page, pageSize, total }
    }),
  )

  app.post(
    '/api/users',
    guard('admin', async ({ prisma, body, audit }) => {
      const input = body(createUserSchema)
      const email = input.email.toLowerCase()
      await assertEmailFree(prisma, email)
      const user = await prisma.user.create({
        data: {
          name: input.name.trim(),
          email,
          passwordHash: await hashPassword(input.password),
          role: input.role,
          status: input.status ?? 'ACTIVE',
          permissions: permissionsFor(input.role, input.permissions),
        },
      })
      await audit({ action: 'user.create', entity: 'User', entityId: user.id, metadata: { role: user.role } })
      return present(user)
    }),
  )

  app.patch(
    '/api/users/:id',
    guard<{ id: string }>('admin', async ({ auth, prisma, params, body, audit }) => {
      const input = body(userBodySchema.omit({ password: true }))
      const current = await loadUser(prisma, params.id)
      const status = input.status ?? current.status
      if (current.id === auth.id && status === 'INACTIVE') {
        throw conflict('Você não pode desativar a própria conta.', 'SELF')
      }
      await assertKeepsAnAdmin(prisma, current, input.role, status)
      const email = input.email.toLowerCase()
      await assertEmailFree(prisma, email, current.id)
      const accessChanged = input.role !== current.role || status !== current.status
      const user = await prisma.user.update({
        where: { id: current.id },
        data: {
          name: input.name.trim(),
          email,
          role: input.role,
          status,
          permissions: permissionsFor(input.role, input.permissions),
          sessionVersion: accessChanged ? { increment: 1 } : undefined,
        },
      })
      await audit({
        action: 'user.update',
        entity: 'User',
        entityId: user.id,
        metadata: { role: user.role, status: user.status },
      })
      return present(user)
    }),
  )

  app.post(
    '/api/users/:id/password',
    guard<{ id: string }>('admin', async ({ prisma, params, body, audit }) => {
      const input = body(resetPasswordSchema)
      const current = await loadUser(prisma, params.id)
      await prisma.user.update({
        where: { id: current.id },
        data: { passwordHash: await hashPassword(input.password), sessionVersion: { increment: 1 } },
      })
      await revokeAllSessions(app, current.id)
      await audit({ action: 'user.password', entity: 'User', entityId: current.id })
      return { ok: true }
    }),
  )
}
