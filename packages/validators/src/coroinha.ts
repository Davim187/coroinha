import { COROINHA_STATUSES } from '@coroinha/contracts'
import { z } from 'zod'
import { blankToNull, chapelIdSchema, dateSchema, optionalText, phoneSchema } from './common'

export const coroinhaBodySchema = z
  .object({
    fullName: z.string().trim().min(3, 'Informe o nome completo.').max(160),
    birthDate: z.preprocess(blankToNull, dateSchema.nullable().optional()),
    phone: phoneSchema,
    guardianName: optionalText(160),
    guardianPhone: phoneSchema,
    joinedAt: z.preprocess(blankToNull, dateSchema.nullable().optional()),
    notes: optionalText(2000),
    status: z.enum(COROINHA_STATUSES),
    chapelId: chapelIdSchema,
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

export type CoroinhaBody = z.infer<typeof coroinhaBodySchema>
