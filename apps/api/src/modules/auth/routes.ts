import { changePasswordSchema, loginSchema } from '@coroinha/validators'
import type { FastifyInstance } from 'fastify'
import { ApiError, invalid, unauthorized } from '../../lib/errors.js'
import { parse, presentUser } from '../../lib/http.js'
import { guard, writeAudit } from '../../lib/route.js'
import {
  assertClientHeader,
  clearRefreshCookie,
  createSession,
  hashPassword,
  hashToken,
  readRefreshCookie,
  revokeAllSessions,
  setRefreshCookie,
  signAccess,
  verifyPassword,
} from './session.js'

export async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (request, reply) => {
    const body = parse(loginSchema, request.body)
    const user = await app.prisma.user.findUnique({ where: { email: body.email.toLowerCase() } })
    const valid = user ? await verifyPassword(body.password, user.passwordHash) : false
    if (!user || !valid) throw new ApiError(401, 'UNAUTHORIZED', 'E-mail ou senha incorretos.')
    if (user.status !== 'ACTIVE') {
      throw new ApiError(403, 'INACTIVE', 'Esta conta está inativa. Procure um administrador.')
    }
    setRefreshCookie(reply, await createSession(app, request, user.id))
    await writeAudit(app.prisma, { userId: user.id, action: 'auth.login', entity: 'User', entityId: user.id, ip: request.ip })
    return { accessToken: signAccess(app, user), user: presentUser(user) }
  })

  app.post('/api/auth/refresh', async (request, reply) => {
    assertClientHeader(request)
    const token = readRefreshCookie(request)
    if (!token) throw unauthorized()
    const session = await app.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    })
    if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.status !== 'ACTIVE') {
      clearRefreshCookie(reply)
      throw unauthorized()
    }
    await app.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } })
    setRefreshCookie(reply, await createSession(app, request, session.userId))
    return { accessToken: signAccess(app, session.user), user: presentUser(session.user) }
  })

  app.post('/api/auth/logout', async (request, reply) => {
    assertClientHeader(request)
    const token = readRefreshCookie(request)
    if (token) {
      await app.prisma.session.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      })
    }
    clearRefreshCookie(reply)
    return { ok: true }
  })

  app.get('/api/auth/me', guard('authenticated', ({ auth }) => ({ user: auth })))

  app.post(
    '/api/auth/password',
    guard('authenticated', async ({ auth, body, prisma, audit }) => {
      const input = body(changePasswordSchema)
      const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.id } })
      if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
        throw invalid('A senha atual está incorreta.')
      }
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(input.newPassword), sessionVersion: { increment: 1 } },
      })
      await revokeAllSessions(app, user.id)
      await audit({ action: 'auth.password', entity: 'User', entityId: user.id })
      return { accessToken: signAccess(app, updated), user: presentUser(updated) }
    }),
  )
}
