import { FUNDRAISING_STATUSES, TRANSACTION_TYPES } from '@coroinha/contracts'
import { z } from 'zod'
import { blankToNull, dateSchema, moneySchema, optionalText } from './common'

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

export type FundraisingBody = z.infer<typeof fundraisingBodySchema>
