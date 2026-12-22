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

export const blankToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value

export const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value

export const optionalText = (max: number) =>
  z.preprocess(
    blankToNull,
    z.string().trim().max(max, `Use no máximo ${max} caracteres.`).nullable().optional(),
  )

export const phoneSchema = z.preprocess(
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

export const optionalDate = z.preprocess(blankToNull, dateSchema.nullable().optional())

/** Capela escolhida num formulário. Vazio ou null quer dizer Matriz. */
export const chapelIdSchema = z.preprocess(blankToNull, z.string().trim().min(1).max(40).nullable().optional())

export const chapelBodySchema = z.object({
  name: z.string().trim().min(3, 'Informe o nome da capela.').max(80, 'Use no máximo 80 caracteres.'),
})

export type ChapelBody = z.infer<typeof chapelBodySchema>
