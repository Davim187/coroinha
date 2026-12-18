import { DEFAULT_PERMISSIONS, LITURGICAL_ROLES } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { hashPassword } from '../src/modules/auth/session'
import { buildApp } from '../src/app'

const prisma = new PrismaClient()
const apps: FastifyInstance[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

async function login(role: 'ADMIN' | 'COORDINATOR' | 'SECRETARY') {
  const email = `${role.toLowerCase()}@teste.local`
  await prisma.user.create({
    data: {
      name: role,
      email,
      passwordHash: await hashPassword('SenhaSegura1'),
      role,
      permissions: DEFAULT_PERMISSIONS[role],
    },
  })
  const app = await buildApp({ logger: false })
  apps.push(app)
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password: 'SenhaSegura1' },
  })
  expect(response.statusCode).toBe(200)
  return { app, token: response.json().accessToken as string }
}

function auth(token: string) {
  return { authorization: `Bearer ${token}` }
}

describe('fluxos integrados', () => {
  it('rejeita secretário em rifas e permite administrador', async () => {
    const secretary = await login('SECRETARY')
    const denied = await secretary.app.inject({ method: 'POST', url: '/api/raffles', headers: auth(secretary.token), payload: {} })
    expect(denied.statusCode).toBe(403)
    const admin = await login('ADMIN')
    const users = await admin.app.inject({ method: 'GET', url: '/api/users', headers: auth(admin.token) })
    expect(users.statusCode).toBe(200)
    const secretaryUsers = await secretary.app.inject({ method: 'GET', url: '/api/users', headers: auth(secretary.token) })
    expect(secretaryUsers.statusCode).toBe(403)
  })

  it('cadastra coroinha, monta as oito funções, publica e registra presença', async () => {
    const { app, token } = await login('COORDINATOR')
    const headers = auth(token)
    const first = await app.inject({
      method: 'POST',
      url: '/api/coroinhas',
      headers,
      payload: { fullName: 'Ana Clara Souza', birthDate: '2014-05-02', joinedAt: '2024-02-01', status: 'ACTIVE', phone: '11999998888' },
    })
    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/coroinhas',
      headers,
      payload: { fullName: 'ana clara souza', birthDate: '2014-05-02', joinedAt: '2024-02-01', status: 'ACTIVE' },
    })
    expect(first.statusCode).toBe(200)
    expect(duplicate.statusCode).toBe(409)
    const second = await app.inject({
      method: 'POST',
      url: '/api/coroinhas',
      headers,
      payload: { fullName: 'Bruno Lima', birthDate: '2013-08-09', joinedAt: '2024-02-01', status: 'ACTIVE' },
    })
    const celebration = await app.inject({
      method: 'POST',
      url: '/api/celebrations',
      headers,
      payload: { title: 'Missa dominical', date: '2026-11-01', time: '19:00', location: 'Matriz' },
    })
    expect(celebration.json().roles).toHaveLength(8)
    expect(celebration.json().roles.map((role: { role: string }) => role.role)).toEqual([...LITURGICAL_ROLES])
    const saved = await app.inject({
      method: 'PUT',
      url: `/api/celebrations/${celebration.json().id}/assignments`,
      headers,
      payload: {
        assignments: [
          { role: 'CRUCIFERARIO', coroinhaId: first.json().id },
          { role: 'LIBRIFERO', coroinhaId: second.json().id },
        ],
      },
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.json().filledRoles).toBe(2)
    const repeated = await app.inject({
      method: 'PUT',
      url: `/api/celebrations/${celebration.json().id}/assignments`,
      headers,
      payload: {
        assignments: [
          { role: 'CRUCIFERARIO', coroinhaId: first.json().id },
          { role: 'LIBRIFERO', coroinhaId: first.json().id, overrideReason: 'Faltou o librífero titular nesta celebração.' },
        ],
      },
    })
    expect(repeated.statusCode).toBe(200)
    const published = await app.inject({ method: 'POST', url: `/api/celebrations/${celebration.json().id}/publish`, headers })
    expect(published.json().status).toBe('PUBLISHED')
    const ids = published.json().assignments.map((item: { id: string }) => item.id)
    const attendance = await app.inject({
      method: 'PUT',
      url: `/api/celebrations/${celebration.json().id}/attendance`,
      headers,
      payload: {
        items: [
          { assignmentId: ids[0], status: 'PRESENT' },
          { assignmentId: ids[1], status: 'JUSTIFIED', notes: 'Chegou de viagem.' },
        ],
      },
    })
    expect(attendance.statusCode).toBe(200)
    const removed = await app.inject({ method: 'DELETE', url: `/api/celebrations/${celebration.json().id}`, headers })
    expect(removed.statusCode).toBe(200)
    const gone = await app.inject({ method: 'GET', url: `/api/celebrations/${celebration.json().id}`, headers })
    expect(gone.statusCode).toBe(404)
  })

  it('controla bloco de rifa e conta participantes da arrecadação', async () => {
    const { app, token } = await login('COORDINATOR')
    const headers = auth(token)
    const person = await app.inject({
      method: 'POST',
      url: '/api/coroinhas',
      headers,
      payload: { fullName: 'Carla Mendes', birthDate: '2015-01-10', joinedAt: '2025-03-01', status: 'ACTIVE' },
    })
    const raffle = await app.inject({
      method: 'POST',
      url: '/api/raffles',
      headers,
      payload: { name: 'Rifa da páscoa', prize: 'Cesta', unitPrice: '10,00', blockSize: 20, status: 'ACTIVE' },
    })
    expect(raffle.statusCode).toBe(200)
    await app.inject({ method: 'POST', url: `/api/raffles/${raffle.json().id}/books`, headers, payload: { numbers: [37] } })
    const outside = await app.inject({
      method: 'POST',
      url: `/api/raffles/${raffle.json().id}/participants`,
      headers,
      payload: { coroinhaId: person.json().id, name: 'Carla', ranges: [{ start: 700, end: 703 }] },
    })
    expect(outside.statusCode).toBe(422)
    const holder = await app.inject({
      method: 'POST',
      url: `/api/raffles/${raffle.json().id}/participants`,
      headers,
      payload: { coroinhaId: person.json().id, name: 'Carla', ranges: [{ start: 721, end: 724 }], settled: true, amountPix: '40' },
    })
    expect(holder.json().summary.amountTotal).toBe('40.00')
    expect(holder.json().books[0].settled).toBe(4)
    expect(holder.json().participants[0].name).toBe('Carla Mendes')
    const campaign = await app.inject({
      method: 'POST',
      url: '/api/fundraisings',
      headers,
      payload: { name: 'Campanha do livro', category: 'Campanha', startsAt: '2026-04-01', status: 'ONGOING' },
    })
    await app.inject({ method: 'POST', url: `/api/fundraisings/${campaign.json().id}/participants`, headers, payload: { coroinhaId: person.json().id } })
    const again = await app.inject({ method: 'POST', url: `/api/fundraisings/${campaign.json().id}/participants`, headers, payload: { coroinhaId: person.json().id } })
    expect(again.statusCode).toBe(409)
    const updated = await app.inject({
      method: 'POST',
      url: `/api/fundraisings/${campaign.json().id}/transactions`,
      headers,
      payload: { type: 'INCOME', amount: '35,00', date: '2026-04-02', description: 'Contribuição da família', coroinhaId: person.json().id },
    })
    expect(updated.json().totals.participantCount).toBe(1)
    expect(updated.json().totals.balance).toBe('35.00')
    const meeting = await app.inject({
      method: 'POST',
      url: '/api/meetings',
      headers,
      payload: { title: 'Reunião de escala', date: '2026-11-02', startTime: '18:00', endTime: '19:00', status: 'SCHEDULED', agenda: 'Rever a missa de domingo', participants: [{ name: 'Coordenação' }] },
    })
    expect(meeting.statusCode).toBe(200)
    expect(meeting.json().soon).toBe(false)
    const removedRaffle = await app.inject({ method: 'DELETE', url: `/api/raffles/${raffle.json().id}`, headers })
    expect(removedRaffle.statusCode).toBe(200)
    const removedFundraising = await app.inject({ method: 'DELETE', url: `/api/fundraisings/${campaign.json().id}`, headers })
    expect(removedFundraising.statusCode).toBe(200)
    const removedMeeting = await app.inject({ method: 'DELETE', url: `/api/meetings/${meeting.json().id}`, headers })
    expect(removedMeeting.statusCode).toBe(200)
    expect((await app.inject({ method: 'GET', url: `/api/raffles/${raffle.json().id}`, headers })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: `/api/fundraisings/${campaign.json().id}`, headers })).statusCode).toBe(404)
    expect((await app.inject({ method: 'GET', url: `/api/meetings/${meeting.json().id}`, headers })).statusCode).toBe(404)
  })

  it('monta formulário, recebe resposta pelo link público e exporta CSV', async () => {
    const { app, token } = await login('SECRETARY')
    const headers = auth(token)
    const fields = [
      { id: 'nome0001', type: 'SHORT_TEXT', label: 'Nome', help: null, required: true, options: [] },
      { id: 'valor001', type: 'MONEY', label: 'Valor', help: null, required: true, options: [] },
      { id: 'forma001', type: 'SELECT', label: 'Forma', help: null, required: false, options: ['Pix', 'Dinheiro'] },
      { id: 'hora0001', type: 'MULTI', label: 'Horários', help: null, required: false, options: ['Sábado', 'Domingo'] },
    ]
    const created = await app.inject({ method: 'POST', url: '/api/forms', headers, payload: { title: 'Contribuição', status: 'DRAFT', fields } })
    expect(created.statusCode).toBe(200)
    const form = created.json()
    expect(form.slug).toMatch(/^contribuicao-[a-f0-9]{6}$/)

    const badChoice = await app.inject({ method: 'POST', url: '/api/forms', headers, payload: { title: 'Ruim', status: 'DRAFT', fields: [{ ...fields[2], options: ['Só uma'] }] } })
    expect(badChoice.statusCode).toBe(422)

    const draft = await app.inject({ method: 'GET', url: `/api/public/forms/${form.slug}` })
    expect(draft.statusCode).toBe(404)

    await app.inject({ method: 'PATCH', url: `/api/forms/${form.id}`, headers, payload: { title: 'Contribuição', status: 'OPEN', fields } })
    const open = await app.inject({ method: 'GET', url: `/api/public/forms/${form.slug}` })
    expect(open.statusCode).toBe(200)
    expect(open.json().fields).toHaveLength(4)

    const invalidAnswer = await app.inject({
      method: 'POST',
      url: `/api/public/forms/${form.slug}/responses`,
      payload: { answers: { nome0001: '', valor001: 'abc', forma001: 'Cheque' } },
    })
    expect(invalidAnswer.statusCode).toBe(422)
    expect(Object.keys(invalidAnswer.json().error.details.fieldErrors).sort()).toEqual(['forma001', 'nome0001', 'valor001'])

    const sent = await app.inject({
      method: 'POST',
      url: `/api/public/forms/${form.slug}/responses`,
      payload: { answers: { nome0001: 'Maria', valor001: '50,00', forma001: 'Pix', hora0001: ['Domingo', 'Sábado'], extra: 'x' } },
    })
    expect(sent.statusCode).toBe(201)

    const list = await app.inject({ method: 'GET', url: `/api/forms/${form.id}/responses`, headers })
    expect(list.json().items[0].answers).toEqual({ nome0001: 'Maria', valor001: '50,00', forma001: 'Pix', hora0001: ['Sábado', 'Domingo'] })

    const exported = await app.inject({ method: 'GET', url: `/api/forms/${form.id}/responses?format=csv`, headers })
    expect(exported.body).toContain('"Maria";"50,00";"Pix";"Sábado, Domingo"')

    await app.inject({ method: 'PATCH', url: `/api/forms/${form.id}`, headers, payload: { title: 'Contribuição', status: 'CLOSED', fields } })
    const closed = await app.inject({ method: 'POST', url: `/api/public/forms/${form.slug}/responses`, payload: { answers: { nome0001: 'João', valor001: '10' } } })
    expect(closed.statusCode).toBe(410)

    const removed = await app.inject({ method: 'DELETE', url: `/api/forms/${form.id}`, headers })
    expect(removed.statusCode).toBe(204)
  })
})
