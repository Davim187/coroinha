import { ATTENDANCE_STATUSES, LITURGICAL_ROLES, MAX_RECURRING } from '@coroinha/contracts'
import { z } from 'zod'
import { chapelIdSchema, dateSchema, optionalText, timeSchema } from './common'

export const celebrationBodySchema = z.object({
  title: z.string().trim().min(3, 'Informe o nome da celebração.').max(160),
  date: dateSchema,
  time: timeSchema,
  location: optionalText(160),
  chapelId: chapelIdSchema,
  notes: optionalText(2000),
})

/** A mesma missa em várias datas. `fill` já sugere os nomes de cada escala. */
export const recurringCelebrationSchema = celebrationBodySchema.omit({ date: true }).extend({
  dates: z
    .array(dateSchema)
    .min(1, 'Escolha ao menos uma data.')
    .max(MAX_RECURRING, `Crie no máximo ${MAX_RECURRING} missas por vez.`),
  fill: z.boolean().default(false),
})

/** Período das escalas em preparação que terão as vagas preenchidas. */
export const fillScalesSchema = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((value) => value.to >= value.from, { path: ['to'], message: 'O fim do período é anterior ao início.' })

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

export type CelebrationBody = z.infer<typeof celebrationBodySchema>
export type RecurringCelebrationBody = z.infer<typeof recurringCelebrationSchema>
export type FillScalesBody = z.infer<typeof fillScalesSchema>
