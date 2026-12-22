import { z } from 'zod'
import { blankToUndefined, dateSchema } from './common'

const communitySchema = z.preprocess(blankToUndefined, z.string().trim().max(40).optional())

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
  /** "matriz" ou o id de uma capela; vale para coroinhas, escalas e presenças. */
  community: communitySchema,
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
  /** "matriz" ou o id de uma capela; vazio traz todas as comunidades. */
  community: communitySchema,
})

export const dashboardQuerySchema = z.object({ community: communitySchema })
