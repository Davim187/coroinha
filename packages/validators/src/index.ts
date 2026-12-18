import {
  ACCOUNT_STATUSES,
  ATTENDANCE_STATUSES,
  COROINHA_STATUSES,
  FORM_CHOICE_TYPES,
  FORM_FIELD_TYPES,
  FORM_STATUSES,
  FUNDRAISING_STATUSES,
  LITURGICAL_ROLES,
  MEETING_STATUSES,
  PERMISSIONS,
  RAFFLE_STATUSES,
  TRANSACTION_TYPES,
  USER_ROLES,
  type FormAnswers,
  type FormField,
} from '@coroinha/contracts'
import { z } from 'zod'

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe uma data válida.')

export const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horário válido.')

export const passwordSchema = z
  .string()
  .min(10, 'A senha deve ter pelo menos 10 caracteres.')
  .max(72, 'A senha deve ter no máximo 72 caracteres.')
  .regex(/[A-Za-zÀ-ÿ]/, 'A senha deve conter letras.')
  .regex(/[0-9]/, 'A senha deve conter números.')

export const moneySchema = z
  .string()
  .trim()
  .regex(/^\d+([.,]\d{1,2})?$/, 'Informe um valor monetário válido.')

const blankToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value

const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value

export const optionalText = (max: number) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Use no máximo ${max} caracteres.`).nullable().optional(),
  )

const phone = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .max(20)
    .nullable()
    .optional()
    .refine((value) => {
      if (!value) return true
      const digits = value.replace(/\D/g, '')
      return digits.length >= 10 && digits.length <= 13
    }, 'Informe um telefone com DDD.'),
)

export const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual.'),
  newPassword: passwordSchema,
})

export const resetPasswordSchema = z.object({
  password: passwordSchema,
})

export const userBodySchema = z.object({
  name: z.string().trim().min(3, 'Informe o nome.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.').max(160),
  password: passwordSchema.optional(),
  role: z.enum(USER_ROLES),
  status: z.enum(ACCOUNT_STATUSES).optional(),
  permissions: z.array(z.enum(PERMISSIONS)).optional(),
})

export const createUserSchema = userBodySchema.extend({
  password: passwordSchema,
})

export const coroinhaBodySchema = z
  .object({
    fullName: z.string().trim().min(3, 'Informe o nome completo.').max(160),
    birthDate: z.preprocess(blankToNull, dateSchema.nullable().optional()),
    phone,
    guardianName: optionalText(160),
    guardianPhone: phone,
    joinedAt: z.preprocess(blankToNull, dateSchema.nullable().optional()),
    notes: optionalText(2000),
    status: z.enum(COROINHA_STATUSES),
  })
  .superRefine((value, context) => {
    if (value.joinedAt && value.birthDate && value.joinedAt < value.birthDate) {
      context.addIssue({
        code: 'custom',
        path: ['joinedAt'],
        message: 'A entrada na pastoral não pode ser anterior ao nascimento.',
      })
    }
  })

export const celebrationBodySchema = z.object({
  title: z.string().trim().min(3, 'Informe o nome da celebração.').max(160),
  date: dateSchema,
  time: timeSchema,
  location: optionalText(160),
  notes: optionalText(2000),
})

export const roleSettingsSchema = z.object({
  roles: z.record(z.enum(LITURGICAL_ROLES), z.boolean()),
})

export const assignmentInputSchema = z.object({
  role: z.enum(LITURGICAL_ROLES),
  coroinhaId: z.string().min(1),
  overrideReason: z.string().trim().max(300).nullable().optional(),
})

export const assignmentsSchema = z.object({
  assignments: z.array(assignmentInputSchema),
})

export const duplicateScaleSchema = celebrationBodySchema
  .pick({ date: true, time: true })
  .extend({
    title: z.string().trim().min(3).max(160).optional(),
    copyAssignments: z.boolean().default(false),
  })

export const attendanceItemSchema = z.object({
  assignmentId: z.string().min(1),
  status: z.enum(ATTENDANCE_STATUSES),
  notes: optionalText(500),
})

export const attendanceSchema = z.object({
  items: z.array(attendanceItemSchema).min(1, 'Não há coroinhas escalados para registrar.'),
})

export const meetingAttendanceItemSchema = z.object({
  coroinhaId: z.string().min(1),
  status: z.enum(ATTENDANCE_STATUSES),
  notes: optionalText(500),
})

export const meetingAttendanceSchema = z.object({
  items: z.array(meetingAttendanceItemSchema).min(1, 'Não há coroinhas para registrar.'),
  markHeld: z.boolean().optional(),
})

const optionalDate = z.preprocess(blankToNull, dateSchema.nullable().optional())

export const raffleBodySchema = z
  .object({
    name: z.string().trim().min(3, 'Informe o nome da rifa.').max(160),
    description: optionalText(2000),
    prize: z.string().trim().min(2, 'Informe o prêmio.').max(200),
    unitPrice: moneySchema,
    blockSize: z.number().int().min(1, 'O bloco precisa ter ao menos uma cartela.').max(500),
    treasurerName: optionalText(120),
    startsAt: optionalDate,
    endsAt: optionalDate,
    drawAt: optionalDate,
    goalAmount: z.preprocess(blankToNull, moneySchema.nullable().optional()),
    notes: optionalText(2000),
    status: z.enum(RAFFLE_STATUSES),
  })
  .superRefine((value, context) => {
    if (value.startsAt && value.endsAt && value.endsAt < value.startsAt) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'O encerramento não pode ser anterior ao início.' })
    }
  })

export const raffleBooksSchema = z.object({
  numbers: z.array(z.number().int().positive()).min(1, 'Informe ao menos um bloco.').max(200),
})

export const raffleBookSchema = z.object({
  delivered: z.boolean(),
  deliveredAt: optionalDate,
  deliveredNote: optionalText(300),
})

export const raffleRangeSchema = z
  .object({ start: z.number().int().positive(), end: z.number().int().positive() })
  .refine((value) => value.end >= value.start, 'A faixa está invertida.')

export const raffleParticipantSchema = z.object({
  coroinhaId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(2, 'Informe o nome.').max(160),
  dueDate: optionalDate,
  ranges: z.array(raffleRangeSchema).max(50).default([]),
  settled: z.boolean().default(false),
  lost: z.boolean().default(false),
  amountPix: moneySchema.default('0'),
  amountCash: moneySchema.default('0'),
  notes: optionalText(500),
})

export const fundraisingBodySchema = z
  .object({
    name: z.string().trim().min(3, 'Informe o nome da arrecadação.').max(160),
    description: optionalText(2000),
    category: z.string().trim().min(2, 'Informe a categoria.').max(80),
    startsAt: dateSchema,
    endsAt: z.preprocess(blankToNull, dateSchema.nullable().optional()),
    goalAmount: z.preprocess(blankToNull, moneySchema.nullable().optional()),
    notes: optionalText(2000),
    status: z.enum(FUNDRAISING_STATUSES),
  })
  .superRefine((value, context) => {
    if (value.endsAt && value.endsAt < value.startsAt) {
      context.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'O encerramento não pode ser anterior ao início.',
      })
    }
  })

export const participantSchema = z.object({
  coroinhaId: z.string().min(1),
  note: optionalText(300),
})

export const transactionSchema = z.object({
  type: z.enum(TRANSACTION_TYPES),
  amount: moneySchema,
  date: dateSchema,
  description: z.string().trim().min(3, 'Descreva o lançamento.').max(300),
  coroinhaId: z.string().min(1).nullable().optional(),
  addParticipant: z.boolean().optional(),
  correctionNote: z.string().trim().max(300).nullable().optional(),
})

export const meetingParticipantSchema = z.object({
  userId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(3, 'Informe o nome do participante.').max(160),
})

export const meetingBodySchema = z
  .object({
    title: z.string().trim().min(3, 'Informe o título.').max(160),
    agenda: optionalText(4000),
    date: dateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    location: optionalText(160),
    notes: optionalText(2000),
    decisions: optionalText(4000),
    status: z.enum(MEETING_STATUSES),
    participants: z.array(meetingParticipantSchema).default([]),
  })
  .superRefine((value, context) => {
    if (value.endTime <= value.startTime) {
      context.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'O término deve ser depois do início.',
      })
    }
  })

export const formFieldSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]{4,24}$/, 'Identificador de pergunta inválido.'),
    type: z.enum(FORM_FIELD_TYPES),
    label: z.string().trim().min(1, 'Escreva a pergunta.').max(200, 'Use no máximo 200 caracteres.'),
    help: optionalText(300),
    required: z.boolean().default(false),
    options: z.array(z.string().trim().min(1).max(120)).max(50, 'Use no máximo 50 opções.').default([]),
  })
  .superRefine((value, context) => {
    if (!FORM_CHOICE_TYPES.includes(value.type)) return
    if (value.options.length < 2) {
      context.addIssue({ code: 'custom', path: ['options'], message: `"${value.label}" precisa de ao menos duas opções.` })
    }
    const seen = new Set(value.options.map((option) => option.toLocaleLowerCase('pt-BR')))
    if (seen.size !== value.options.length) {
      context.addIssue({ code: 'custom', path: ['options'], message: `"${value.label}" tem opções repetidas.` })
    }
  })

export const formBodySchema = z
  .object({
    title: z.string().trim().min(3, 'Informe o título do formulário.').max(160),
    description: optionalText(2000),
    status: z.enum(FORM_STATUSES),
    successMessage: optionalText(500),
    fields: z.array(formFieldSchema).min(1, 'Adicione ao menos uma pergunta.').max(60, 'Use no máximo 60 perguntas.'),
  })
  .superRefine((value, context) => {
    const ids = new Set(value.fields.map((field) => field.id))
    if (ids.size !== value.fields.length) {
      context.addIssue({ code: 'custom', path: ['fields'], message: 'Há perguntas com o mesmo identificador.' })
    }
  })

const TEXT_LIMITS: Partial<Record<FormField['type'], number>> = { SHORT_TEXT: 300, LONG_TEXT: 5000 }

function checkAnswer(field: FormField, value: string): string | null {
  switch (field.type) {
    case 'NUMBER':
      return /^-?\d+([.,]\d+)?$/.test(value) ? null : 'Informe um número.'
    case 'MONEY':
      return moneySchema.safeParse(value).success ? null : 'Informe um valor, por exemplo 25,00.'
    case 'DATE':
      return dateSchema.safeParse(value).success ? null : 'Informe uma data válida.'
    case 'PHONE': {
      const digits = value.replace(/\D/g, '')
      return digits.length >= 10 && digits.length <= 13 ? null : 'Informe um telefone com DDD.'
    }
    case 'EMAIL':
      return z.string().email().safeParse(value).success ? null : 'Informe um e-mail válido.'
    case 'SELECT':
      return field.options.includes(value) ? null : 'Escolha uma das opções.'
    case 'YES_NO':
      return value === 'Sim' || value === 'Não' ? null : 'Responda sim ou não.'
    default: {
      const limit = TEXT_LIMITS[field.type] ?? 300
      return value.length <= limit ? null : `Use no máximo ${limit} caracteres.`
    }
  }
}

/**
 * Confere as respostas de um formulário contra as perguntas cadastradas.
 * Ignora chaves desconhecidas e omite respostas vazias.
 */
export function validateFormAnswers(fields: FormField[], input: unknown): { answers: FormAnswers; errors: Record<string, string> } {
  const raw = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  const answers: FormAnswers = {}
  const errors: Record<string, string> = {}
  for (const field of fields) {
    const value = raw[field.id]
    if (field.type === 'MULTI') {
      const picked = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
      if (picked.some((item) => !field.options.includes(item))) {
        errors[field.id] = 'Escolha entre as opções.'
        continue
      }
      const ordered = field.options.filter((option) => picked.includes(option))
      if (ordered.length) answers[field.id] = ordered
      else if (field.required) errors[field.id] = 'Escolha ao menos uma opção.'
      continue
    }
    const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
    if (!text) {
      if (field.required) errors[field.id] = 'Responda esta pergunta.'
      continue
    }
    const problem = checkAnswer(field, text)
    if (problem) errors[field.id] = problem
    else answers[field.id] = text
  }
  return { answers, errors }
}

/** Logo da paróquia: imagem pequena em data URL, já reduzida no navegador. */
export const parishLogoSchema = z
  .string()
  .max(400_000, 'A imagem ficou grande demais. Use uma imagem menor.')
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/, 'Envie uma imagem PNG, JPEG ou WebP.')
  .nullable()

export const settingsSchema = z.object({
  parishName: z.string().trim().min(3, 'Informe o nome da pastoral.').max(160),
  parishLogo: parishLogoSchema.optional(),
  celebrationDurationMinutes: z.number().int().min(30).max(240),
  balanceWindowDays: z.number().int().min(7).max(365),
})

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  q: z.string().trim().max(120).optional(),
})

export const reportQuerySchema = z.object({
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  status: z.string().optional(),
  format: z.enum(['json', 'csv', 'pdf', 'xlsx']).default('json'),
  coroinhaId: z.string().optional(),
  /** Chaves das colunas separadas por vírgula, na ordem desejada; vazio traz todas. */
  columns: z.preprocess(
    blankToUndefined,
    z
      .string()
      .max(500)
      .transform((value) => value.split(',').map((key) => key.trim()).filter(Boolean))
      .optional(),
  ),
})

export const listQuerySchema = paginationSchema.extend({
  status: z.preprocess(blankToUndefined, z.string().optional()),
  archived: z.preprocess(blankToUndefined, z.enum(['false', 'true', 'all']).optional()),
  from: z.preprocess(blankToUndefined, dateSchema.optional()),
  to: z.preprocess(blankToUndefined, dateSchema.optional()),
  pending: z.preprocess(blankToUndefined, z.enum(['0', '1']).optional()),
  when: z.preprocess(blankToUndefined, z.enum(['upcoming', 'past', 'all']).optional()),
  month: z.preprocess(blankToUndefined, z.string().regex(/^\d{4}-\d{2}$/).optional()),
})

export type LoginInput = z.infer<typeof loginSchema>
export type CoroinhaBody = z.infer<typeof coroinhaBodySchema>
export type CelebrationBody = z.infer<typeof celebrationBodySchema>
export type RaffleBody = z.infer<typeof raffleBodySchema>
export type RaffleParticipantBody = z.infer<typeof raffleParticipantSchema>
export type FundraisingBody = z.infer<typeof fundraisingBodySchema>
export type MeetingBody = z.infer<typeof meetingBodySchema>
export type FormBody = z.infer<typeof formBodySchema>
export type FormFieldBody = z.infer<typeof formFieldSchema>
export type SettingsBody = z.infer<typeof settingsSchema>
