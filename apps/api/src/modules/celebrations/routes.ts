import {
  LITURGICAL_ROLES,
  ROLE_LABELS,
  SCALE_STATUS_LABELS,
  SCALE_STATUSES,
  type ScaleStatus,
  LITURGICAL_COLOR_LABELS,
  communityName,
  liturgyOf,
} from '@coroinha/contracts'
import {
  assignmentsSchema,
  attendanceSchema,
  celebrationBodySchema,
  duplicateScaleSchema,
  fillScalesSchema,
  listQuerySchema,
  recurringCelebrationSchema,
  roleSettingsSchema,
} from '@coroinha/validators'
import type { Prisma } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { asDate, clean, todayInBrazil } from '../../domain/index.js'
import { checkedChapel, communityWhere } from '../../lib/community.js'
import { conflict, invalid, locked } from '../../lib/errors.js'
import { csv, paginate, paging, sendCsv, sendPdf } from '../../lib/http.js'
import { formatDateBr, pdfHeading, renderPdf } from '../../lib/pdf.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import {
  assertEditable,
  enabledRoles,
  getCelebration,
  loadCelebration,
  saveAssignments,
  summaryInclude,
  summaryOf,
} from './service.js'
import { createRecurring, fillVacancies, suggest } from './suggestions.js'

type Id = { id: string }

function isScaleStatus(value: string | undefined): value is ScaleStatus {
  return (SCALE_STATUSES as readonly string[]).includes(value ?? '')
}

export async function celebrationRoutes(app: FastifyInstance) {
  app.get(
    '/api/celebrations',
    guard('scales.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const today = asDate(todayInBrazil())
      const where: Prisma.CelebrationWhereInput = communityWhere(input.community)
      const date: Prisma.DateTimeFilter = {}
      if (input.q) where.title = { contains: input.q, mode: 'insensitive' }
      if (input.from) date.gte = asDate(input.from)
      if (input.to) date.lte = asDate(input.to)
      if (input.when === 'upcoming') date.gte = today
      if (input.when === 'past') date.lt = today
      if (Object.keys(date).length) where.date = date
      if (isScaleStatus(input.status)) where.status = input.status
      if (input.pending === '1') {
        where.status = isScaleStatus(input.status) && input.status !== 'COMPLETED'
          ? input.status
          : { in: ['DRAFT', 'PUBLISHED'] }
      }
      const orderBy: Prisma.CelebrationOrderByWithRelationInput[] =
        input.when === 'past' ? [{ date: 'desc' }, { time: 'desc' }] : [{ date: 'asc' }, { time: 'asc' }]
      const include = summaryInclude

      if (input.pending === '1') {
        const rows = await prisma.celebration.findMany({ where, include, orderBy })
        const pending = rows.map(summaryOf).filter((item) => item.filledRoles < item.requiredRoles)
        return paginate(pending, input)
      }
      const { page, pageSize, skip, take } = paging(input)
      const [total, rows] = await Promise.all([
        prisma.celebration.count({ where }),
        prisma.celebration.findMany({ where, include, orderBy, skip, take }),
      ])
      return { items: rows.map(summaryOf), page, pageSize, total }
    }),
  )

  app.post(
    '/api/celebrations',
    guard('scales.write', async ({ prisma, body, audit }) => {
      const input = body(celebrationBodySchema)
      const chapelId = await checkedChapel(prisma, input.chapelId)
      const created = await prisma.celebration.create({
        data: {
          title: input.title.trim(),
          date: asDate(input.date),
          time: input.time,
          location: clean(input.location),
          chapelId: chapelId ?? null,
          notes: clean(input.notes),
          enabledRoles: [...LITURGICAL_ROLES],
        },
      })
      await audit({ action: 'scale.create', entity: 'Celebration', entityId: created.id })
      return getCelebration(prisma, created.id)
    }),
  )

  app.post(
    '/api/celebrations/recurring',
    guard('scales.write', async ({ prisma, body, audit }) => {
      const input = body(recurringCelebrationSchema)
      const result = await createRecurring(prisma, input)
      if (!result.created) throw conflict('Todas essas missas já estão cadastradas.', 'DUPLICATE')
      await audit({ action: 'scale.recurring', entity: 'Celebration', metadata: { title: input.title.trim(), ...result } })
      return result
    }),
  )

  app.post(
    '/api/celebrations/fill',
    guard('scales.write', async ({ prisma, body, audit }) => {
      const result = await fillVacancies(prisma, body(fillScalesSchema))
      await audit({ action: 'scale.fill', entity: 'Celebration', metadata: result })
      return result
    }),
  )

  app.get(
    '/api/celebrations/:id',
    guard<Id>('scales.read', ({ prisma, params }) => getCelebration(prisma, params.id)),
  )

  app.patch(
    '/api/celebrations/:id',
    guard<Id>('scales.write', async ({ prisma, params, body, audit }) => {
      const input = body(celebrationBodySchema)
      const current = await loadCelebration(prisma, params.id)
      assertEditable(current.status)
      const chapelId = await checkedChapel(prisma, input.chapelId)
      await prisma.celebration.update({
        where: { id: current.id },
        data: {
          title: input.title.trim(),
          date: asDate(input.date),
          time: input.time,
          location: clean(input.location),
          chapelId,
          notes: clean(input.notes),
        },
      })
      await audit({ action: 'scale.update', entity: 'Celebration', entityId: current.id })
      return getCelebration(prisma, current.id)
    }),
  )

  app.delete(
    '/api/celebrations/:id',
    guard<Id>('scales.write', async ({ prisma, params, audit }) => {
      const current = await loadCelebration(prisma, params.id)
      await prisma.celebration.delete({ where: { id: current.id } })
      await audit({ action: 'scale.delete', entity: 'Celebration', entityId: current.id })
      return { ok: true }
    }),
  )

  app.patch(
    '/api/celebrations/:id/roles',
    guard<Id>('scales.write', async ({ prisma, params, body }) => {
      const input = body(roleSettingsSchema)
      const current = await loadCelebration(prisma, params.id)
      assertEditable(current.status, 'alterar as funções')
      for (const role of LITURGICAL_ROLES) {
        if (input.roles[role] === undefined) throw invalid('Informe a disponibilidade de todas as funções.')
        if (input.roles[role] === false && current.assignments.some((item) => item.role === role)) {
          throw conflict(`Remova o coroinha de ${ROLE_LABELS[role]} antes de desativar a função.`, 'ASSIGNED')
        }
      }
      await prisma.celebration.update({
        where: { id: current.id },
        data: { enabledRoles: LITURGICAL_ROLES.filter((role) => input.roles[role]) },
      })
      return getCelebration(prisma, current.id)
    }),
  )

  app.put(
    '/api/celebrations/:id/assignments',
    guard<Id>('scales.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(assignmentsSchema)
      const saved = await saveAssignments(prisma, params.id, input.assignments, auth)
      await audit({ action: 'scale.assign', entity: 'Celebration', entityId: params.id })
      return saved
    }),
  )

  app.post(
    '/api/celebrations/:id/suggestions',
    guard<Id>('scales.write', ({ prisma, params, body }) => suggest(prisma, params.id, body(assignmentsSchema).assignments)),
  )

  app.post(
    '/api/celebrations/:id/duplicate',
    guard<Id>('scales.write', async ({ prisma, params, body, audit }) => {
      const input = body(duplicateScaleSchema)
      const source = await loadCelebration(prisma, params.id)
      const skipped: string[] = []
      const copies = input.copyAssignments
        ? source.assignments.filter((assignment) => {
            const available = assignment.coroinha.status === 'ACTIVE' && !assignment.coroinha.archivedAt
            if (!available) skipped.push(assignment.coroinha.fullName)
            return available
          })
        : []
      const created = await prisma.celebration.create({
        data: {
          title: input.title?.trim() || source.title,
          date: asDate(input.date),
          time: input.time,
          location: source.location,
          chapelId: source.chapelId,
          notes: source.notes,
          enabledRoles: source.enabledRoles,
          duplicatedFromId: source.id,
          assignments: {
            create: copies.map((assignment) => ({
              role: assignment.role,
              coroinhaId: assignment.coroinhaId,
              overrideReason: assignment.overrideReason,
            })),
          },
        },
      })
      await audit({ action: 'scale.duplicate', entity: 'Celebration', entityId: created.id, metadata: { from: source.id } })
      return { celebration: await getCelebration(prisma, created.id), skipped }
    }),
  )

  app.post(
    '/api/celebrations/:id/publish',
    guard<Id>('scales.write', async ({ prisma, params, audit }) => {
      const current = await loadCelebration(prisma, params.id)
      if (current.status === 'COMPLETED') throw locked('A escala já foi concluída.')
      await prisma.celebration.update({
        where: { id: current.id },
        data: { status: 'PUBLISHED', publishedAt: current.publishedAt ?? new Date() },
      })
      await audit({ action: 'scale.publish', entity: 'Celebration', entityId: current.id })
      return getCelebration(prisma, current.id)
    }),
  )

  app.post(
    '/api/celebrations/:id/complete',
    guard<Id>('scales.write', async ({ prisma, params, audit }) => {
      const current = await loadCelebration(prisma, params.id)
      if (current.status !== 'PUBLISHED') throw locked('Publique a escala antes de concluí-la.')
      await prisma.celebration.update({
        where: { id: current.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      })
      await audit({ action: 'scale.complete', entity: 'Celebration', entityId: current.id })
      return getCelebration(prisma, current.id)
    }),
  )

  app.post(
    '/api/celebrations/:id/reopen',
    guard<Id>('scales.write', async ({ prisma, params, audit }) => {
      const current = await loadCelebration(prisma, params.id)
      await prisma.celebration.update({
        where: { id: current.id },
        data: { status: 'PUBLISHED', completedAt: null },
      })
      await audit({ action: 'scale.reopen', entity: 'Celebration', entityId: current.id })
      return getCelebration(prisma, current.id)
    }),
  )

  app.get(
    '/api/celebrations/:id/attendance',
    guard<Id>('scales.read', async ({ prisma, params }) => {
      const celebration = await loadCelebration(prisma, params.id)
      return {
        status: celebration.status,
        items: celebration.assignments.map((row) => ({
          assignmentId: row.id,
          role: row.role,
          coroinhaId: row.coroinhaId,
          coroinhaName: row.coroinha.fullName,
          status: row.attendance?.status ?? null,
          notes: row.attendance?.notes ?? null,
        })),
      }
    }),
  )

  app.put(
    '/api/celebrations/:id/attendance',
    guard<Id>('attendance.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(attendanceSchema)
      const celebration = await loadCelebration(prisma, params.id)
      if (celebration.status === 'DRAFT') throw locked('Publique a escala antes de registrar a presença.')
      const ids = celebration.assignments.map((item) => item.id)
      if (ids.length === 0) throw conflict('Não há coroinhas escalados.', 'EMPTY')
      const received = new Set(input.items.map((item) => item.assignmentId))
      if (received.size !== input.items.length || ids.length !== received.size || ids.some((id) => !received.has(id))) {
        throw invalid('Registre a presença de todos os coroinhas escalados.')
      }
      await prisma.$transaction(
        input.items.map((item) =>
          prisma.attendance.upsert({
            where: { assignmentId: item.assignmentId },
            create: { assignmentId: item.assignmentId, status: item.status, notes: clean(item.notes), recordedById: auth.id },
            update: { status: item.status, notes: clean(item.notes), recordedById: auth.id },
          }),
        ),
      )
      await audit({ action: 'attendance.save', entity: 'Celebration', entityId: celebration.id })
      return { ok: true }
    }),
  )

  app.get(
    '/api/celebrations/:id/export.csv',
    guard<Id>('scales.read', async ({ prisma, params, reply }) => {
      const celebration = await getCelebration(prisma, params.id)
      const byRole = new Map(celebration.assignments.map((item) => [item.role, item.coroinhaName]))
      const liturgy = liturgyOf(celebration.date, celebration.time)
      const content = csv(
        ['Celebração', 'Data', 'Horário', 'Comunidade', 'Local', 'Dia litúrgico', 'Cor litúrgica', 'Situação', 'Função', 'Coroinha'],
        enabledRoles(celebration.roles.filter((item) => item.enabled).map((item) => item.role)).map((role) => [
          celebration.title,
          celebration.date,
          celebration.time,
          communityName(celebration.chapel),
          celebration.location,
          liturgy.title,
          LITURGICAL_COLOR_LABELS[liturgy.color],
          SCALE_STATUS_LABELS[celebration.status],
          ROLE_LABELS[role],
          byRole.get(role) ?? '',
        ]),
      )
      return sendCsv(reply, `escala-${celebration.date}.csv`, content)
    }),
  )

  app.get(
    '/api/celebrations/:id/export.pdf',
    guard<Id>('scales.read', async ({ prisma, params, reply }) => {
      const celebration = await getCelebration(prisma, params.id)
      const settings = await loadSettings(prisma)
      const byRole = new Map(celebration.assignments.map((item) => [item.role, item.coroinhaName]))
      const liturgy = liturgyOf(celebration.date, celebration.time)
      const buffer = await renderPdf((doc) => {
        pdfHeading(doc, settings.parishName, 'Escala litúrgica')
        doc.font('Times-Bold').fontSize(16).text(celebration.title)
        doc.moveDown(0.3)
        doc.font('Times-Roman').fontSize(12)
        doc.text(`Data: ${formatDateBr(celebration.date)}    Horário: ${celebration.time}`)
        doc.text(`Comunidade: ${communityName(celebration.chapel)}`)
        if (celebration.location) doc.text(`Local: ${celebration.location}`)
        doc.text(`Dia litúrgico: ${liturgy.title}    Cor: ${LITURGICAL_COLOR_LABELS[liturgy.color]}`)
        doc.text(`Situação: ${SCALE_STATUS_LABELS[celebration.status]}`)
        doc.moveDown(0.8)
        for (const role of celebration.roles.filter((item) => item.enabled)) {
          doc.font('Times-Bold').text(ROLE_LABELS[role.role])
          doc.font('Times-Roman').text(byRole.get(role.role) ?? 'Pendente')
          doc.moveDown(0.35)
        }
        if (celebration.notes) {
          doc.moveDown(0.4)
          doc.font('Times-Bold').text('Observações')
          doc.font('Times-Roman').text(celebration.notes)
        }
      })
      return sendPdf(reply, `escala-${celebration.date}.pdf`, buffer)
    }),
  )
}
