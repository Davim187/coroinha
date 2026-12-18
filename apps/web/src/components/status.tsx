import {
  ATTENDANCE_LABELS,
  BOOK_STATUS_LABELS,
  FORM_STATUS_LABELS,
  FUNDRAISING_STATUS_LABELS,
  MEETING_STATUS_LABELS,
  RAFFLE_STATUS_LABELS,
  SCALE_STATUS_LABELS,
} from '@coroinha/contracts'
import { Badge, type Tone } from './ui/badge'

const catalog = {
  scale: { labels: SCALE_STATUS_LABELS, tones: { DRAFT: 'warning', PUBLISHED: 'brand', COMPLETED: 'success' } },
  raffle: { labels: RAFFLE_STATUS_LABELS, tones: { DRAFT: 'neutral', ACTIVE: 'brand', CLOSED: 'neutral' } },
  book: { labels: BOOK_STATUS_LABELS, tones: { EMPTY: 'neutral', PENDING: 'warning', READY: 'accent', DELIVERED: 'success' } },
  fundraising: { labels: FUNDRAISING_STATUS_LABELS, tones: { ONGOING: 'brand', CLOSED: 'neutral' } },
  form: { labels: FORM_STATUS_LABELS, tones: { DRAFT: 'warning', OPEN: 'success', CLOSED: 'neutral' } },
  meeting: { labels: MEETING_STATUS_LABELS, tones: { SCHEDULED: 'brand', HELD: 'success', CANCELLED: 'danger' } },
  attendance: { labels: ATTENDANCE_LABELS, tones: { PRESENT: 'success', ABSENT: 'danger', LATE: 'warning', JUSTIFIED: 'accent' } },
  account: { labels: { ACTIVE: 'Ativa', INACTIVE: 'Inativa' }, tones: { ACTIVE: 'success', INACTIVE: 'neutral' } },
  person: { labels: { ACTIVE: 'Ativo', INACTIVE: 'Inativo' }, tones: { ACTIVE: 'success', INACTIVE: 'neutral' } },
} as const satisfies Record<string, { labels: Record<string, string>; tones: Record<string, Tone> }>

type Kind = keyof typeof catalog

export function statusLabel<K extends Kind>(kind: K, value: keyof (typeof catalog)[K]['labels']) {
  return (catalog[kind].labels as Record<string, string>)[value as string] ?? String(value)
}

export function StatusBadge<K extends Kind>({ kind, value }: { kind: K; value: keyof (typeof catalog)[K]['labels'] & string }) {
  const entry = catalog[kind] as { labels: Record<string, string>; tones: Record<string, Tone> }
  return (
    <Badge tone={entry.tones[value] ?? 'neutral'} dot>
      {entry.labels[value] ?? value}
    </Badge>
  )
}
