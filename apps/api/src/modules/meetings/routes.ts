import type { MeetingAttendanceView, MeetingDetail, MeetingSummary } from '@coroinha/contracts'
import { listQuerySchema, meetingAttendanceSchema, meetingBodySchema, type MeetingBody } from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { addDays, asDate, clean, dateOnly, todayInBrazil } from '../../domain/index.js'
import { invalid, locked, notFound } from '../../lib/errors.js'
import { paginate, sendPdf } from '../../lib/http.js'
import { guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { renderMeetingReportPdf } from '../reports/pdf.js'
import { buildMeetingReport, meetingSnapshot } from './report.js'

type Id = { id: string }

const meetingInclude = {
  organizer: true,
  participants: true,
  attendances: true,
} satisfies Prisma.MeetingInclude

type MeetingRecord = Prisma.MeetingGetPayload<{ include: typeof meetingInclude }>

function isSoon(date: string, status: string) {
  if (status !== 'SCHEDULED') return false
  const today = todayInBrazil()
  return date === today || date === dateOnly(addDays(asDate(today), 1))
}

function activeCoroinhaCount(prisma: PrismaClient) {
  return prisma.coroinha.count({ where: { status: 'ACTIVE', archivedAt: null } })
}

function summaryOf(meeting: MeetingRecord, totalCoroinhas: number): MeetingSummary {
  const date = dateOnly(meeting.date)
  return {
    id: meeting.id,
    title: meeting.title,
    date,
    startTime: meeting.startTime,
    endTime: meeting.endTime,
    location: meeting.location,
    status: meeting.status,
    soon: isSoon(date, meeting.status),
    attendanceCounted: meeting.attendances.length,
    attendanceTotal: totalCoroinhas,
  }
}

function present(meeting: MeetingRecord, totalCoroinhas: number): MeetingDetail {
  return {
    ...summaryOf(meeting, totalCoroinhas),
    agenda: meeting.agenda,
    notes: meeting.notes,
    decisions: meeting.decisions,
    organizer: { id: meeting.organizer.id, name: meeting.organizer.name },
    participants: meeting.participants.map((item) => ({ id: item.id, userId: item.userId, name: item.name })),
  }
}

async function loadMeeting(prisma: PrismaClient, id: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id }, include: meetingInclude })
  if (!meeting) throw notFound('Reunião não encontrada.')
  return meeting
}

async function detail(prisma: PrismaClient, id: string) {
  const [meeting, total] = await Promise.all([loadMeeting(prisma, id), activeCoroinhaCount(prisma)])
  return { meeting, view: present(meeting, total) }
}

function participantsOf(body: MeetingBody) {
  const seen = new Set<string>()
  return body.participants.map((participant) => {
    const name = participant.name.trim()
    const key = name.toLocaleLowerCase('pt-BR')
    if (seen.has(key)) throw invalid('Há participantes repetidos na reunião.')
    seen.add(key)
    return { userId: participant.userId || null, name }
  })
}

function meetingData(body: MeetingBody) {
  return {
    title: body.title.trim(),
    agenda: clean(body.agenda),
    date: asDate(body.date),
    startTime: body.startTime,
    endTime: body.endTime,
    location: clean(body.location),
    notes: clean(body.notes),
    decisions: clean(body.decisions),
    status: body.status,
  }
}

function monthRange(month: string) {
  const [year = 2000, monthNumber = 1] = month.split('-').map(Number)
  return { gte: new Date(Date.UTC(year, monthNumber - 1, 1)), lt: new Date(Date.UTC(year, monthNumber, 1)) }
}

export async function meetingRoutes(app: FastifyInstance) {
  app.get(
    '/api/meetings',
    guard('meetings.read', async ({ prisma, query }) => {
      const input = query(listQuerySchema)
      const today = asDate(todayInBrazil())
      const where: Prisma.MeetingWhereInput = {}
      const date: Prisma.DateTimeFilter = input.month ? monthRange(input.month) : {}
      if (input.q) where.title = { contains: input.q, mode: 'insensitive' }
      if (input.status === 'SCHEDULED' || input.status === 'HELD' || input.status === 'CANCELLED') {
        where.status = input.status
      }
      if (input.from) date.gte = asDate(input.from)
      if (input.to) date.lte = asDate(input.to)
      if (input.when === 'upcoming') {
        date.gte = today
        where.status ??= { in: ['SCHEDULED', 'HELD'] }
      }
      if (input.when === 'past') date.lt = today
      if (Object.keys(date).length) where.date = date
      const [rows, total] = await Promise.all([
        prisma.meeting.findMany({ where, include: meetingInclude, orderBy: [{ date: 'asc' }, { startTime: 'asc' }] }),
        activeCoroinhaCount(prisma),
      ])
      return paginate(rows.map((row) => summaryOf(row, total)), input)
    }),
  )

  app.post(
    '/api/meetings',
    guard('meetings.write', async ({ auth, prisma, body, audit }) => {
      const input = body(meetingBodySchema)
      const created = await prisma.meeting.create({
        data: { ...meetingData(input), organizerId: auth.id, participants: { create: participantsOf(input) } },
      })
      const { meeting, view } = await detail(prisma, created.id)
      await audit({
        action: 'meeting.create',
        entity: 'Meeting',
        entityId: created.id,
        metadata: { after: meetingSnapshot(meeting), summary: `${auth.name} criou a reunião.` },
      })
      return view
    }),
  )

  app.get(
    '/api/meetings/:id',
    guard<Id>('meetings.read', async ({ prisma, params }) => (await detail(prisma, params.id)).view),
  )

  app.get(
    '/api/meetings/:id/report',
    guard<Id>('meetings.read', async ({ prisma, params }) => {
      const report = await buildMeetingReport(prisma, params.id)
      if (!report) throw notFound('Reunião não encontrada.')
      return report
    }),
  )

  app.get(
    '/api/meetings/:id/report.pdf',
    guard<Id>('meetings.read', async ({ prisma, params, reply }) => {
      const report = await buildMeetingReport(prisma, params.id)
      if (!report) throw notFound('Reunião não encontrada.')
      const settings = await loadSettings(prisma)
      return sendPdf(reply, `reuniao-${report.date}.pdf`, await renderMeetingReportPdf(settings.parishName, report))
    }),
  )

  app.patch(
    '/api/meetings/:id',
    guard<Id>('meetings.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(meetingBodySchema)
      const current = await loadMeeting(prisma, params.id)
      const before = meetingSnapshot(current)
      const participants = participantsOf(input)
      await prisma.$transaction([
        prisma.meetingParticipant.deleteMany({ where: { meetingId: current.id } }),
        prisma.meeting.update({
          where: { id: current.id },
          data: { ...meetingData(input), participants: { create: participants } },
        }),
      ])
      const { meeting, view } = await detail(prisma, current.id)
      await audit({
        action: 'meeting.update',
        entity: 'Meeting',
        entityId: current.id,
        metadata: { before, after: meetingSnapshot(meeting), summary: `${auth.name} atualizou a reunião.` },
      })
      return view
    }),
  )

  app.post(
    '/api/meetings/:id/cancel',
    guard<Id>('meetings.write', async ({ auth, prisma, params, audit }) => {
      const current = await loadMeeting(prisma, params.id)
      const before = meetingSnapshot(current)
      await prisma.meeting.update({ where: { id: current.id }, data: { status: 'CANCELLED' } })
      const { meeting, view } = await detail(prisma, current.id)
      await audit({
        action: 'meeting.cancel',
        entity: 'Meeting',
        entityId: current.id,
        metadata: { before, after: meetingSnapshot(meeting), summary: `${auth.name} cancelou a reunião.` },
      })
      return view
    }),
  )

  app.delete(
    '/api/meetings/:id',
    guard<Id>('meetings.write', async ({ prisma, params, audit }) => {
      const current = await loadMeeting(prisma, params.id)
      await prisma.meeting.delete({ where: { id: current.id } })
      await audit({ action: 'meeting.delete', entity: 'Meeting', entityId: current.id })
      return { ok: true }
    }),
  )

  app.get(
    '/api/meetings/:id/attendance',
    guard<Id>('meetings.read', async ({ prisma, params }) => {
      const meeting = await loadMeeting(prisma, params.id)
      const coroinhas = await prisma.coroinha.findMany({
        where: { status: 'ACTIVE', archivedAt: null },
        orderBy: { fullName: 'asc' },
      })
      const byId = new Map(meeting.attendances.map((item) => [item.coroinhaId, item]))
      const view: MeetingAttendanceView = {
        meetingId: meeting.id,
        title: meeting.title,
        date: dateOnly(meeting.date),
        status: meeting.status,
        items: coroinhas.map((person) => ({
          coroinhaId: person.id,
          coroinhaName: person.fullName,
          status: byId.get(person.id)?.status ?? null,
          notes: byId.get(person.id)?.notes ?? null,
        })),
      }
      return view
    }),
  )

  app.put(
    '/api/meetings/:id/attendance',
    guard<Id>('meetings.write', async ({ auth, prisma, params, body, audit }) => {
      const input = body(meetingAttendanceSchema)
      const meeting = await loadMeeting(prisma, params.id)
      if (meeting.status === 'CANCELLED') throw locked('Não é possível registrar presença em reunião cancelada.')
      const active = await prisma.coroinha.findMany({ where: { status: 'ACTIVE', archivedAt: null }, select: { id: true } })
      const allowed = new Set(active.map((item) => item.id))
      const received = new Set(input.items.map((item) => item.coroinhaId))
      if (received.size !== input.items.length) throw invalid('Há coroinhas repetidos na presença.')
      if ([...received].some((id) => !allowed.has(id))) throw invalid('Selecione apenas coroinhas ativos.')
      if (allowed.size !== received.size) throw invalid('Registre a presença de todos os coroinhas ativos.')
      await prisma.$transaction(async (tx) => {
        for (const item of input.items) {
          const data = { status: item.status, notes: clean(item.notes), recordedById: auth.id }
          await tx.meetingAttendance.upsert({
            where: { meetingId_coroinhaId: { meetingId: meeting.id, coroinhaId: item.coroinhaId } },
            create: { meetingId: meeting.id, coroinhaId: item.coroinhaId, ...data },
            update: data,
          })
        }
        if (input.markHeld !== false && meeting.status === 'SCHEDULED') {
          await tx.meeting.update({ where: { id: meeting.id }, data: { status: 'HELD' } })
        }
      })
      const count = (status: string) => input.items.filter((item) => item.status === status).length
      await audit({
        action: 'meeting.attendance',
        entity: 'Meeting',
        entityId: meeting.id,
        metadata: {
          summary: `${auth.name} registrou a presença de ${input.items.length} coroinhas.`,
          after: { present: count('PRESENT'), absent: count('ABSENT'), late: count('LATE'), justified: count('JUSTIFIED') },
        },
      })
      return { ok: true }
    }),
  )
}
