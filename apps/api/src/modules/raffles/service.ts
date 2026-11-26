import type { RaffleDetail, RaffleListItem } from '@coroinha/contracts'
import type { Prisma, PrismaClient } from '@prisma/client'
import { computeRaffle, dateOnly, money } from '../../domain/index.js'
import { locked, notFound } from '../../lib/errors.js'

export const raffleInclude = {
  books: { orderBy: { number: 'asc' as const } },
  participants: {
    include: { ranges: { orderBy: { startNumber: 'asc' as const } } },
    orderBy: { name: 'asc' as const },
  },
} satisfies Prisma.RaffleCampaignInclude

type CampaignRecord = Prisma.RaffleCampaignGetPayload<{ include: typeof raffleInclude }>

export function assertOpen(campaign: { status: string }) {
  if (campaign.status === 'CLOSED') throw locked('A rifa está encerrada. Reabra para alterar.')
}

export async function loadCampaign(prisma: PrismaClient | Prisma.TransactionClient, id: string) {
  const campaign = await prisma.raffleCampaign.findUnique({ where: { id }, include: raffleInclude })
  if (!campaign) throw notFound('Rifa não encontrada.')
  return campaign
}

export function rangesOf(participant: { ranges: { startNumber: number; endNumber: number }[] }) {
  return participant.ranges.map((range) => ({ start: range.startNumber, end: range.endNumber }))
}

function compute(campaign: CampaignRecord) {
  return computeRaffle({
    unitPrice: campaign.unitPrice.toString(),
    goalAmount: campaign.goalAmount?.toString() ?? null,
    books: campaign.books,
    participants: campaign.participants.map((person) => ({
      id: person.id,
      name: person.name,
      settled: person.settled,
      lost: person.lost,
      amountPix: person.amountPix.toString(),
      amountCash: person.amountCash.toString(),
      ranges: rangesOf(person),
    })),
  })
}

export function listItem(campaign: CampaignRecord): RaffleListItem {
  return {
    id: campaign.id,
    name: campaign.name,
    prize: campaign.prize,
    status: campaign.status,
    startsAt: campaign.startsAt ? dateOnly(campaign.startsAt) : null,
    endsAt: campaign.endsAt ? dateOnly(campaign.endsAt) : null,
    summary: compute(campaign).summary,
  }
}

export async function presentCampaign(prisma: PrismaClient, id: string): Promise<RaffleDetail> {
  const campaign = await loadCampaign(prisma, id)
  const result = compute(campaign)
  const events = await prisma.raffleEvent.findMany({
    where: { campaignId: id },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 60,
  })
  const computed = new Map(result.participants.map((item) => [item.id, item]))
  const books = new Map(campaign.books.map((book) => [book.id, book]))
  return {
    ...listItem(campaign),
    description: campaign.description,
    unitPrice: money(campaign.unitPrice.toString()),
    blockSize: campaign.blockSize,
    treasurerName: campaign.treasurerName,
    drawAt: campaign.drawAt ? dateOnly(campaign.drawAt) : null,
    notes: campaign.notes,
    books: result.books.map((book) => {
      const record = books.get(book.id)!
      return {
        ...book,
        deliveredAt: record.deliveredAt ? dateOnly(record.deliveredAt) : null,
        deliveredNote: record.deliveredNote,
      }
    }),
    participants: campaign.participants.map((person) => ({
      ...computed.get(person.id)!,
      coroinhaId: person.coroinhaId,
      name: person.name,
      dueDate: person.dueDate ? dateOnly(person.dueDate) : null,
      ranges: rangesOf(person),
      settled: person.settled,
      lost: person.lost,
      notes: person.notes,
    })),
    events: events.map((event) => ({
      id: event.id,
      subject: event.subject,
      action: event.action,
      note: event.note,
      createdAt: event.createdAt.toISOString(),
      userName: event.user.name,
    })),
  }
}

export function participantSnapshot(person: {
  name: string
  settled: boolean
  lost: boolean
  amountPix: { toString(): string }
  amountCash: { toString(): string }
  dueDate: Date | null
  ranges: { startNumber: number; endNumber: number }[]
}) {
  return {
    name: person.name,
    settled: person.settled,
    lost: person.lost,
    amountPix: money(person.amountPix.toString()),
    amountCash: money(person.amountCash.toString()),
    dueDate: person.dueDate ? dateOnly(person.dueDate) : null,
    ranges: rangesOf(person),
  }
}
