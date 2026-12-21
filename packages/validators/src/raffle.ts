import { RAFFLE_STATUSES } from '@coroinha/contracts'
import { z } from 'zod'
import { blankToNull, moneySchema, optionalDate, optionalText } from './common'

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

export type RaffleBody = z.infer<typeof raffleBodySchema>
export type RaffleParticipantBody = z.infer<typeof raffleParticipantSchema>
