import { DEFAULT_PERMISSIONS } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { hashPassword } from '../src/modules/auth/session'

const prisma = new PrismaClient()
const apps: FastifyInstance[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

async function session() {
  await prisma.user.create({
    data: {
      name: 'Coordenação',
      email: 'coord@teste.local',
      passwordHash: await hashPassword('SenhaSegura1'),
      role: 'COORDINATOR',
      permissions: DEFAULT_PERMISSIONS.COORDINATOR,
    },
  })
  const app = await buildApp({ logger: false })
  apps.push(app)
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email: 'coord@teste.local', password: 'SenhaSegura1' },
  })
  const headers = { authorization: `Bearer ${login.json().accessToken}` }
  const call = (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: unknown) =>
    app.inject({ method, url, headers, payload: payload as never })
  return { call }
}

async function coroinha(call: Awaited<ReturnType<typeof session>>['call'], fullName: string) {
  const response = await call('POST', '/api/coroinhas', { fullName, birthDate: '2013-01-01', joinedAt: '2024-01-01', status: 'ACTIVE' })
  return response.json().id as string
}

describe('celebração com a escala embutida', () => {
  it('desativa funções, duplica preservando funções e origem, e filtra pendentes', async () => {
    const { call } = await session()
    const ana = await coroinha(call, 'Ana Souza')
    const created = await call('POST', '/api/celebrations', { title: 'Missa', date: '2099-05-03', time: '10:00' })
    const id = created.json().id as string

    const roles = Object.fromEntries(created.json().roles.map((item: { role: string }) => [item.role, !['TURIFERARIO', 'NAVETEIRO'].includes(item.role)]))
    const toggled = await call('PATCH', `/api/celebrations/${id}/roles`, { roles })
    expect(toggled.statusCode).toBe(200)
    expect(toggled.json().requiredRoles).toBe(6)

    await call('PUT', `/api/celebrations/${id}/assignments`, { assignments: [{ role: 'CRUCIFERARIO', coroinhaId: ana }] })
    const blocked = await call('PATCH', `/api/celebrations/${id}/roles`, { roles: { ...roles, CRUCIFERARIO: false } })
    expect(blocked.statusCode).toBe(409)

    const copy = await call('POST', `/api/celebrations/${id}/duplicate`, { date: '2099-05-10', time: '10:00', copyAssignments: true })
    expect(copy.json().celebration.requiredRoles).toBe(6)
    expect(copy.json().celebration.filledRoles).toBe(1)
    const stored = await prisma.celebration.findUniqueOrThrow({ where: { id: copy.json().celebration.id } })
    expect(stored.duplicatedFromId).toBe(id)

    const pending = await call('GET', '/api/celebrations?when=upcoming&pending=1')
    expect(pending.json().total).toBe(2)
    const published = await call('POST', `/api/celebrations/${id}/publish`)
    expect(published.json().status).toBe('PUBLISHED')
    const drafts = await call('GET', '/api/celebrations?status=DRAFT')
    expect(drafts.json().items.map((item: { id: string }) => item.id)).toEqual([copy.json().celebration.id])
  })
})

describe('rifa no formato da planilha', () => {
  it('cadastra blocos, distribui cartelas, presta contas e entrega ao tesoureiro', async () => {
    const { call } = await session()
    const ana = await coroinha(call, 'Ana Souza')
    const bia = await coroinha(call, 'Bia Lima')
    const raffle = await call('POST', '/api/raffles', { name: 'Rifa 2026', prize: 'Cesta', unitPrice: '10,00', blockSize: 20, treasurerName: 'Mardonio', status: 'ACTIVE' })
    const id = raffle.json().id as string
    const books = await call('POST', `/api/raffles/${id}/books`, { numbers: [37, 38, 63] })
    expect(books.json().books.map((book: { firstNumber: number }) => book.firstNumber)).toEqual([721, 741, 1241])
    expect((await call('POST', `/api/raffles/${id}/books`, { numbers: [37] })).statusCode).toBe(409)

    const first = await call('POST', `/api/raffles/${id}/participants`, { coroinhaId: ana, name: 'Ana', ranges: [{ start: 721, end: 740 }], settled: true, amountPix: '150', amountCash: '50' })
    expect(first.statusCode).toBe(200)
    const clash = await call('POST', `/api/raffles/${id}/participants`, { coroinhaId: bia, name: 'Bia', ranges: [{ start: 740, end: 743 }] })
    expect(clash.statusCode).toBe(422)
    const again = await call('POST', `/api/raffles/${id}/participants`, { coroinhaId: ana, name: 'Ana', ranges: [] })
    expect(again.statusCode).toBe(409)
    const second = await call('POST', `/api/raffles/${id}/participants`, { coroinhaId: bia, name: 'Bia', ranges: [{ start: 741, end: 744 }, { start: 1241, end: 1241 }] })
    const biaId = second.json().participants.find((item: { name: string }) => item.name === 'Bia Lima').id
    expect(second.json().summary.pendingParticipants).toBe(1)

    const book37 = second.json().books.find((book: { number: number }) => book.number === 37)
    expect(book37.status).toBe('READY')
    const delivered = await call('PATCH', `/api/raffles/${id}/books/${book37.id}`, { delivered: true, deliveredAt: '2026-11-24' })
    expect(delivered.json().summary.deliveredAmount).toBe('200.00')
    expect(delivered.json().summary.inHandAmount).toBe('0.00')

    const lost = await call('PATCH', `/api/raffles/${id}/participants/${biaId}`, { coroinhaId: bia, name: 'Bia', ranges: [{ start: 741, end: 744 }, { start: 1241, end: 1241 }], lost: true, notes: 'Perdeu a rifa' })
    expect(lost.json().summary).toMatchObject({ settledParticipants: 2, pendingParticipants: 0, lostParticipants: 1 })
    expect(lost.json().events[0].action).toBe('Prestação atualizada')

    const busy = await call('DELETE', `/api/raffles/${id}/books/${book37.id}`)
    expect(busy.statusCode).toBe(409)
    const detail = await call('GET', `/api/coroinhas/${bia}`)
    expect(detail.json().history.raffles[0]).toMatchObject({ ranges: '0741–0744, 1241', quantity: 5, lost: true })
  })

  it('aceita coroinha sem data de nascimento', async () => {
    const { call } = await session()
    const created = await call('POST', '/api/coroinhas', { fullName: 'Sara Dias', status: 'ACTIVE' })
    expect(created.statusCode).toBe(200)
    expect(created.json().birthDate).toBeNull()
    const duplicate = await call('POST', '/api/coroinhas', { fullName: 'sara dias', status: 'ACTIVE' })
    expect(duplicate.statusCode).toBe(409)
  })
})

describe('painel e relatórios', () => {
  it('lista a fila de presenças e devolve colunas rotuladas', async () => {
    const { call } = await session()
    const ana = await coroinha(call, 'Ana Souza')
    const past = await call('POST', '/api/celebrations', { title: 'Missa passada', date: '2020-01-05', time: '08:00' })
    await call('PUT', `/api/celebrations/${past.json().id}/assignments`, { assignments: [{ role: 'LIBRIFERO', coroinhaId: ana }] })
    await call('POST', `/api/celebrations/${past.json().id}/publish`)

    const dashboard = await call('GET', '/api/dashboard')
    expect(dashboard.statusCode).toBe(200)
    expect(dashboard.json().attendancePending).toBe(1)
    expect(dashboard.json().attendanceQueue[0].id).toBe(past.json().id)
    expect(dashboard.json().rafflePendingParticipants).toBe(0)

    const report = await call('GET', '/api/reports/escalas?format=json')
    expect(report.json().columns[0]).toEqual({ key: 'celebracao', label: 'Celebração' })
    expect(report.json().items).toHaveLength(8)
    const exported = await call('GET', '/api/reports/escalas?format=csv')
    expect(exported.headers['content-type']).toContain('text/csv')
    expect(exported.body).toContain('Librífero')

    // Só as colunas escolhidas, na ordem pedida; chave desconhecida é ignorada.
    const picked = await call('GET', '/api/reports/escalas?format=csv&columns=coroinha,funcao,inexistente')
    expect(picked.body.split('\n')[0]).toBe('\uFEFF"Coroinha";"Função"')
    expect(picked.body).not.toContain('Celebração')

    // Data em DD/MM/AAAA nos arquivos.
    const dated = await call('GET', '/api/reports/escalas?format=csv&columns=data')
    expect(dated.body).toContain('"05/01/2020"')

    const pdf = await call('GET', '/api/reports/escalas?format=pdf&columns=celebracao,data,funcao,coroinha')
    expect(pdf.statusCode).toBe(200)
    expect(pdf.headers['content-type']).toBe('application/pdf')
    expect(pdf.rawPayload.subarray(0, 5).toString()).toBe('%PDF-')

    const xlsx = await call('GET', '/api/reports/escalas?format=xlsx&from=2020-01-01&to=2020-01-31')
    expect(xlsx.statusCode).toBe(200)
    expect(xlsx.headers['content-type']).toContain('spreadsheetml.sheet')
    expect(xlsx.headers['content-disposition']).toContain('escalas-2020-01-01-a-2020-01-31.xlsx')
    expect(xlsx.rawPayload.subarray(0, 2).toString()).toBe('PK')
  })
})
