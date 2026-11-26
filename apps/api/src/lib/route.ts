import { hasPermission, type Permission } from '@coroinha/contracts'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { z, ZodTypeAny } from 'zod'
import type { AuthContext } from '../types.js'
import { forbidden, unauthorized } from './errors.js'
import { parse } from './http.js'

export type Access = Permission | 'admin' | 'authenticated'

export type RouteContext<Params> = {
  auth: AuthContext
  params: Params
  prisma: PrismaClient
  request: FastifyRequest
  reply: FastifyReply
  body: <S extends ZodTypeAny>(schema: S) => z.output<S>
  query: <S extends ZodTypeAny>(schema: S) => z.output<S>
  audit: (entry: { action: string; entity: string; entityId?: string | null; metadata?: Prisma.InputJsonValue }) => Promise<void>
}

export async function writeAudit(
  prisma: PrismaClient | Prisma.TransactionClient,
  entry: {
    userId?: string | null
    action: string
    entity: string
    entityId?: string | null
    metadata?: Prisma.InputJsonValue
    ip?: string | null
  },
) {
  await prisma.auditLog.create({
    data: {
      userId: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      metadata: entry.metadata,
      ip: entry.ip ?? null,
    },
  })
}

export function assertAccess(auth: AuthContext, access: Access) {
  if (access === 'authenticated') return
  if (access === 'admin') {
    if (auth.role !== 'ADMIN') throw forbidden('Apenas um administrador pode realizar esta ação.')
    return
  }
  if (!hasPermission(auth.role, auth.permissions, access)) throw forbidden()
}

export function can(auth: AuthContext, permission: Permission) {
  return hasPermission(auth.role, auth.permissions, permission)
}

/**
 * Envolve um handler autenticado: confere todas as permissões pedidas e entrega um
 * contexto com usuário, parâmetros, leitura validada do corpo e da query e auditoria.
 */
export function guard<Params = Record<string, never>>(
  access: Access | Access[],
  handler: (context: RouteContext<Params>) => unknown,
) {
  const required = Array.isArray(access) ? access : [access]
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = request.auth
    if (!auth) throw unauthorized()
    for (const item of required) assertAccess(auth, item)
    const prisma = request.server.prisma
    return handler({
      auth,
      params: request.params as Params,
      prisma,
      request,
      reply,
      body: (schema) => parse(schema, request.body),
      query: (schema) => parse(schema, request.query),
      audit: (entry) => writeAudit(prisma, { ...entry, userId: auth.id, ip: request.ip }),
    })
  }
}
