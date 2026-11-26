import type { DashboardData } from '@coroinha/contracts'
import Decimal from 'decimal.js'
import type { FastifyInstance } from 'fastify'
import { addDays, asDate, dateOnly, money, summarizeFundraising, todayInBrazil } from '../../domain/index.js'
import { can, guard } from '../../lib/route.js'
import { loadSettings } from '../../lib/settings.js'
import { summaryOf } from '../celebrations/service.js'

const none = <T>(): Promise<T[]> => Promise.resolve([])

export async function dashboardRoutes(app: FastifyInstance) {
  app.get(
    '/api/dashboard',
    guard('authenticated', async ({ auth, prisma }) => {
      const todayText = todayInBrazil()
      const today = asDate(todayText)
      const tomorrow = dateOnly(addDays(today, 1))
      const settings = await loadSettings(prisma)
      const canScales = can(auth, 'scales.read')
      const canRaffles = can(auth, 'raffles.read')
      const canFundraising = can(auth, 'fundraising.read')
      const canMeetings = can(auth, 'meetings.read')
      const attendanceWhere = {
        date: { lte: today },
        status: { in: ['PUBLISHED' as const, 'COMPLETED' as const] },
        assignments: { some: { attendance: { is: null } } },
      }

      const [coroinhasActive, upcoming, recent, attendanceQueue, raffles, fundraisings, meetings, participation] =
        await Promise.all([
          prisma.coroinha.count({ where: { status: 'ACTIVE', archivedAt: null } }),
          canScales
            ? prisma.celebration.findMany({
                where: { date: { gte: today } },
                include: { assignments: { select: { role: true } } },
                orderBy: [{ date: 'asc' }, { time: 'asc' }],
                take: 30,
              })
            : none<never>(),
          canScales
            ? prisma.celebration.findMany({
                where: { date: { lte: today }, status: { in: ['PUBLISHED', 'COMPLETED'] } },
                include: { assignments: { include: { attendance: true } } },
                orderBy: { date: 'desc' },
                take: 8,
              })
            : none<never>(),
          canScales
            ? prisma.celebration.findMany({
                where: attendanceWhere,
                include: { assignments: { select: { role: true } } },
                orderBy: [{ date: 'desc' }, { time: 'desc' }],
                take: 5,
              })
            : none<never>(),
          canRaffles
            ? prisma.raffleCampaign.findMany({
                where: { status: 'ACTIVE' },
                include: { participants: { include: { _count: { select: { ranges: true } } } } },
              })
            : none<never>(),
          canFundraising
            ? prisma.fundraisingCampaign.findMany({
                where: { status: 'ONGOING' },
                include: { transactions: true, participants: true },
              })
            : none<never>(),
          canMeetings
            ? prisma.meeting.findMany({
                where: { status: 'SCHEDULED', date: { gte: today } },
                include: { _count: { select: { attendances: true } } },
                orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
                take: 5,
              })
            : none<never>(),
          canScales
            ? prisma.scaleAssignment.groupBy({
                by: ['coroinhaId'],
                where: { celebration: { date: { gte: addDays(today, -settings.balanceWindowDays) } } },
                _count: { _all: true },
              })
            : none<never>(),
        ])

      const upcomingSummaries = upcoming.map(summaryOf)
      const attendancePending = canScales ? await prisma.celebration.count({ where: attendanceWhere }) : 0

      const raffleParticipants = raffles.flatMap((campaign) => campaign.participants)
      const raffleReceived = raffleParticipants.reduce(
        (sum, person) => sum.plus(person.amountPix.toString()).plus(person.amountCash.toString()),
        new Decimal(0),
      )
      const rafflePending = raffleParticipants.filter((person) => person._count.ranges > 0 && !person.settled && !person.lost).length
      const fundraisingBalance = fundraisings.reduce(
        (sum, campaign) =>
          sum.plus(
            summarizeFundraising(
              campaign.transactions.map((item) => ({ type: item.type, amount: item.amount.toString() })),
              null,
              0,
            ).balance,
          ),
        new Decimal(0),
      )
      const participantIds = new Set(fundraisings.flatMap((campaign) => campaign.participants.map((item) => item.coroinhaId)))

      const names = participation.length
        ? await prisma.coroinha.findMany({
            where: { id: { in: participation.map((item) => item.coroinhaId) } },
            select: { id: true, fullName: true },
          })
        : []
      const nameOf = new Map(names.map((person) => [person.id, person.fullName]))

      const data: DashboardData = {
        parishName: settings.parishName,
        coroinhasActive,
        upcomingCelebrations: upcomingSummaries.slice(0, 5),
        pendingRoles: upcomingSummaries.reduce((sum, item) => sum + Math.max(item.requiredRoles - item.filledRoles, 0), 0),
        attendancePending,
        attendanceQueue: attendanceQueue.map(summaryOf),
        rafflesActive: canRaffles ? raffles.length : null,
        raffleReceived: canRaffles ? money(raffleReceived) : null,
        rafflePendingParticipants: canRaffles ? rafflePending : null,
        fundraisingBalance: canFundraising ? money(fundraisingBalance) : null,
        fundraisingParticipants: canFundraising ? participantIds.size : null,
        upcomingMeetings: meetings.map((meeting) => {
          const date = dateOnly(meeting.date)
          return {
            id: meeting.id,
            title: meeting.title,
            date,
            startTime: meeting.startTime,
            endTime: meeting.endTime,
            location: meeting.location,
            status: meeting.status,
            soon: date === todayText || date === tomorrow,
            attendanceCounted: meeting._count.attendances,
            attendanceTotal: coroinhasActive,
          }
        }),
        attendanceChart: recent
          .slice()
          .reverse()
          .map((celebration) => {
            const records = celebration.assignments.map((item) => item.attendance?.status)
            const date = dateOnly(celebration.date)
            return {
              label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
              present: records.filter((status) => status === 'PRESENT' || status === 'LATE').length,
              absent: records.filter((status) => status === 'ABSENT' || status === 'JUSTIFIED').length,
            }
          }),
        participationChart: participation
          .map((item) => ({ name: nameOf.get(item.coroinhaId) ?? 'Coroinha', count: item._count._all }))
          .sort((left, right) => right.count - left.count)
          .slice(0, 8),
      }
      return data
    }),
  )
}
