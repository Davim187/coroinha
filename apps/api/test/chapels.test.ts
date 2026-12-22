import { DEFAULT_PERMISSIONS, type UserRole } from '@coroinha/contracts'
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

async function start(role: UserRole = 'ADMIN') {
  const email = `${role.toLowerCase()}@teste.local`
  await prisma.user.create({
    data: { name: role, email, passwordHash: await hashPassword('SenhaSegura1'), role, permissions: DEFAULT_PERMISSIONS[role] },
  })
  const app = await buildApp({ logger: false })
  apps.push(app)
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'SenhaSegura1' } })
  const headers = { authorization: `Bearer ${login.json().accessToken as string}` }
  const send = (method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url, headers, ...(payload ? { payload } : {}) })
  return {
    get: (url: string) => app.inject({ method: 'GET', url, headers }),
    post: (url: string, payload: object = {}) => send('POST', url, payload),
    patch: (url: string, payload: object) => send('PATCH', url, payload),
    put: (url: string, payload: object) => send('PUT', url, payload),
    delete: (url: string) => send('DELETE', url),
  }
}

type Api = Awaited<ReturnType<typeof start>>

async function coroinha(api: Api, fullName: string, chapelId: string | null) {
  const response = await api.post('/api/coroinhas', { fullName, status: 'ACTIVE', chapelId })
  expect(response.statusCode).toBe(200)
  return response.json() as { id: string; chapel: { id: string; name: string } | null }
}

describe('capelas', () => {
  it('cadastra capelas sem nome repetido e só o administrador mexe nelas', async () => {
    const api = await start()
    const created = await api.post('/api/chapels', { name: 'Capela São José' })
    expect(created.statusCode).toBe(200)
    expect((await api.post('/api/chapels', { name: 'capela sao jose' })).statusCode).toBe(409)
    expect((await api.post('/api/chapels', { name: 'SJ' })).statusCode).toBe(422)

    const renamed = await api.patch(`/api/chapels/${created.json().id}`, { name: 'Capela São José Operário' })
    expect(renamed.json().items).toEqual([{ id: created.json().id, name: 'Capela São José Operário', coroinhas: 0, celebrations: 0 }])

    const coordination = await start('COORDINATOR')
    expect((await coordination.get('/api/chapels')).statusCode).toBe(200)
    expect((await coordination.post('/api/chapels', { name: 'Capela Santa Luzia' })).statusCode).toBe(403)
  })

  it('separa os coroinhas por comunidade e filtra a lista', async () => {
    const api = await start()
    const chapel = (await api.post('/api/chapels', { name: 'Capela Santa Luzia' })).json() as { id: string }
    const ana = await coroinha(api, 'Ana da Matriz', null)
    const bia = await coroinha(api, 'Bia da Capela', chapel.id)
    expect(ana.chapel).toBeNull()
    expect(bia.chapel).toEqual({ id: chapel.id, name: 'Capela Santa Luzia' })

    const names = async (community: string) =>
      ((await api.get(`/api/coroinhas?community=${community}`)).json().items as { fullName: string }[]).map((item) => item.fullName)
    expect(await names('matriz')).toEqual(['Ana da Matriz'])
    expect(await names(chapel.id)).toEqual(['Bia da Capela'])
    expect(await names('')).toEqual(['Ana da Matriz', 'Bia da Capela'])

    expect((await api.post('/api/coroinhas', { fullName: 'Caio Sem Capela', status: 'ACTIVE', chapelId: 'nao-existe' })).statusCode).toBe(422)
    // Editar sem mandar a capela mantém a comunidade.
    const edited = await api.patch(`/api/coroinhas/${bia.id}`, { fullName: 'Bia da Capela', status: 'ACTIVE' })
    expect(edited.json().chapel?.id).toBe(chapel.id)
  })

  it('sugere só quem é da comunidade da missa, mas aceita chamar alguém de fora', async () => {
    const api = await start()
    const chapel = (await api.post('/api/chapels', { name: 'Capela Santa Luzia' })).json() as { id: string }
    for (const name of ['Ana', 'Bia', 'Caio']) await coroinha(api, `${name} da Matriz`, null)
    const duda = await coroinha(api, 'Duda da Capela', chapel.id)
    const enzo = await coroinha(api, 'Enzo da Capela', chapel.id)

    const created = await api.post('/api/celebrations', { title: 'Missa na capela', date: '2027-02-07', time: '09:00', chapelId: chapel.id })
    expect(created.json().chapel).toEqual({ id: chapel.id, name: 'Capela Santa Luzia' })
    const id = created.json().id as string

    const { proposals } = (await api.post(`/api/celebrations/${id}/suggestions`, { assignments: [] })).json() as {
      proposals: { coroinhaId: string; alternatives: { coroinhaId: string }[] }[]
    }
    expect(proposals).toHaveLength(2)
    const suggested = new Set(proposals.flatMap((item) => [item.coroinhaId, ...item.alternatives.map((other) => other.coroinhaId)]))
    expect([...suggested].sort()).toEqual([duda.id, enzo.id].sort())

    const ana = ((await api.get('/api/coroinhas?community=matriz')).json().items as { id: string }[])[0]!
    const saved = await api.put(`/api/celebrations/${id}/assignments`, {
      assignments: [
        { role: 'CRUCIFERARIO', coroinhaId: duda.id },
        { role: 'LIBRIFERO', coroinhaId: ana.id },
      ],
    })
    expect(saved.statusCode).toBe(200)
    const chapels = (saved.json().assignments as { coroinhaId: string; coroinhaChapel: { id: string } | null }[]).map((item) => [item.coroinhaId, item.coroinhaChapel?.id ?? null])
    expect(chapels).toEqual(expect.arrayContaining([[duda.id, chapel.id], [ana.id, null]]))

    const filled = await api.post('/api/celebrations/fill', { from: '2027-02-07', to: '2027-02-07' })
    expect(filled.json()).toMatchObject({ filled: 1 })
    const after = (await api.get(`/api/celebrations/${id}`)).json() as { assignments: { coroinhaId: string }[] }
    expect(after.assignments.map((item) => item.coroinhaId)).toContain(enzo.id)
  })

  it('repete a mesma missa na Matriz e na capela sem achar que é duplicada', async () => {
    const api = await start()
    const chapel = (await api.post('/api/chapels', { name: 'Capela Santa Luzia' })).json() as { id: string }
    const payload = { title: 'Missa dominical', time: '08:00', dates: ['2027-03-07', '2027-03-14'] }
    expect((await api.post('/api/celebrations/recurring', payload)).json()).toMatchObject({ created: 2 })
    expect((await api.post('/api/celebrations/recurring', { ...payload, chapelId: chapel.id })).json()).toMatchObject({ created: 2 })
    expect((await api.post('/api/celebrations/recurring', { ...payload, chapelId: chapel.id })).statusCode).toBe(409)

    const titles = async (community: string) => ((await api.get(`/api/celebrations?when=all&community=${community}`)).json().total as number)
    expect(await titles('matriz')).toBe(2)
    expect(await titles(chapel.id)).toBe(2)

    const dashboard = (await api.get(`/api/dashboard?community=${chapel.id}`)).json() as { upcomingCelebrations: { chapel: { id: string } | null }[] }
    expect(dashboard.upcomingCelebrations.length).toBeGreaterThan(0)
    expect(dashboard.upcomingCelebrations.every((item) => item.chapel?.id === chapel.id)).toBe(true)
  })

  it('não exclui uma capela que ainda tem coroinhas', async () => {
    const api = await start()
    const used = (await api.post('/api/chapels', { name: 'Capela Santa Luzia' })).json() as { id: string }
    const empty = (await api.post('/api/chapels', { name: 'Capela São Bento' })).json() as { id: string }
    const person = await coroinha(api, 'Duda da Capela', used.id)

    const refused = await api.delete(`/api/chapels/${used.id}`)
    expect(refused.statusCode).toBe(409)
    expect(refused.json().error.message).toContain('1 coroinha')
    expect((await api.delete(`/api/chapels/${empty.id}`)).statusCode).toBe(200)

    await api.patch(`/api/coroinhas/${person.id}`, { fullName: 'Duda da Capela', status: 'ACTIVE', chapelId: null })
    expect((await api.delete(`/api/chapels/${used.id}`)).statusCode).toBe(200)
  })
})
