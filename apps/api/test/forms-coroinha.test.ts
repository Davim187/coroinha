import { coroinhaFormMap, DEFAULT_PERMISSIONS, type FormField, type UserRole } from '@coroinha/contracts'
import { PrismaClient } from '@prisma/client'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { hashPassword } from '../src/modules/auth/session'
import { tidyName } from '../src/modules/forms/coroinha'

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
  return {
    get: (url: string) => app.inject({ method: 'GET', url, headers }),
    post: (url: string, payload: object = {}) => app.inject({ method: 'POST', url, headers, payload }),
    answer: (slug: string, answers: object) => app.inject({ method: 'POST', url: `/api/public/forms/${slug}/responses`, payload: { answers } }),
  }
}

type Api = Awaited<ReturnType<typeof start>>

function field(id: string, type: FormField['type'], label: string, options: string[] = []): FormField {
  return { id, type, label, help: null, required: false, options }
}

const communities = ['Paroquia Nossa Senhora das Graças', 'Capela São Jose', 'Capela Santa Luzia', 'Capela Santo Antonio']

/** As mesmas perguntas do formulário de inscrição em uso na paróquia. */
const enrollment = [
  field('nome0001', 'SHORT_TEXT', 'Nome completo do coroinha'),
  field('nasc0001', 'DATE', 'Data de nascimento'),
  field('tel00001', 'PHONE', 'Telefone do coroinha'),
  field('resp0001', 'SHORT_TEXT', 'Nome do responsável'),
  field('tresp001', 'PHONE', 'Telefone do responsável'),
  field('ende0001', 'SHORT_TEXT', 'Endereço'),
  field('comu0001', 'SELECT', 'Qual comunidade?', communities),
]

async function openForm(api: Api, title: string, fields: FormField[]) {
  const created = await api.post('/api/forms', { title, status: 'OPEN', fields })
  expect(created.statusCode).toBe(200)
  return created.json() as { id: string; slug: string }
}

async function respond(api: Api, form: { id: string; slug: string }, answers: object) {
  expect((await api.answer(form.slug, answers)).statusCode).toBe(201)
  const list = await api.get(`/api/forms/${form.id}/responses`)
  return list.json().items[0].id as string
}

describe('cadastro de coroinha a partir do formulário', () => {
  it('reconhece só formulários de inscrição de coroinha', () => {
    expect(coroinhaFormMap(enrollment)).toEqual({
      fullName: 'nome0001',
      birthDate: 'nasc0001',
      phone: 'tel00001',
      guardianName: 'resp0001',
      guardianPhone: 'tresp001',
      community: 'comu0001',
    })
    const contribution = [field('a', 'SHORT_TEXT', 'Nome de quem contribuiu'), field('b', 'MONEY', 'Valor'), field('c', 'PHONE', 'Telefone para contato')]
    expect(coroinhaFormMap(contribution)).toBeNull()
    expect(coroinhaFormMap([field('a', 'SHORT_TEXT', 'Nome'), field('b', 'DATE', 'Data de nascimento')])?.fullName).toBe('a')
    expect(tidyName('  maria  clara da silva ')).toBe('Maria Clara da Silva')
    expect(tidyName('JOÃO PEDRO DOS SANTOS')).toBe('João Pedro dos Santos')
    expect(tidyName('Ana-Clara McDonald')).toBe('Ana-Clara McDonald')
  })

  it('cadastra com os dados da resposta, acha ou cria a capela e não duplica', async () => {
    await prisma.setting.update({ where: { id: 'default' }, data: { parishName: 'Paróquia Nossa Senhora das Graças' } })
    const api = await start()
    const saoJose = (await api.post('/api/chapels', { name: 'Capela São José' })).json() as { id: string }
    const form = await openForm(api, 'Cadastro de coroinha', enrollment)

    const first = await respond(api, form, {
      nome0001: 'maria clara da silva',
      nasc0001: '2014-03-09',
      tel00001: '(85) 98888-1111',
      resp0001: 'joana da silva',
      tresp001: '(85) 97777-2222',
      ende0001: 'Rua das Flores, 12',
      comu0001: 'Capela São Jose',
    })
    const registered = await api.post(`/api/forms/${form.id}/responses/${first}/coroinha`)
    expect(registered.statusCode).toBe(200)
    expect(registered.json()).toMatchObject({ created: true, chapelCreated: null, coroinha: { fullName: 'Maria Clara da Silva' } })
    const coroinhaId = registered.json().coroinha.id as string

    const detail = (await api.get(`/api/coroinhas/${coroinhaId}`)).json()
    expect(detail).toMatchObject({
      fullName: 'Maria Clara da Silva',
      birthDate: '2014-03-09',
      phone: '(85) 98888-1111',
      guardianName: 'Joana da Silva',
      guardianPhone: '(85) 97777-2222',
      status: 'ACTIVE',
      chapel: { id: saoJose.id, name: 'Capela São José' },
    })
    expect(detail.notes).toMatch(/^Inscrição pelo formulário “Cadastro de coroinha”, enviada em \d{2}\/\d{2}\/\d{4}\.\nEndereço: Rua das Flores, 12$/)

    // O segundo clique devolve o mesmo cadastro, e a resposta aparece ligada a ele.
    const again = await api.post(`/api/forms/${form.id}/responses/${first}/coroinha`)
    expect(again.json()).toMatchObject({ created: false, coroinha: { id: coroinhaId } })
    const list = (await api.get(`/api/forms/${form.id}/responses`)).json()
    expect(list.items[0].coroinha).toEqual({ id: coroinhaId, fullName: 'Maria Clara da Silva' })

    const luzia = await respond(api, form, { nome0001: 'Pedro Lima', nasc0001: '2013-07-01', comu0001: 'Capela Santa Luzia' })
    const created = await api.post(`/api/forms/${form.id}/responses/${luzia}/coroinha`)
    expect(created.json()).toMatchObject({ created: true, chapelCreated: 'Capela Santa Luzia' })
    expect((await api.get(`/api/coroinhas/${created.json().coroinha.id}`)).json().chapel.name).toBe('Capela Santa Luzia')

    const matriz = await respond(api, form, { nome0001: 'Lucas Souza', nasc0001: '2012-01-20', comu0001: 'Paroquia Nossa Senhora das Graças' })
    const inMatriz = await api.post(`/api/forms/${form.id}/responses/${matriz}/coroinha`)
    expect((await api.get(`/api/coroinhas/${inMatriz.json().coroinha.id}`)).json().chapel).toBeNull()

    // Mesma pessoa inscrita duas vezes: liga a segunda resposta ao cadastro que já existe.
    const repeated = await respond(api, form, { nome0001: 'LUCAS SOUZA', nasc0001: '2012-01-20', comu0001: 'Capela Santo Antonio' })
    const linked = await api.post(`/api/forms/${form.id}/responses/${repeated}/coroinha`)
    expect(linked.json()).toMatchObject({ created: false, chapelCreated: null, coroinha: { id: inMatriz.json().coroinha.id } })

    // Nascimento no futuro não entra no cadastro: fica nas observações.
    const future = await respond(api, form, { nome0001: 'Rita Alves', nasc0001: '2099-05-04' })
    const odd = await api.post(`/api/forms/${form.id}/responses/${future}/coroinha`)
    const oddDetail = (await api.get(`/api/coroinhas/${odd.json().coroinha.id}`)).json()
    expect(oddDetail.birthDate).toBeNull()
    expect(oddDetail.notes).toContain('Data de nascimento: 04/05/2099')

    const coroinhas = (await api.get('/api/coroinhas')).json()
    expect(coroinhas.total).toBe(4)
    expect((await api.get('/api/chapels')).json().items.map((chapel: { name: string }) => chapel.name)).toEqual(['Capela Santa Luzia', 'Capela São José'])
  })

  it('só o administrador cria capela nova, e formulário de outro tipo não cadastra', async () => {
    const admin = await start()
    const form = await openForm(admin, 'Inscrição', enrollment)
    const coordination = await start('COORDINATOR')

    const newChapel = await respond(admin, form, { nome0001: 'Bia Rocha', nasc0001: '2015-02-02', comu0001: 'Capela Santo Antonio' })
    const refused = await coordination.post(`/api/forms/${form.id}/responses/${newChapel}/coroinha`)
    expect(refused.statusCode).toBe(422)
    expect(refused.json().error.message).toContain('Capela Santo Antonio')
    expect(await prisma.coroinha.count()).toBe(0)
    expect(await prisma.chapel.count()).toBe(0)

    const contribution = await openForm(admin, 'Contribuição', [field('a0000001', 'SHORT_TEXT', 'Nome de quem contribuiu'), field('b0000001', 'MONEY', 'Valor')])
    const gift = await respond(admin, contribution, { a0000001: 'Dona Fátima', b0000001: '50,00' })
    expect((await admin.post(`/api/forms/${contribution.id}/responses/${gift}/coroinha`)).statusCode).toBe(422)
    expect((await admin.post(`/api/forms/${form.id}/responses/nao-existe/coroinha`)).statusCode).toBe(404)
  })
})
