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

export const PERMISSIONS = [
  'coroinhas.read',
  'coroinhas.write',
  'scales.read',
  'scales.write',
  'scales.override',
  'attendance.write',
  'raffles.read',
  'raffles.write',
  'fundraising.read',
  'fundraising.write',
  'meetings.read',
  'meetings.write',
  'forms.read',
  'forms.write',
  'reports.read',
  'users.manage',
  'settings.manage',
] as const
export type Permission = (typeof PERMISSIONS)[number]

export const PERMISSION_LABELS: Record<Permission, string> = {
  'coroinhas.read': 'Consultar coroinhas',
  'coroinhas.write': 'Cadastrar e editar coroinhas',
  'scales.read': 'Consultar escalas',
  'scales.write': 'Montar e publicar escalas',
  'scales.override': 'Permitir o mesmo coroinha em duas funções, com justificativa',
  'attendance.write': 'Registrar presenças',
  'raffles.read': 'Consultar rifas',
  'raffles.write': 'Gerenciar rifas e blocos',
  'fundraising.read': 'Consultar arrecadações',
  'fundraising.write': 'Registrar arrecadações e lançamentos',
  'meetings.read': 'Consultar a agenda',
  'meetings.write': 'Organizar reuniões',
  'forms.read': 'Consultar formulários e respostas',
  'forms.write': 'Criar formulários e gerenciar respostas',
  'reports.read': 'Consultar e exportar relatórios',
  'users.manage': 'Gerenciar usuários e permissões',
  'settings.manage': 'Alterar configurações gerais',
}

export const DEFAULT_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: [...PERMISSIONS],
  COORDINATOR: PERMISSIONS.filter(
    (permission) => permission !== 'users.manage' && permission !== 'settings.manage',
  ),
  SECRETARY: [
    'coroinhas.read',
    'coroinhas.write',
    'scales.read',
    'scales.write',
    'attendance.write',
    'meetings.read',
    'meetings.write',
    'forms.read',
    'forms.write',
    'reports.read',
  ],
}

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

export type CoroinhaSummary = {
  id: string
  fullName: string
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
  overrideReason: string | null
  warnings: string[]
  attendance: AttendanceStatus | null
}

export type CelebrationSummary = {
  id: string
  title: string
  date: string
  time: string
  location: string | null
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

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value)
}

export function hasPermission(
  role: UserRole,
  permissions: readonly string[],
  permission: Permission,
): boolean {
  if (role === 'ADMIN') return true
  return permissions.includes(permission)
}

export function effectivePermissions(role: UserRole, permissions: readonly string[]): Permission[] {
  if (role === 'ADMIN') return [...PERMISSIONS]
  return permissions.filter(isPermission)
}

const DASHES = /[\u2012-\u2015\u2212-]/

/**
 * Lê faixas de cartelas escritas à mão: "0741–0744", "0860, 0721–0723",
 * "0852–0855/0792–0795", "0768-0771", "0860". Devolve as faixas na ordem digitada,
 * ou uma mensagem de erro.
 */
export function parseRanges(text: string): { ranges: RaffleRangeView[]; error: string | null } {
  const parts = text
    .split(/[,;/]|\s+e\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
  const ranges: RaffleRangeView[] = []
  for (const part of parts) {
    const [left, right, ...rest] = part.split(DASHES).map((piece) => piece.trim())
    if (rest.length || !left || !/^\d+$/.test(left) || (right !== undefined && !/^\d+$/.test(right))) {
      return { ranges: [], error: `Não entendi "${part}". Use, por exemplo, 0741–0744 ou 0860.` }
    }
    const start = Number(left)
    const end = right === undefined ? start : Number(right)
    if (start < 1 || end < start) return { ranges: [], error: `A faixa "${part}" está invertida ou começa em zero.` }
    ranges.push({ start, end })
  }
  return { ranges, error: null }
}

export function rangeSize(range: RaffleRangeView) {
  return range.end - range.start + 1
}

/** Faixas no formato da planilha, com 4 dígitos: "0741–0744, 0860". */
export function formatRanges(ranges: RaffleRangeView[], digits = 4) {
  const pad = (value: number) => String(value).padStart(digits, '0')
  return ranges.map((range) => (range.start === range.end ? pad(range.start) : `${pad(range.start)}–${pad(range.end)}`)).join(', ')
}

/** Número do bloco físico de uma cartela (bloco 37 = cartelas 721 a 740 com blocos de 20). */
export function bookOf(number: number, blockSize: number) {
  return Math.ceil(number / blockSize)
}

/** Lê "37-43, 63-65" ou "37, 38" como números de bloco, em ordem. */
export function parseBookNumbers(text: string): { numbers: number[]; error: string | null } {
  const numbers = new Set<number>()
  for (const part of text.split(/[,;\s]+/).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:[-\u2013](\d+))?$/)
    if (!match) return { numbers: [], error: `Não entendi "${part}". Use, por exemplo, 37-43, 63.` }
    const start = Number(match[1])
    const end = match[2] ? Number(match[2]) : start
    if (start < 1 || end < start || end - start > 200) return { numbers: [], error: `Intervalo inválido: "${part}".` }
    for (let value = start; value <= end; value += 1) numbers.add(value)
  }
  return { numbers: [...numbers].sort((left, right) => left - right), error: null }
}
