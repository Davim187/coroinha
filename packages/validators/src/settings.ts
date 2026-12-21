import { z } from 'zod'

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

export type SettingsBody = z.infer<typeof settingsSchema>
