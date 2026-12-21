import { DEFAULT_PERMISSIONS } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { compareServing } from '../src/domain/index'
import { hashPassword } from '../src/modules/auth/session'

const prisma = new PrismaClient()
const apps: FastifyInstance[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

async function start() {
  await prisma.user.create({
    data: {
      name: 'Coordenação',
      email: 'coordenacao@teste.local',
      passwordHash: await hashPassword('SenhaSegura1'),
      role: 'COORDINATOR',
      permissions: DEFAULT_PERMISSIONS.COORDINATOR,
    },
  })
  const app = await buildApp({ logger: false })
  apps.push(app)
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'coordenacao@teste.local', password: 'SenhaSegura1' } })
  const headers = { authorization: `Bearer ${login.json().accessToken as string}` }
  return {
    get: (url: string) => app.inject({ method: 'GET', url, headers }),
    post: (url: string, payload: object = {}) => app.inject({ method: 'POST', url, headers, payload }),
  }
}

async function people(count: number) {
  const names = Array.from({ length: count }, (_, index) => `Coroinha ${String(index + 1).padStart(2, '0')}`)
  await prisma.coroinha.createMany({ data: names.map((fullName) => ({ fullName })) })
}

describe('equilíbrio das escalas', () => {
  it('põe na frente quem serviu menos, depois quem menos fez a função', () => {
    const ana = { total: 2, inRole: 0, lastServed: '2027-01-03' }
    const bia = { total: 1, inRole: 1, lastServed: '2027-01-10' }
    const caio = { total: 1, inRole: 0, lastServed: '2027-01-17' }
    const davi = { total: 1, inRole: 0, lastServed: null }
    expect([ana, bia, caio, davi].sort(compareServing)).toEqual([davi, caio, bia, ana])
  })

  it('cria as missas do mês, pula as repetidas e divide as funções', async () => {
    await people(16)
    const api = await start()
    const payload = {
      title: 'Missa dominical',
      time: '08:00',
      location: 'Matriz',
      dates: ['2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24'],
      fill: true,
    }
    const first = await api.post('/api/celebrations/recurring', payload)
    expect(first.statusCode).toBe(200)
    expect(first.json()).toEqual({ created: 4, skipped: [], filled: 32 })

    const again = await api.post('/api/celebrations/recurring', { ...payload, dates: ['2027-01-24', '2027-01-31'], fill: false })
    expect(again.json()).toEqual({ created: 1, skipped: ['2027-01-24'], filled: 0 })
    expect((await api.post('/api/celebrations/recurring', { ...payload, dates: ['2027-01-24'] })).statusCode).toBe(409)
    expect((await api.post('/api/celebrations/recurring', { ...payload, dates: [] })).statusCode).toBe(422)

    // 32 funções para 16 coroinhas: duas para cada, nunca duas vezes a mesma função.
    const rows = await prisma.scaleAssignment.groupBy({ by: ['coroinhaId'], _count: { _all: true } })
    expect(rows.map((row) => row._count._all)).toEqual(Array(16).fill(2))
    const repeatedRoles = await prisma.scaleAssignment.groupBy({ by: ['coroinhaId', 'role'], _count: { _all: true } })
    expect(Math.max(...repeatedRoles.map((row) => row._count._all))).toBe(1)
    expect(await prisma.celebration.count({ where: { status: 'DRAFT' } })).toBe(5)
  })

  it('preenche só rascunhos do período e deixa vaga quando só sobra conflito', async () => {
    await people(8)
    const api = await start()
    const create = async (date: string, time: string) =>
      (await api.post('/api/celebrations', { title: `Missa das ${time}`, date, time })).json().id as string
    const morning = await create('2027-02-07', '08:00')
    const clash = await create('2027-02-07', '08:30')
    const outside = await create('2027-03-07', '08:00')
    const result = await api.post('/api/celebrations/fill', { from: '2027-02-01', to: '2027-02-28' })
    expect(result.json()).toEqual({ scales: 1, filled: 8, remaining: 8 })
    expect(await prisma.scaleAssignment.count({ where: { celebrationId: morning } })).toBe(8)
    expect(await prisma.scaleAssignment.count({ where: { celebrationId: { in: [clash, outside] } } })).toBe(0)

    // A sugestão manual ainda mostra os nomes, avisando do conflito.
    const { proposals } = (await api.post(`/api/celebrations/${clash}/suggestions`, { assignments: [] })).json()
    expect(proposals).toHaveLength(8)
    expect(proposals[0]).toMatchObject({ conflict: true })
    expect(proposals[0].warnings[0]).toMatch(/Conflito de horário/)
    expect(proposals[0].alternatives.length).toBeGreaterThan(0)
  })
})
