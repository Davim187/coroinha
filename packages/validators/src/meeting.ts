import { ATTENDANCE_STATUSES, MEETING_STATUSES } from '@coroinha/contracts'
import { z } from 'zod'
import { dateSchema, optionalText, timeSchema } from './common'

export const meetingAttendanceItemSchema = z.object({
  coroinhaId: z.string().min(1),
  status: z.enum(ATTENDANCE_STATUSES),
  notes: optionalText(500),
})

export const meetingAttendanceSchema = z.object({
  items: z.array(meetingAttendanceItemSchema).min(1, 'Não há coroinhas para registrar.'),
  markHeld: z.boolean().optional(),
})

export const meetingParticipantSchema = z.object({
  userId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(3, 'Informe o nome do participante.').max(160),
})

export const meetingBodySchema = z
  .object({
    title: z.string().trim().min(3, 'Informe o título.').max(160),
    agenda: optionalText(4000),
    date: dateSchema,
    startTime: timeSchema,
    endTime: timeSchema,
    location: optionalText(160),
    notes: optionalText(2000),
    decisions: optionalText(4000),
    status: z.enum(MEETING_STATUSES),
    participants: z.array(meetingParticipantSchema).default([]),
  })
  .superRefine((value, context) => {
    if (value.endTime <= value.startTime) {
      context.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'O término deve ser depois do início.',
      })
    }
  })

export type MeetingBody = z.infer<typeof meetingBodySchema>
