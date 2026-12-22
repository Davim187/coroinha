import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { birthdayIn, DEFAULT_PERMISSIONS, joinNames, scaleMessage } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { env } from '../src/config'
import { asDate, todayInBrazil } from '../src/domain/index'
import { hashPassword } from '../src/modules/auth/session'
import { runBirthdayJob } from '../src/modules/messages/job'

const GROUP = '120363000000000001@g.us'
const prisma = new PrismaClient()
const apps: FastifyInstance[] = []
let server: Server
let sent: { number: string; text: string }[] = []
let refuse = false

// Servidor falso no lugar da Evolution API: nenhum teste fala com o WhatsApp de verdade.
beforeAll(async () => {
  server = createServer((request, response) => {
    let raw = ''
    request.on('data', (chunk) => (raw += chunk))
    request.on('end', () => {
      const reply = (status: number, body: unknown) => {
        response.writeHead(status, { 'content-type': 'application/json' })
        response.end(JSON.stringify(body))
      }
      if (request.headers.apikey !== 'chave-de-teste') return reply(401, {})
      if (request.url?.startsWith('/instance/connectionState/pastoral')) return reply(200, { instance: { state: 'open' } })
      if (request.url?.startsWith('/group/fetchAllGroups/pastoral')) return reply(200, [{ id: GROUP, subject: 'Coroinhas', size: 32 }, { id: '55119@s.whatsapp.net' }])
      if (request.url === '/message/sendText/pastoral') {
        if (refuse) return reply(400, {})
        sent.push(JSON.parse(raw))
        return reply(201, { status: 'PENDING' })
      }
      return reply(404, {})
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  env.evolutionUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  env.evolutionApiKey = 'chave-de-teste'
  env.evolutionInstance = 'pastoral'
})

afterAll(() => new Promise((resolve) => server.close(resolve)))

beforeEach(() => {
  sent = []
  refuse = false
})

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

async function start(role: 'ADMIN' | 'COORDINATOR' = 'ADMIN') {
  const email = `${role.toLowerCase()}@teste.local`
  await prisma.user.create({
    data: { name: role, email, passwordHash: await hashPassword('SenhaSegura1'), role, permissions: DEFAULT_PERMISSIONS[role] },
  })
  const app = await buildApp({ logger: false })
  apps.push(app)
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'SenhaSegura1' } })
  const headers = { authorization: `Bearer ${login.json().accessToken as string}` }
  return (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) => app.inject({ method, url, headers, payload })
}

const choice = { groupId: GROUP, groupName: 'Coroinhas', birthdayEnabled: true, birthdayTime: '08:00', birthdayTemplate: 'Parabéns, {nomes}! {paroquia}' }

async function people(today: string) {
  await prisma.coroinha.createMany({
    data: [
      { fullName: 'Bia Lima', birthDate: asDate(`2012${today.slice(4)}`) },
      { fullName: 'Ana Souza', birthDate: asDate(`2010${today.slice(4)}`) },
      { fullName: 'Caio Reis', birthDate: asDate(`2011${today.slice(4)}`), status: 'INACTIVE' },
      { fullName: 'Davi Melo', birthDate: null },
    ],
  })
}

describe('mensagens no grupo do WhatsApp', () => {
  it('junta os nomes e comemora 29/02 em 28/02 fora do ano bissexto', () => {
    expect(joinNames(['Ana', 'Bia', 'Caio'])).toBe('Ana, Bia e Caio')
    expect(birthdayIn('2012-02-29', 2027)).toBe('2027-02-28')
    expect(birthdayIn('2012-02-29', 2028)).toBe('2028-02-29')
  })

  it('escreve a escala com a cor do dia e as vagas em aberto', () => {
    const text = scaleMessage(
      {
        title: 'Missa do Galo',
        date: '2026-12-24',
        time: '22:00',
        location: 'Rua das Flores, 12',
        chapel: { id: 'c1', name: 'Capela São José' },
        notes: null,
        roles: [{ role: 'CRUCIFERARIO', enabled: true }, { role: 'NAVETEIRO', enabled: true }, { role: 'OBJETOS', enabled: false }],
        assignments: [
          { id: '1', role: 'CRUCIFERARIO', coroinhaId: '1', coroinhaName: 'Ana Souza', coroinhaChapel: null, overrideReason: null, warnings: [], attendance: null },
        ],
      },
      'Paróquia Nossa Senhora das Graças',
    )
    expect(text).toContain('24/12/2026, às 22:00\nCapela São José\nRua das Flores, 12')
    expect(text).toContain('Cor litúrgica: branco')
    expect(text).toContain('Ana Souza')
    expect(text.match(/falta definir/g)).toHaveLength(1)
  })

  it('manda os aniversariantes ativos no horário, uma vez por dia', async () => {
    const call = await start()
    const now = new Date('2027-03-15T11:30:00.000Z')
    await people('2027-03-15')
    expect((await call('GET', '/api/messages/connection')).json()).toEqual({ connected: true, reason: null, groups: [{ id: GROUP, name: 'Coroinhas', size: 32 }] })
    expect((await call('PATCH', '/api/messages/settings', choice)).json()).toMatchObject({ ready: true, birthdayEnabled: true })

    expect(await runBirthdayJob(prisma, new Date('2027-03-15T10:59:00.000Z'))).toBeNull()
    expect(await runBirthdayJob(prisma, now)).toMatchObject({ people: 2 })
    expect(await runBirthdayJob(prisma, now)).toBeNull()
    expect(sent).toEqual([{ number: GROUP, text: 'Parabéns, Ana Souza e Bia Lima! Pastoral de Coroinhas' }])
  })

  it('tenta de novo quando o WhatsApp recusa e não repete no clique duplo', async () => {
    const call = await start()
    await people(todayInBrazil())
    await call('PATCH', '/api/messages/settings', { ...choice, birthdayEnabled: false })
    refuse = true
    expect((await call('POST', '/api/messages/birthdays')).statusCode).toBe(502)
    refuse = false
    const both = await Promise.all([call('POST', '/api/messages/birthdays'), call('POST', '/api/messages/birthdays')])
    expect(both.map((item) => item.statusCode).sort()).toEqual([200, 409])
    expect(sent).toHaveLength(1)
    expect((await call('GET', '/api/messages/birthdays')).json().sentAt).toEqual(expect.any(String))
  })

  it('só o administrador escolhe o grupo, e o automático exige um grupo', async () => {
    const coordinator = await start('COORDINATOR')
    expect((await coordinator('PATCH', '/api/messages/settings', choice)).statusCode).toBe(403)
    expect((await coordinator('POST', '/api/messages/birthdays')).statusCode).toBe(422)
    const admin = await start('ADMIN')
    expect((await admin('PATCH', '/api/messages/settings', { ...choice, groupId: null })).statusCode).toBe(422)
    expect((await admin('PATCH', '/api/messages/settings', { ...choice, birthdayTemplate: 'Parabéns!' })).statusCode).toBe(422)
    expect(sent).toHaveLength(0)
  })
})
