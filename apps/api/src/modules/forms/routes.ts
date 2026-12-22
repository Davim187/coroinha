import { randomBytes } from 'node:crypto'
import type { FormAnswers, FormDetail, FormField, FormResponseView, FormSummary, PublicFormView } from '@coroinha/contracts'
import { formBodySchema, listQuerySchema, paginationSchema, validateFormAnswers, type FormBody } from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { clean } from '../../domain/index.js'
import { ApiError, invalid, notFound } from '../../lib/errors.js'
import { csv, paginate, parse, sendCsv } from '../../lib/http.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { coroinhaFromResponse } from './coroinha.js'

type Id = { id: string }
type ResponseId = { id: string; responseId: string }
type Slug = { slug: string }

const formInclude = {
  createdBy: { select: { name: true } },
  _count: { select: { responses: true } },
  responses: { select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.FormInclude

type FormRecord = Prisma.FormGetPayload<{ include: typeof formInclude }>

/** Perguntas gravadas como JSON; o formato é garantido por `formBodySchema` na gravação. */
function fieldsOf(form: { fields: Prisma.JsonValue }): FormField[] {
  return Array.isArray(form.fields) ? (form.fields as unknown as FormField[]) : []
}

function summaryOf(form: FormRecord): FormSummary {
  return {
    id: form.id,
    title: form.title,
    description: form.description,
    slug: form.slug,
    status: form.status,
    fieldCount: fieldsOf(form).length,
    responseCount: form._count.responses,
    lastResponseAt: form.responses[0]?.createdAt.toISOString() ?? null,
    updatedAt: form.updatedAt.toISOString(),
  }
}

function present(form: FormRecord): FormDetail {
  return {
    ...summaryOf(form),
    fields: fieldsOf(form),
    successMessage: form.successMessage,
    createdBy: form.createdBy?.name ?? null,
  }
}

async function loadForm(prisma: PrismaClient, id: string) {
  const form = await prisma.form.findUnique({ where: { id }, include: formInclude })
  if (!form) throw notFound('Formulário não encontrado.')
  return form
}

function slugify(title: string) {
  const base = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  const suffix = randomBytes(4).toString('hex').slice(0, 6)
  return base ? `${base}-${suffix}` : suffix
}

function formData(body: FormBody) {
  const fields: FormField[] = body.fields.map((field) => ({
    id: field.id,
    type: field.type,
    label: field.label.trim(),
    help: clean(field.help),
    required: field.required,
    options: field.type === 'SELECT' || field.type === 'MULTI' ? field.options : [],
  }))
  return {
    title: body.title.trim(),
    description: clean(body.description),
    status: body.status,
    successMessage: clean(body.successMessage),
    fields: fields as unknown as Prisma.InputJsonValue,
  }
}

const responseInclude = {
  submittedBy: { select: { name: true } },
  coroinha: { select: { id: true, fullName: true } },
} satisfies Prisma.FormResponseInclude

function presentResponse(row: Prisma.FormResponseGetPayload<{ include: typeof responseInclude }>): FormResponseView {
  return {
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    submittedBy: row.submittedBy?.name ?? null,
    answers: (row.answers ?? {}) as FormAnswers,
    coroinha: row.coroinha,
  }
}

function answerText(value: FormAnswers[string] | undefined) {
  if (value === undefined) return ''
  return Array.isArray(value) ? value.join(', ') : value
}

const responsesQuerySchema = paginationSchema.extend({
  format: z.enum(['json', 'csv']).default('json'),
  pageSize: z.coerce.number().int().positive().max(200).default(50),
})

export async function formRoutes(app: FastifyInstance) {
  app.get(
    '/api/forms',
    guard('forms.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const where: Prisma.FormWhereInput = {}
      if (input.q) where.title = { contains: input.q, mode: 'insensitive' }
      if (input.status === 'DRAFT' || input.status === 'OPEN' || input.status === 'CLOSED') where.status = input.status
      const rows = await prisma.form.findMany({ where, include: formInclude, orderBy: { updatedAt: 'desc' } })
      return paginate(rows.map(summaryOf), input)
    }),
  )

  app.post(
    '/api/forms',
    guard('forms.write', async ({ auth, prisma, body, audit }) => {
      const input = body(formBodySchema)
      const created = await prisma.form.create({ data: { ...formData(input), slug: slugify(input.title), createdById: auth.id } })
      await audit({ action: 'form.create', entity: 'Form', entityId: created.id, metadata: { title: created.title } })
      return present(await loadForm(prisma, created.id))
    }),
  )

  app.get('/api/forms/:id', guard<Id>('forms.read', async ({ prisma, params }) => present(await loadForm(prisma, params.id))))

  app.patch(
    '/api/forms/:id',
    guard<Id>('forms.write', async ({ prisma, params, body, audit }) => {
      await loadForm(prisma, params.id)
      const input = body(formBodySchema)
      await prisma.form.update({ where: { id: params.id }, data: formData(input) })
      await audit({ action: 'form.update', entity: 'Form', entityId: params.id, metadata: { title: input.title, status: input.status } })
      return present(await loadForm(prisma, params.id))
    }),
  )

  app.delete(
    '/api/forms/:id',
    guard<Id>('forms.write', async ({ prisma, params, audit, reply }) => {
      const form = await loadForm(prisma, params.id)
      await prisma.form.delete({ where: { id: form.id } })
      await audit({
        action: 'form.delete',
        entity: 'Form',
        entityId: form.id,
        metadata: { title: form.title, responses: form._count.responses },
      })
      return reply.status(204).send()
    }),
  )

  app.get(
    '/api/forms/:id/responses',
    guard<Id>('forms.read', async ({ prisma, params, query, reply }) => {
      const input = query(responsesQuerySchema)
      const form = await loadForm(prisma, params.id)
      const rows = await prisma.formResponse.findMany({
        where: { formId: form.id },
        include: responseInclude,
        orderBy: { createdAt: 'desc' },
      })
      const items = rows.map(presentResponse)
      const filtered = input.q
        ? items.filter((item) => {
            const needle = input.q!.toLocaleLowerCase('pt-BR')
            return Object.values(item.answers).some((value) => answerText(value).toLocaleLowerCase('pt-BR').includes(needle))
          })
        : items
      if (input.format === 'csv') {
        const fields = fieldsOf(form)
        const content = csv(
          ['Enviado em', ...fields.map((field) => field.label)],
          filtered.map((item) => [
            new Date(item.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
            ...fields.map((field) => answerText(item.answers[field.id])),
          ]),
        )
        return sendCsv(reply, `respostas-${form.slug}.csv`, content)
      }
      return paginate(filtered, input)
    }),
  )

  app.post(
    '/api/forms/:id/responses/:responseId/coroinha',
    guard<ResponseId>(['forms.read', 'coroinhas.write'], async ({ auth, prisma, params, audit }) => {
      const form = await loadForm(prisma, params.id)
      const result = await coroinhaFromResponse(prisma, {
        formId: form.id,
        responseId: params.responseId,
        fields: fieldsOf(form),
        formTitle: form.title,
        canCreateChapel: auth.role === 'ADMIN',
      })
      if (result.chapelCreated) {
        await audit({ action: 'chapel.create', entity: 'Chapel', metadata: { name: result.chapelCreated, formId: form.id, responseId: params.responseId } })
      }
      await audit({
        action: result.created ? 'coroinha.create' : 'form.response.link',
        entity: 'Coroinha',
        entityId: result.coroinha.id,
        metadata: { formId: form.id, responseId: params.responseId },
      })
      return result
    }),
  )

  app.delete(
    '/api/forms/:id/responses/:responseId',
    guard<ResponseId>('forms.write', async ({ prisma, params, audit, reply }) => {
      const response = await prisma.formResponse.findFirst({ where: { id: params.responseId, formId: params.id } })
      if (!response) throw notFound('Resposta não encontrada.')
      await prisma.formResponse.delete({ where: { id: response.id } })
      await audit({ action: 'form.response.delete', entity: 'FormResponse', entityId: response.id, metadata: { formId: params.id } })
      return reply.status(204).send()
    }),
  )

  // Rotas públicas: liberadas da autenticação em app.ts.
  app.get('/api/public/forms/:slug', async (request): Promise<PublicFormView> => {
    const { slug } = request.params as Slug
    const prisma = request.server.prisma
    const form = await prisma.form.findUnique({ where: { slug } })
    if (!form || form.status === 'DRAFT') throw notFound('Formulário não encontrado.')
    if (form.status === 'CLOSED') throw new ApiError(410, 'CLOSED', 'Este formulário foi encerrado e não recebe mais respostas.')
    const settings = await loadSettings(prisma)
    return { title: form.title, description: form.description, parishName: settings.parishName, parishLogo: settings.parishLogo, fields: fieldsOf(form) }
  })

  app.post(
    '/api/public/forms/:slug/responses',
    { config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } },
    async (request, reply) => {
      const { slug } = request.params as Slug
      const prisma = request.server.prisma
      const form = await prisma.form.findUnique({ where: { slug } })
      if (!form || form.status === 'DRAFT') throw notFound('Formulário não encontrado.')
      if (form.status === 'CLOSED') throw new ApiError(410, 'CLOSED', 'Este formulário foi encerrado e não recebe mais respostas.')
      const body = parse(z.object({ answers: z.record(z.unknown()) }), request.body)
      const { answers, errors } = validateFormAnswers(fieldsOf(form), body.answers)
      if (Object.keys(errors).length) throw invalid('Confira as respostas destacadas.', { fieldErrors: errors })
      if (!Object.keys(answers).length) throw invalid('Responda ao menos uma pergunta.')
      const created = await prisma.formResponse.create({
        data: { formId: form.id, answers: answers as Prisma.InputJsonValue, ip: request.ip },
      })
      return reply.status(201).send({ id: created.id, message: form.successMessage ?? 'Resposta enviada. Obrigado!' })
    },
  )
}
