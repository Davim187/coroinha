import { coroinhaFormMap, plainText, type CoroinhaFormMap, type CoroinhaFromResponse, type FormAnswer, type FormAnswers, type FormField } from '@coroinha/contracts'
import { coroinhaBodySchema } from '@coroinha/validators'
import type { Prisma, PrismaClient } from '@prisma/client'
import { asDateOrNull, todayInBrazil } from '../../domain/index.js'
import { conflict, invalid, notFound } from '../../lib/errors.js'

type Tx = Prisma.TransactionClient
type Optional = 'birthDate' | 'phone' | 'guardianName' | 'guardianPhone'

const OPTIONAL: Optional[] = ['birthDate', 'phone', 'guardianName', 'guardianPhone']
const NOTES_MAX = 2000
const PARTICLES = new Set(['da', 'das', 'de', 'do', 'dos', 'e', 'di', 'du'])
const shape = coroinhaBodySchema.innerType().shape

function answerText(value: FormAnswer | undefined) {
  if (value === undefined) return ''
  return (Array.isArray(value) ? value.join(', ') : value).trim().replace(/\s+/g, ' ')
}

function shown(field: FormField, value: string) {
  if (field.type === 'DATE' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('/')
  if (field.type === 'MONEY') return `R$ ${value}`
  return value
}

/** Nome escrito todo em minúsculas ou todo em maiúsculas vira "Maria da Silva". Os outros ficam como vieram. */
export function tidyName(value: string) {
  const name = value.trim().replace(/\s+/g, ' ')
  if (name !== name.toLocaleLowerCase('pt-BR') && name !== name.toLocaleUpperCase('pt-BR')) return name
  const capital = (part: string) => part.charAt(0).toLocaleUpperCase('pt-BR') + part.slice(1)
  return name
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((word, index) => (index > 0 && PARTICLES.has(word) ? word : word.split('-').map(capital).join('-')))
    .join(' ')
}

/** Nome da comunidade sem "Capela", "Comunidade" ou "Paróquia" na frente, para achar a capela já cadastrada. */
function communityKey(name: string) {
  return plainText(name).replace(/^(capela|comunidade|igreja|paroquia)\s+/, '')
}

/**
 * Acha a capela da resposta. A Matriz é a resposta que fala em "Matriz", começa por "Paróquia"
 * ou repete o nome da paróquia. Uma capela que ainda não existe é criada, se quem pede for administrador.
 */
async function chapelFor(tx: Tx, answer: string, canCreate: boolean) {
  if (!answer) return { chapelId: null, created: null }
  const key = communityKey(answer)
  const chapels = await tx.chapel.findMany({ select: { id: true, name: true } })
  const found = chapels.find((chapel) => communityKey(chapel.name) === key)
  if (found) return { chapelId: found.id, created: null }
  const parish = await tx.setting.findUnique({ where: { id: 'default' }, select: { parishName: true } })
  const plain = plainText(answer)
  if (/\bmatriz\b/.test(plain) || plain.startsWith('paroquia ') || (parish && key === communityKey(parish.parishName))) {
    return { chapelId: null, created: null }
  }
  if (answer.length < 3 || answer.length > 80) throw invalid(`A comunidade “${answer}” não serve como nome de capela. Cadastre o coroinha pela página de Coroinhas.`)
  if (!canCreate) {
    throw invalid(`A capela “${answer}” ainda não está cadastrada. Peça a um administrador para cadastrá-la em Configurações > Capelas.`)
  }
  const created = await tx.chapel.create({ data: { name: answer }, select: { id: true, name: true } })
  return { chapelId: created.id, created: created.name }
}

/** Monta o cadastro com o que a resposta traz. O que não cabe nos campos vai para as observações. */
function draftFrom(map: CoroinhaFormMap, fields: FormField[], answers: FormAnswers, form: { title: string }, sentAt: Date) {
  const byId = new Map(fields.map((field) => [field.id, field]))
  const read = (id: string | null) => (id ? answerText(answers[id]) : '')
  const fullName = tidyName(read(map.fullName))
  const values: Record<Optional, string | null> = {
    birthDate: read(map.birthDate) || null,
    phone: read(map.phone) || null,
    guardianName: tidyName(read(map.guardianName)) || null,
    guardianPhone: read(map.guardianPhone) || null,
  }
  const extra: string[] = []
  for (const key of OPTIONAL) {
    const value = values[key]
    if (value === null) continue
    const future = key === 'birthDate' && value > todayInBrazil()
    if (!future && shape[key].safeParse(value).success) continue
    const field = byId.get(map[key]!)!
    extra.push(`${field.label}: ${shown(field, value)}`)
    values[key] = null
  }

  const used = new Set(Object.values(map).filter(Boolean))
  for (const field of fields) {
    if (used.has(field.id)) continue
    const value = answerText(answers[field.id])
    if (value) extra.push(`${field.label}: ${shown(field, value)}`)
  }
  const sent = sentAt.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const notes = [`Inscrição pelo formulário “${form.title}”, enviada em ${sent}.`, ...extra].join('\n')

  const parsed = coroinhaBodySchema.safeParse({
    fullName,
    ...values,
    joinedAt: todayInBrazil(),
    notes: notes.length > NOTES_MAX ? `${notes.slice(0, NOTES_MAX - 1)}…` : notes,
    status: 'ACTIVE',
    chapelId: null,
  })
  if (!parsed.success) throw invalid('A resposta não traz o nome completo do coroinha. Cadastre pela página de Coroinhas.')
  return parsed.data
}

/**
 * Cadastra o coroinha de uma resposta e liga a resposta a ele. Se já houver um coroinha com o mesmo
 * nome e nascimento, só liga. Uma resposta já ligada devolve o cadastro que já existe.
 */
export async function coroinhaFromResponse(
  prisma: PrismaClient,
  input: { formId: string; responseId: string; fields: FormField[]; formTitle: string; canCreateChapel: boolean },
): Promise<CoroinhaFromResponse> {
  const map = coroinhaFormMap(input.fields)
  if (!map) throw invalid('Este formulário não tem as perguntas de um cadastro de coroinha, como o nome e a data de nascimento.')

  return prisma.$transaction(async (tx) => {
    const response = await tx.formResponse.findFirst({
      where: { id: input.responseId, formId: input.formId },
      include: { coroinha: { select: { id: true, fullName: true } } },
    })
    if (!response) throw notFound('Resposta não encontrada.')
    if (response.coroinha) return { coroinha: response.coroinha, created: false, chapelCreated: null }

    const answers = (response.answers ?? {}) as FormAnswers
    const body = draftFrom(map, input.fields, answers, { title: input.formTitle }, response.createdAt)
    const birthDate = asDateOrNull(body.birthDate)
    const existing = await tx.coroinha.findFirst({
      where: { fullName: { equals: body.fullName, mode: 'insensitive' }, birthDate, archivedAt: null },
      select: { id: true, fullName: true },
    })

    let coroinha = existing
    let chapelCreated: string | null = null
    if (!coroinha) {
      const chapel = await chapelFor(tx, map.community ? answerText(answers[map.community]) : '', input.canCreateChapel)
      chapelCreated = chapel.created
      coroinha = await tx.coroinha.create({
        data: {
          fullName: body.fullName,
          birthDate,
          phone: body.phone ?? null,
          guardianName: body.guardianName ?? null,
          guardianPhone: body.guardianPhone ?? null,
          joinedAt: asDateOrNull(body.joinedAt),
          notes: body.notes ?? null,
          status: body.status,
          chapelId: chapel.chapelId,
        },
        select: { id: true, fullName: true },
      })
    }

    // Dois cliques seguidos: só o primeiro liga a resposta, o segundo desfaz o que criou.
    const linked = await tx.formResponse.updateMany({ where: { id: response.id, coroinhaId: null }, data: { coroinhaId: coroinha.id } })
    if (!linked.count) throw conflict('Esta resposta acabou de ser cadastrada. Atualize a página.')
    return { coroinha, created: !existing, chapelCreated }
  })
}
