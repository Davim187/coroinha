import { z } from 'zod'

const messageText = z.string().trim().min(1, 'Escreva a mensagem.').max(4000, 'A mensagem ficou longa demais.')

export const messageSettingsSchema = z
  .object({
    groupId: z.string().regex(/^[0-9-]+@g\.us$/, 'Escolha um grupo da lista.').nullable(),
    groupName: z.string().trim().max(200).nullable(),
    birthdayEnabled: z.boolean(),
    birthdayTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe um horário válido.'),
    birthdayTemplate: messageText.refine((text) => text.includes('{nomes}'), 'A mensagem precisa ter {nomes}.'),
  })
  .refine((value) => !value.birthdayEnabled || value.groupId, {
    message: 'Escolha o grupo antes de ligar o envio automático.',
    path: ['groupId'],
  })

export const scaleMessageSchema = z.object({ celebrationId: z.string().min(1), text: messageText })

export type MessageSettingsBody = z.infer<typeof messageSettingsSchema>
export type ScaleMessageBody = z.infer<typeof scaleMessageSchema>
