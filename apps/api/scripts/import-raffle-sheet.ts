/**
 * Importa a planilha "Rifa dos Coroinhas" (abas Resumo, Blocos e Coroinhas) para uma
 * rifa nova. Lê o JSON gerado a partir do .xlsx, confere os totais com a aba Resumo e
 * só grava com --apply. Sem --apply, mostra o plano e desfaz tudo.
 *
 * Uso: tsx scripts/import-raffle-sheet.ts <planilha.json> [--apply]
 * A importação fica registrada no histórico em nome do primeiro administrador ativo.
 */
import { readFileSync } from 'node:fs'
import { parseRanges } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import { bookBounds, computeRaffle } from '../src/domain/index.js'

type Sheet = { title: string; rows: { row: number; cells: unknown[] }[] }

const [file, flag] = process.argv.slice(2)
if (!file) throw new Error('Uso: import-raffle-sheet.ts <planilha.json> [--apply]')
const apply = flag === '--apply'

const sheets = new Map((JSON.parse(readFileSync(file, 'utf8')) as Sheet[]).map((sheet) => [sheet.title, sheet]))
const sheet = (title: string) => {
  const found = sheets.get(title)
  if (!found) throw new Error(`Aba "${title}" não encontrada.`)
  return found
}

const RECEIVED_DUE = '2026-11-22'
const NOT_RECEIVED_DUE = '2026-11-25'
/** Grafias da planilha que correspondem a cadastros existentes com o nome completo. */
const ALIASES: Record<string, string> = {
  'maria gabryella martin': 'maria gabryella martins',
  'sophia loren': 'sophia loren paula de oliveira da silva',
}

function norm(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function money(value: unknown) {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return value
  const text = String(value).replace(/R\$|\s/g, '')
  const parsed = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text)
  if (!Number.isFinite(parsed)) throw new Error(`Valor inválido: ${String(value)}`)
  return parsed
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function summaryValue(label: string) {
  const row = sheet('Resumo').rows.find((item) => item.cells[0] === label)
  if (!row) throw new Error(`Linha "${label}" não encontrada no Resumo.`)
  return Number(row.cells[1])
}

// Blocos -------------------------------------------------------------------------------
const books = sheet('Blocos')
  .rows.slice(1)
  .filter((item) => typeof item.cells[0] === 'number')
  .map((item) => ({
    number: item.cells[0] as number,
    delivered: item.cells[9] === 'Sim',
    deliveredAt: isDate(item.cells[10]) ? item.cells[10] : null,
  }))

// Coroinhas ----------------------------------------------------------------------------
const warnings: string[] = []
/** Valores digitados como texto: a fórmula SOMA da planilha ignora, a importação não. */
const typedAsText = { pix: 0, cash: 0 }
const people = sheet('Coroinhas')
  .rows.slice(1)
  .filter((item) => typeof item.cells[1] === 'string' && item.cells[1].trim())
  .map((item) => {
    const [, rawName, , rawRanges, rawQuantity, , rawDue, rawSettled, rawPix, rawCash, rawNotes] = item.cells
    const name = String(rawName).trim()
    const parsed = rawRanges ? parseRanges(String(rawRanges)) : { ranges: [], error: null }
    if (parsed.error) throw new Error(`${name}: ${parsed.error}`)
    const quantity = parsed.ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0)
    if (rawQuantity !== null && rawQuantity !== undefined && Number(rawQuantity) !== quantity) {
      warnings.push(`${name}: a planilha diz ${String(rawQuantity)} cartelas, mas as faixas ${String(rawRanges)} somam ${quantity}. Mantidas as faixas.`)
    }
    const received = parsed.ranges.length > 0
    let dueDate = received ? RECEIVED_DUE : NOT_RECEIVED_DUE
    if (isDate(rawDue)) dueDate = rawDue
    else if (rawDue) warnings.push(`${name}: prazo "${String(rawDue)}" inválido; usado ${dueDate}.`)
    const notes = typeof rawNotes === 'string' && rawNotes.trim() ? rawNotes.trim() : null
    const lost = Boolean(notes && /perdeu/i.test(notes))
    for (const [key, raw] of [['pix', rawPix], ['cash', rawCash]] as const) {
      if (typeof raw === 'string' && raw.trim()) {
        typedAsText[key] += money(raw)
        warnings.push(`${name}: valor "${raw}" estava como texto e não entrava no Resumo da planilha. Importado como ${money(raw)}.`)
      }
    }
    return {
      name,
      ranges: parsed.ranges,
      dueDate,
      settled: rawSettled === 'Sim' || lost,
      lost,
      pix: money(rawPix),
      cash: money(rawCash),
      notes,
    }
  })

const prisma = new PrismaClient()

async function main() {
  const user = await prisma.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } })
  if (!user) throw new Error('Nenhum administrador ativo para registrar a importação.')
  const existing = await prisma.coroinha.findMany({ where: { archivedAt: null } })
  const byName = new Map(existing.map((person) => [norm(person.fullName), person]))

  const report = await prisma
    .$transaction(
      async (tx) => {
        if (await tx.raffleCampaign.findFirst({ where: { name: 'Rifa dos Coroinhas 2026' } })) {
          throw new Error('A rifa "Rifa dos Coroinhas 2026" já existe. Nada foi importado.')
        }
        const created: string[] = []
        const linked: { sheet: string; system: string }[] = []
        const resolved = []
        for (const person of people) {
          const key = ALIASES[norm(person.name)] ?? norm(person.name)
          let coroinha = byName.get(key)
          if (coroinha && key !== norm(person.name)) linked.push({ sheet: person.name, system: coroinha.fullName })
          if (!coroinha) {
            coroinha = await tx.coroinha.create({ data: { fullName: person.name, status: 'ACTIVE', notes: 'Cadastrado pela importação da planilha da rifa. Completar nascimento e responsável.' } })
            byName.set(key, coroinha)
            created.push(person.name)
          }
          resolved.push({ ...person, coroinhaId: coroinha.id, systemName: coroinha.fullName })
        }

        const campaign = await tx.raffleCampaign.create({
          data: {
            name: 'Rifa dos Coroinhas 2026',
            prize: 'A definir',
            unitPrice: '10.00',
            blockSize: 20,
            treasurerName: 'Mardonio',
            status: 'ACTIVE',
            notes: 'Importada da planilha da coordenação. Cada coroinha recebe 4 cartelas.',
          },
        })
        await tx.raffleBook.createMany({
          data: books.map((book) => ({
            campaignId: campaign.id,
            number: book.number,
            ...bookBounds(book.number, 20),
            delivered: book.delivered,
            deliveredAt: book.deliveredAt ? new Date(`${book.deliveredAt}T00:00:00.000Z`) : null,
          })),
        })
        for (const person of resolved) {
          await tx.raffleParticipant.create({
            data: {
              campaignId: campaign.id,
              coroinhaId: person.coroinhaId,
              name: person.systemName,
              dueDate: new Date(`${person.dueDate}T00:00:00.000Z`),
              settled: person.settled,
              lost: person.lost,
              amountPix: person.pix.toFixed(2),
              amountCash: person.cash.toFixed(2),
              notes: person.notes,
              ranges: { create: person.ranges.map((range) => ({ campaignId: campaign.id, startNumber: range.start, endNumber: range.end })) },
            },
          })
        }
        await tx.raffleEvent.create({
          data: { campaignId: campaign.id, subject: 'Rifa', userId: user.id, action: 'Importada da planilha', note: `${resolved.length} coroinhas, ${books.length} blocos` },
        })
        await tx.auditLog.create({ data: { userId: user.id, action: 'raffle.import', entity: 'RaffleCampaign', entityId: campaign.id } })

        const stored = await tx.raffleCampaign.findUniqueOrThrow({ where: { id: campaign.id }, include: { books: true, participants: { include: { ranges: true } } } })
        const { summary } = computeRaffle({
          unitPrice: '10.00',
          goalAmount: null,
          books: stored.books,
          participants: stored.participants.map((person) => ({
            id: person.id,
            name: person.name,
            settled: person.settled,
            lost: person.lost,
            amountPix: person.amountPix.toString(),
            amountCash: person.amountCash.toString(),
            ranges: person.ranges.map((range) => ({ start: range.startNumber, end: range.endNumber })),
          })),
        })
        const checks: [string, number, number][] = [
          ['Total de coroinhas', summary.participants, summaryValue('Total de coroinhas')],
          ['Já receberam cartelas', summary.received, summaryValue('Já receberam cartelas')],
          ['Ainda não receberam', summary.notReceived, summaryValue('Ainda não receberam')],
          ['Total de cartelas entregues', summary.ticketsDistributed, summaryValue('Total de cartelas entregues')],
          ['Já prestaram contas', summary.settledParticipants, summaryValue('Já prestaram contas')],
          ['Faltam prestar contas', summary.pendingParticipants, summaryValue('Faltam prestar contas (dos que receberam)')],
          ['Pix', Number(summary.amountPix), summaryValue('Valor arrecadado Pix (R$)') + typedAsText.pix],
          ['Espécie', Number(summary.amountCash), summaryValue('Valor arrecadado Especie (R$)') + typedAsText.cash],
          ['Total', Number(summary.amountTotal), summaryValue('Valor arrecadado Total (R$)') + typedAsText.pix + typedAsText.cash],
          ['Entregue ao Mardonio', Number(summary.deliveredAmount), summaryValue('Já entregue ao Mardonio (R$)')],
          ['Em mãos', Number(summary.inHandAmount), summaryValue('Em mãos (falta entregar ao Mardonio)') + typedAsText.pix + typedAsText.cash],
        ]
        const mismatches = checks.filter(([, got, expected]) => got !== expected)
        if (mismatches.length) {
          throw new Error(`Totais não batem com o Resumo: ${mismatches.map(([label, got, expected]) => `${label} ${got} ≠ ${expected}`).join('; ')}`)
        }
        const result = { campaignId: campaign.id, created, linked, checks, warnings }
        if (!apply) throw Object.assign(new Error('dry-run'), { result })
        return result
      },
      { timeout: 60_000, maxWait: 10_000 },
    )
    .catch((error: Error & { result?: unknown }) => {
      if (error.message === 'dry-run') return { ...(error.result as object), dryRun: true }
      throw error
    })

  console.log(JSON.stringify(report, null, 2))
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
