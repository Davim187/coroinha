import { effectivePermissions, type AuthUser, type Paginated } from '@coroinha/contracts'
import type { FastifyReply } from 'fastify'
import type { z, ZodTypeAny } from 'zod'
import { invalid } from './errors.js'

export function parse<S extends ZodTypeAny>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value ?? {})
  if (!result.success) throw invalid('Verifique os campos informados.', result.error.flatten())
  return result.data
}

export function paging(query: { page?: number; pageSize?: number }) {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize }
}

/** Pagina uma lista já filtrada em memória. */
export function paginate<T>(items: T[], query: { page?: number; pageSize?: number }): Paginated<T> {
  const { page, pageSize, skip } = paging(query)
  return { items: items.slice(skip, skip + pageSize), page, pageSize, total: items.length }
}

export function presentUser(user: {
  id: string
  name: string
  email: string
  role: AuthUser['role']
  status: AuthUser['status']
  permissions: string[]
}): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    permissions: effectivePermissions(user.role, user.permissions),
  }
}

type Cell = string | number | null | undefined

export function csv(headers: string[], rows: Cell[][]) {
  const escape = (value: Cell) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const lines = [headers, ...rows].map((row) => row.map(escape).join(';'))
  return `\uFEFF${lines.join('\n')}`
}

function safeFilename(filename: string) {
  return filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-')
}

export function sendCsv(reply: FastifyReply, filename: string, content: string) {
  return reply
    .header('content-type', 'text/csv; charset=utf-8')
    .header('content-disposition', `attachment; filename="${safeFilename(filename)}"`)
    .send(content)
}

export function sendXlsx(reply: FastifyReply, filename: string, content: Buffer) {
  return reply
    .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    .header('content-disposition', `attachment; filename="${safeFilename(filename)}"`)
    .send(content)
}

export function sendPdf(reply: FastifyReply, filename: string, content: Buffer) {
  return reply
    .header('content-type', 'application/pdf')
    .header('content-disposition', `attachment; filename="${safeFilename(filename)}"`)
    .send(content)
}
