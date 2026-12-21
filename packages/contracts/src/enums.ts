export const USER_ROLES = ['ADMIN', 'COORDINATOR', 'SECRETARY'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const ACCOUNT_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

export const COROINHA_STATUSES = ['ACTIVE', 'INACTIVE'] as const
export type CoroinhaStatus = (typeof COROINHA_STATUSES)[number]

export const SCALE_STATUSES = ['DRAFT', 'PUBLISHED', 'COMPLETED'] as const
export type ScaleStatus = (typeof SCALE_STATUSES)[number]

export const LITURGICAL_ROLES = [
  'CRUCIFERARIO',
  'LIBRIFERO',
  'CREDENCIA',
  'OBJETOS',
  'CEROFERARIO_1',
  'CEROFERARIO_2',
  'TURIFERARIO',
  'NAVETEIRO',
] as const
export type LiturgicalRole = (typeof LITURGICAL_ROLES)[number]

export const ROLE_LABELS: Record<LiturgicalRole, string> = {
  CRUCIFERARIO: 'Cruciferário',
  LIBRIFERO: 'Librífero',
  CREDENCIA: 'Credência / banco',
  OBJETOS: 'Objetos',
  CEROFERARIO_1: 'Ceroferário 1',
  CEROFERARIO_2: 'Ceroferário 2',
  TURIFERARIO: 'Turiferário',
  NAVETEIRO: 'Naveteiro',
}

export const ROLE_GROUPS: { id: string; title: string; roles: LiturgicalRole[] }[] = [
  {
    id: 'cortejo',
    title: 'Cortejo',
    roles: ['CRUCIFERARIO', 'CEROFERARIO_1', 'CEROFERARIO_2', 'TURIFERARIO', 'NAVETEIRO'],
  },
  {
    id: 'altar',
    title: 'Altar e apoio',
    roles: ['LIBRIFERO', 'CREDENCIA', 'OBJETOS'],
  },
]

export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'JUSTIFIED'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

export const RAFFLE_STATUSES = ['DRAFT', 'ACTIVE', 'CLOSED'] as const
export type RaffleStatus = (typeof RAFFLE_STATUSES)[number]

/** Situação de um bloco físico de cartelas. */
export const RAFFLE_BOOK_STATUSES = ['EMPTY', 'PENDING', 'READY', 'DELIVERED'] as const
export type RaffleBookStatus = (typeof RAFFLE_BOOK_STATUSES)[number]

export const FUNDRAISING_STATUSES = ['ONGOING', 'CLOSED'] as const
export type FundraisingStatus = (typeof FUNDRAISING_STATUSES)[number]

export const TRANSACTION_TYPES = ['INCOME', 'EXPENSE'] as const
export type TransactionType = (typeof TRANSACTION_TYPES)[number]

export const MEETING_STATUSES = ['SCHEDULED', 'HELD', 'CANCELLED'] as const
export type MeetingStatus = (typeof MEETING_STATUSES)[number]

export const FORM_STATUSES = ['DRAFT', 'OPEN', 'CLOSED'] as const
export type FormStatus = (typeof FORM_STATUSES)[number]

export const FORM_FIELD_TYPES = [
  'SHORT_TEXT',
  'LONG_TEXT',
  'NUMBER',
  'MONEY',
  'DATE',
  'PHONE',
  'EMAIL',
  'SELECT',
  'MULTI',
  'YES_NO',
] as const
export type FormFieldType = (typeof FORM_FIELD_TYPES)[number]

/** Tipos de pergunta que oferecem uma lista de opções. */
export const FORM_CHOICE_TYPES: readonly FormFieldType[] = ['SELECT', 'MULTI']

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador do sistema',
  COORDINATOR: 'Coordenador',
  SECRETARY: 'Secretário',
}

export const SCALE_STATUS_LABELS: Record<ScaleStatus, string> = {
  DRAFT: 'Em preparação',
  PUBLISHED: 'Publicada',
  COMPLETED: 'Concluída',
}

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Presente',
  ABSENT: 'Ausente',
  LATE: 'Atrasado',
  JUSTIFIED: 'Ausência justificada',
}

export const RAFFLE_STATUS_LABELS: Record<RaffleStatus, string> = {
  DRAFT: 'Rascunho',
  ACTIVE: 'Em andamento',
  CLOSED: 'Encerrada',
}

export const BOOK_STATUS_LABELS: Record<RaffleBookStatus, string> = {
  EMPTY: 'Sem cartelas entregues',
  PENDING: 'Falta prestar contas',
  READY: 'Completo – entregar',
  DELIVERED: 'Entregue ao tesoureiro',
}

export const FUNDRAISING_STATUS_LABELS: Record<FundraisingStatus, string> = {
  ONGOING: 'Em andamento',
  CLOSED: 'Encerrada',
}

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  SCHEDULED: 'Agendada',
  HELD: 'Realizada',
  CANCELLED: 'Cancelada',
}

export const FORM_STATUS_LABELS: Record<FormStatus, string> = {
  DRAFT: 'Rascunho',
  OPEN: 'Recebendo respostas',
  CLOSED: 'Encerrado',
}

export const FORM_FIELD_LABELS: Record<FormFieldType, string> = {
  SHORT_TEXT: 'Texto curto',
  LONG_TEXT: 'Texto longo',
  NUMBER: 'Número',
  MONEY: 'Valor em reais',
  DATE: 'Data',
  PHONE: 'Telefone',
  EMAIL: 'E-mail',
  SELECT: 'Escolha única',
  MULTI: 'Múltipla escolha',
  YES_NO: 'Sim ou não',
}

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  INCOME: 'Entrada',
  EXPENSE: 'Saída',
}
