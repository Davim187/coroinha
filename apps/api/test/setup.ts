import { PrismaClient } from '@prisma/client'
import { beforeEach } from 'vitest'

const prisma = new PrismaClient()

beforeEach(async () => {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "Attendance",
      "ScaleAssignment",
      "Celebration",
      "RaffleEvent",
      "RaffleRange",
      "RaffleParticipant",
      "RaffleBook",
      "RaffleCampaign",
      "FinancialRevision",
      "FinancialTransaction",
      "FundraisingParticipant",
      "FundraisingCampaign",
      "MeetingAttendance",
      "MeetingParticipant",
      "Meeting",
      "FormResponse",
      "Form",
      "GroupMessage",
      "AuditLog",
      "Session",
      "Coroinha",
      "Chapel",
      "User",
      "Setting"
    RESTART IDENTITY CASCADE
  `)
  await prisma.setting.create({ data: { id: 'default' } })
})
