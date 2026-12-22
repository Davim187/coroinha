import type {
  AccountStatus,
  AttendanceStatus,
  CoroinhaStatus,
  FormFieldType,
  FormStatus,
  FundraisingStatus,
  LiturgicalRole,
  MeetingStatus,
  RaffleBookStatus,
  RaffleStatus,
  ScaleStatus,
  TransactionType,
  UserRole,
} from './enums'
import type { Permission } from './permissions'

export type Paginated<T> = {
  items: T[]
  page: number
  pageSize: number
  total: number
}

export type ApiErrorBody = {
  error: {
    code: string
    message: string
    details: unknown
  }
}

export type AuthUser = {
  id: string
  name: string
  email: string
  role: UserRole
  status: AccountStatus
  permissions: Permission[]
}

/** Capela da paróquia. Onde ela aparece como null, a comunidade é a Matriz. */
export type ChapelRef = { id: string; name: string }

export type ChapelView = ChapelRef & {
  /** Coroinhas em atividade (não arquivados) desta capela. */
  coroinhas: number
  celebrations: number
}

export type CoroinhaSummary = {
  id: string
  fullName: string
  chapel: ChapelRef | null
  birthDate: string | null
  phone: string | null
  guardianName: string | null
  guardianPhone: string | null
  joinedAt: string | null
  status: CoroinhaStatus
  archivedAt: string | null
}

export type ScaleAssignmentView = {
  id: string
  role: LiturgicalRole
  coroinhaId: string
  coroinhaName: string
  coroinhaChapel: ChapelRef | null
  overrideReason: string | null
  warnings: string[]
  attendance: AttendanceStatus | null
}

/** Nome proposto para uma vaga, com quem mais poderia assumi-la. */
export type ScaleProposal = {
  role: LiturgicalRole
  coroinhaId: string
  coroinhaName: string
  /** Funções assumidas na janela de equilíbrio, sem contar esta. */
  recentCount: number
  conflict: boolean
  warnings: string[]
  alternatives: { coroinhaId: string; coroinhaName: string; recentCount: number; conflict: boolean }[]
}

export type FillResult = { scales: number; filled: number; remaining: number }

export type RecurringResult = { created: number; skipped: string[]; filled: number }

export type CelebrationSummary = {
  id: string
  title: string
  date: string
  time: string
  location: string | null
  chapel: ChapelRef | null
  status: ScaleStatus
  requiredRoles: number
  filledRoles: number
}

export type FundraisingTotals = {
  income: string
  expense: string
  balance: string
  goalAmount: string | null
  goalPercent: number | null
  participantCount: number
}

export type CoroinhaDetail = CoroinhaSummary & {
  notes: string | null
  history: {
    scales: {
      celebrationId: string
      title: string
      date: string
      time: string
      role: LiturgicalRole
      status: ScaleStatus
    }[]
    attendance: {
      celebrationId: string
      title: string
      date: string
      status: AttendanceStatus
    }[]
    fundraising: { campaignId: string; name: string; date: string; status: FundraisingStatus }[]
    raffles: {
      campaignId: string
      campaignName: string
      ranges: string
      quantity: number
      settled: boolean
      lost: boolean
      amountTotal: string
    }[]
  }
}

export type CelebrationDetail = {
  id: string
  title: string
  date: string
  time: string
  location: string | null
  chapel: ChapelRef | null
  notes: string | null
  status: ScaleStatus
  requiredRoles: number
  filledRoles: number
  roles: { role: LiturgicalRole; enabled: boolean }[]
  assignments: ScaleAssignmentView[]
  balanceAlerts: string[]
}

export type RaffleRangeView = { start: number; end: number }

export type RaffleSummary = {
  participants: number
  received: number
  notReceived: number
  ticketsTotal: number
  ticketsDistributed: number
  settledParticipants: number
  pendingParticipants: number
  lostParticipants: number
  amountPix: string
  amountCash: string
  amountTotal: string
  expectedAmount: string
  deliveredAmount: string
  inHandAmount: string
  goalAmount: string | null
  goalPercent: number | null
}

export type RaffleListItem = {
  id: string
  name: string
  prize: string
  status: RaffleStatus
  startsAt: string | null
  endsAt: string | null
  summary: RaffleSummary
}

export type RaffleBookView = {
  id: string
  number: number
  firstNumber: number
  lastNumber: number
  size: number
  distributed: number
  settled: number
  missing: number
  pendingRanges: RaffleRangeView[]
  expectedAmount: string
  delivered: boolean
  deliveredAt: string | null
  deliveredNote: string | null
  status: RaffleBookStatus
}

export type RaffleParticipantView = {
  id: string
  coroinhaId: string | null
  name: string
  dueDate: string | null
  ranges: RaffleRangeView[]
  books: number[]
  quantity: number
  received: boolean
  settled: boolean
  lost: boolean
  amountPix: string
  amountCash: string
  amountTotal: string
  expectedAmount: string
  notes: string | null
}

export type RaffleEventView = { id: string; subject: string; action: string; note: string | null; createdAt: string; userName: string }

export type RaffleDetail = RaffleListItem & {
  description: string | null
  unitPrice: string
  blockSize: number
  treasurerName: string | null
  drawAt: string | null
  notes: string | null
  books: RaffleBookView[]
  participants: RaffleParticipantView[]
  events: RaffleEventView[]
}

export type FundraisingListItem = {
  id: string
  name: string
  category: string
  status: FundraisingStatus
  startsAt: string
  endsAt: string | null
  totals: FundraisingTotals
}

export type FundraisingDetail = FundraisingListItem & {
  description: string | null
  notes: string | null
  participants: { id: string; coroinhaId: string; coroinhaName: string; note: string | null }[]
  transactions: {
    id: string
    type: TransactionType
    amount: string
    date: string
    description: string
    coroinhaId: string | null
    coroinhaName: string | null
    recordedBy: string
    createdAt: string
  }[]
  revisions: { id: string; transactionId: string; note: string | null; createdAt: string; userName: string }[]
}

export type MeetingSummary = {
  id: string
  title: string
  date: string
  startTime: string
  endTime: string
  location: string | null
  status: MeetingStatus
  soon: boolean
  attendanceCounted: number
  attendanceTotal: number
}

export type MeetingDetail = MeetingSummary & {
  agenda: string | null
  notes: string | null
  decisions: string | null
  organizer: { id: string; name: string }
  participants: { id: string; userId: string | null; name: string }[]
}

export type MeetingAttendanceItem = {
  coroinhaId: string
  coroinhaName: string
  status: AttendanceStatus | null
  notes: string | null
}

export type MeetingAttendanceView = {
  meetingId: string
  title: string
  date: string
  status: MeetingStatus
  items: MeetingAttendanceItem[]
}

export type FormField = {
  id: string
  type: FormFieldType
  label: string
  help: string | null
  required: boolean
  options: string[]
}

/** Resposta de uma pergunta: texto, ou lista para múltipla escolha. */
export type FormAnswer = string | string[]
export type FormAnswers = Record<string, FormAnswer>

export type FormSummary = {
  id: string
  title: string
  description: string | null
  slug: string
  status: FormStatus
  fieldCount: number
  responseCount: number
  lastResponseAt: string | null
  updatedAt: string
}

export type FormDetail = FormSummary & {
  fields: FormField[]
  successMessage: string | null
  createdBy: string | null
}

export type FormResponseView = {
  id: string
  createdAt: string
  submittedBy: string | null
  answers: FormAnswers
  /** Coroinha cadastrado a partir desta resposta. */
  coroinha: { id: string; fullName: string } | null
}

/** Resultado do botão "Cadastrar" de uma resposta. */
export type CoroinhaFromResponse = {
  coroinha: { id: string; fullName: string }
  /** false quando já existia um coroinha com o mesmo nome e nascimento: a resposta só foi ligada a ele. */
  created: boolean
  /** Nome da capela criada para este cadastro, quando a comunidade respondida ainda não existia. */
  chapelCreated: string | null
}

/** O que a página pública recebe para montar o formulário. */
export type PublicFormView = {
  title: string
  description: string | null
  parishName: string
  parishLogo: string | null
  fields: FormField[]
}

export type DashboardData = {
  parishName: string
  coroinhasActive: number
  upcomingCelebrations: CelebrationSummary[]
  pendingRoles: number
  attendancePending: number
  attendanceQueue: CelebrationSummary[]
  rafflesActive: number | null
  raffleReceived: string | null
  rafflePendingParticipants: number | null
  fundraisingBalance: string | null
  fundraisingParticipants: number | null
  upcomingMeetings: MeetingSummary[]
  attendanceChart: { label: string; present: number; absent: number }[]
  participationChart: { name: string; count: number }[]
}

/** Identidade da paróquia mostrada no menu, no login e nos formulários públicos. */
export type BrandView = {
  parishName: string
  /** Imagem em data URL (PNG, JPEG ou WebP), ou null quando não há logo. */
  parishLogo: string | null
}

export type SettingsView = {
  parishName: string
  parishLogo: string | null
  celebrationDurationMinutes: number
  balanceWindowDays: number
}

export type UserView = AuthUser & { createdAt: string }

export type AuditView = {
  id: string
  action: string
  entity: string
  entityId: string | null
  createdAt: string
  userName: string | null
}
