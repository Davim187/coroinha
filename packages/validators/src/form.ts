import { FORM_CHOICE_TYPES, FORM_FIELD_TYPES, FORM_STATUSES, type FormAnswers, type FormField } from '@coroinha/contracts'
import { z } from 'zod'
import { dateSchema, moneySchema, optionalText } from './common'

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

export type FormBody = z.infer<typeof formBodySchema>
export type FormFieldBody = z.infer<typeof formFieldSchema>
