import { ACCOUNT_STATUSES, PERMISSIONS, USER_ROLES } from '@coroinha/contracts'
import { z } from 'zod'
import { passwordSchema } from './common'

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

export type LoginInput = z.infer<typeof loginSchema>
