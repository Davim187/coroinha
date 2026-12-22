import {
  ATTENDANCE_LABELS,
  FUNDRAISING_STATUS_LABELS,
  LITURGICAL_COLOR_LABELS,
  MEETING_STATUS_LABELS,
  RAFFLE_STATUS_LABELS,
  ROLE_LABELS,
  SCALE_STATUS_LABELS,
  communityName,
  liturgyOf,
  type Permission,
} from '@coroinha/contracts'
import type { reportQuerySchema } from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import type { z } from 'zod'
import { asDate, computeRaffle, dateOnly, dateOrNull, summarizeFundraising } from '../../domain/index.js'
import { chapelSelect, communityWhere } from '../../lib/community.js'
import type { XlsxKind } from '../../lib/xlsx.js'
import { enabledRoles } from '../celebrations/service.js'

export type ReportQuery = z.output<typeof reportQuerySchema>

export type Cell = string | number | null
/** Coluna de relatório; `kind` diz como formatar no PDF, na planilha e no CSV (padrão: texto). */
export type Column = { key: string; label: string; kind?: XlsxKind }
/** Um relatório tabular: colunas com rótulo e chave, linhas com os valores. */
type Table = { columns: Column[]; build: (prisma: PrismaClient, query: ReportQuery) => Promise<Record<string, Cell>[]> }

function range(query: { from?: string; to?: string }) {
  if (!query.from && !query.to) return undefined
  const filter: Prisma.DateTimeFilter = {}
  if (query.from) filter.gte = asDate(query.from)
  if (query.to) filter.lte = asDate(query.to)
  return filter
}

export const tables: Record<string, { permission: Permission; filename: string; title: string; table: Table }> = {
  coroinhas: {
    permission: 'coroinhas.read',
    filename: 'coroinhas',
    title: 'Coroinhas',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'comunidade', label: 'Comunidade' },
        { key: 'nascimento', label: 'Nascimento', kind: 'date' },
        { key: 'telefone', label: 'Telefone' },
        { key: 'responsavel', label: 'Responsável' },
        { key: 'situacao', label: 'Situação' },
        { key: 'arquivado', label: 'Arquivado' },
        { key: 'entrada', label: 'Entrada', kind: 'date' },
      ],
      async build(prisma, query) {
        const where: Prisma.CoroinhaWhereInput = communityWhere(query.community)
        if (query.status === 'ACTIVE' || query.status === 'INACTIVE') where.status = query.status
        const rows = await prisma.coroinha.findMany({ where, include: { chapel: chapelSelect }, orderBy: { fullName: 'asc' } })
        return rows.map((row) => ({
          nome: row.fullName,
          comunidade: communityName(row.chapel),
          nascimento: dateOrNull(row.birthDate),
          telefone: row.phone,
          responsavel: row.guardianName,
          situacao: row.status === 'ACTIVE' ? 'Ativo' : 'Inativo',
          arquivado: row.archivedAt ? 'Sim' : 'Não',
          entrada: dateOrNull(row.joinedAt),
        }))
      },
    },
  },
  escalas: {
    permission: 'scales.read',
    filename: 'escalas',
    title: 'Escalas',
    table: {
      columns: [
        { key: 'celebracao', label: 'Celebração' },
        { key: 'data', label: 'Data', kind: 'date' },
        { key: 'horario', label: 'Horário' },
        { key: 'comunidade', label: 'Comunidade' },
        { key: 'cor', label: 'Cor litúrgica' },
        { key: 'situacao', label: 'Situação' },
        { key: 'funcao', label: 'Função' },
        { key: 'coroinha', label: 'Coroinha' },
      ],
      async build(prisma, query) {
        const rows = await prisma.celebration.findMany({
          where: { ...communityWhere(query.community), date: range(query) },
          include: { chapel: chapelSelect, assignments: { include: { coroinha: true } } },
          orderBy: [{ date: 'asc' }, { time: 'asc' }],
        })
        return rows.flatMap((celebration) => {
          const base = {
            celebracao: celebration.title,
            data: dateOnly(celebration.date),
            horario: celebration.time,
            comunidade: communityName(celebration.chapel),
            cor: LITURGICAL_COLOR_LABELS[liturgyOf(dateOnly(celebration.date), celebration.time).color],
            situacao: SCALE_STATUS_LABELS[celebration.status],
          }
          const roles = enabledRoles(celebration.enabledRoles)
          if (roles.length === 0) return [{ ...base, funcao: '', coroinha: '' }]
          return roles.map((role) => ({
            ...base,
            funcao: ROLE_LABELS[role],
            coroinha: celebration.assignments.find((item) => item.role === role)?.coroinha.fullName ?? '',
          }))
        })
      },
    },
  },
  presencas: {
    permission: 'scales.read',
    filename: 'presencas',
    title: 'Presenças',
    table: {
      columns: [
        { key: 'data', label: 'Data', kind: 'date' },
        { key: 'celebracao', label: 'Celebração' },
        { key: 'comunidade', label: 'Comunidade' },
        { key: 'coroinha', label: 'Coroinha' },
        { key: 'funcao', label: 'Função' },
        { key: 'presenca', label: 'Presença' },
      ],
      async build(prisma, query) {
        const rows = await prisma.attendance.findMany({
          where: { assignment: { coroinhaId: query.coroinhaId, celebration: { ...communityWhere(query.community), date: range(query) } } },
          include: { assignment: { include: { coroinha: true, celebration: { include: { chapel: chapelSelect } } } } },
          orderBy: { assignment: { celebration: { date: 'desc' } } },
        })
        return rows.map((row) => ({
          data: dateOnly(row.assignment.celebration.date),
          celebracao: row.assignment.celebration.title,
          comunidade: communityName(row.assignment.celebration.chapel),
          coroinha: row.assignment.coroinha.fullName,
          funcao: ROLE_LABELS[row.assignment.role],
          presenca: ATTENDANCE_LABELS[row.status],
        }))
      },
    },
  },
  rifas: {
    permission: 'raffles.read',
    filename: 'rifas',
    title: 'Rifas',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'situacao', label: 'Situação' },
        { key: 'blocos', label: 'Blocos', kind: 'number' },
        { key: 'cartelas', label: 'Cartelas entregues', kind: 'number' },
        { key: 'prestaram', label: 'Prestaram contas', kind: 'number' },
        { key: 'faltam', label: 'Faltam prestar', kind: 'number' },
        { key: 'pix', label: 'Pix', kind: 'money' },
        { key: 'especie', label: 'Espécie', kind: 'money' },
        { key: 'total', label: 'Total', kind: 'money' },
        { key: 'entregue', label: 'Entregue ao tesoureiro', kind: 'money' },
      ],
      async build(prisma) {
        const rows = await prisma.raffleCampaign.findMany({
          include: { books: true, participants: { include: { ranges: true } } },
          orderBy: { createdAt: 'desc' },
        })
        return rows.map((campaign) => {
          const { summary } = computeRaffle({
            unitPrice: campaign.unitPrice.toString(),
            goalAmount: null,
            books: campaign.books,
            participants: campaign.participants.map((person) => ({
              id: person.id,
              name: person.name,
              settled: person.settled,
              lost: person.lost,
              amountPix: person.amountPix.toString(),
              amountCash: person.amountCash.toString(),
              ranges: person.ranges.map((range) => ({ start: range.startNumber, end: range.endNumber })),
            })),
          })
          return {
            nome: campaign.name,
            situacao: RAFFLE_STATUS_LABELS[campaign.status],
            blocos: campaign.books.length,
            cartelas: summary.ticketsDistributed,
            prestaram: summary.settledParticipants,
            faltam: summary.pendingParticipants,
            pix: summary.amountPix,
            especie: summary.amountCash,
            total: summary.amountTotal,
            entregue: summary.deliveredAmount,
          }
        })
      },
    },
  },
  arrecadacoes: {
    permission: 'fundraising.read',
    filename: 'arrecadacoes',
    title: 'Arrecadações',
    table: {
      columns: [
        { key: 'nome', label: 'Nome' },
        { key: 'categoria', label: 'Categoria' },
        { key: 'situacao', label: 'Situação' },
        { key: 'inicio', label: 'Início', kind: 'date' },
        { key: 'participantes', label: 'Participantes', kind: 'number' },
        { key: 'entradas', label: 'Entradas', kind: 'money' },
        { key: 'saidas', label: 'Saídas', kind: 'money' },
        { key: 'saldo', label: 'Saldo', kind: 'money' },
      ],
      async build(prisma, query) {
        const rows = await prisma.fundraisingCampaign.findMany({
          where: { startsAt: range(query) },
          include: { transactions: true, participants: true },
          orderBy: { startsAt: 'desc' },
        })
        return rows.map((campaign) => {
          const totals = summarizeFundraising(
            campaign.transactions.map((item) => ({ type: item.type, amount: item.amount.toString() })),
            null,
            campaign.participants.length,
          )
          return {
            nome: campaign.name,
            categoria: campaign.category,
            situacao: FUNDRAISING_STATUS_LABELS[campaign.status],
            inicio: dateOnly(campaign.startsAt),
            participantes: totals.participantCount,
            entradas: totals.income,
            saidas: totals.expense,
            saldo: totals.balance,
          }
        })
      },
    },
  },
  reunioes: {
    permission: 'meetings.read',
    filename: 'reunioes',
    title: 'Reuniões',
    table: {
      columns: [
        { key: 'titulo', label: 'Título' },
        { key: 'data', label: 'Data', kind: 'date' },
        { key: 'inicio', label: 'Início' },
        { key: 'termino', label: 'Término' },
        { key: 'local', label: 'Local' },
        { key: 'situacao', label: 'Situação' },
        { key: 'responsavel', label: 'Responsável' },
        { key: 'participantes', label: 'Participantes', kind: 'number' },
      ],
      async build(prisma, query) {
        const rows = await prisma.meeting.findMany({
          where: { date: range(query) },
          include: { organizer: true, participants: true },
          orderBy: { date: 'asc' },
        })
        return rows.map((meeting) => ({
          titulo: meeting.title,
          data: dateOnly(meeting.date),
          inicio: meeting.startTime,
          termino: meeting.endTime,
          local: meeting.location,
          situacao: MEETING_STATUS_LABELS[meeting.status],
          responsavel: meeting.organizer.name,
          participantes: meeting.participants.length,
        }))
      },
    },
  },
}
