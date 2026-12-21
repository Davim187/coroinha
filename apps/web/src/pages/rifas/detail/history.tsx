import type { RaffleEventView } from '@coroinha/contracts'
import { EmptyState } from '@/components/states'
import { formatDateTime } from '@/lib/format'

/** Quem mudou o quê na rifa, do mais novo para o mais antigo. */
export function History({ events }: { events: RaffleEventView[] }) {
  if (!events.length) return <EmptyState compact title="Sem alterações registradas" />
  return (
    <ol className="panel overflow-hidden">
      {events.map((event) => (
        <li key={event.id} className="flex flex-col gap-0.5 border-b border-line px-5 py-3 last:border-0 sm:flex-row sm:items-baseline sm:gap-4">
          <p className="min-w-0 flex-1 text-[15px] text-ink-2">
            <span className="font-semibold text-ink">{event.subject}</span>: {event.action}
            {event.note ? ` (${event.note})` : ''}
          </p>
          <span className="tabular shrink-0 text-sm text-muted">
            {event.userName}, {formatDateTime(event.createdAt)}
          </span>
        </li>
      ))}
    </ol>
  )
}
