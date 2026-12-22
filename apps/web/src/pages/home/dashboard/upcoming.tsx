import type { CelebrationSummary, MeetingSummary } from '@coroinha/contracts'
import { Link } from 'react-router-dom'
import { ChapelTag } from '@/components/community'
import { DateTile } from '@/components/date-tile'
import { CelebrationDate } from '@/components/liturgy'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { relativeDay } from '@/lib/format'

const row = 'flex items-center gap-3.5 px-5 py-2.5 transition-colors hover:bg-surface-2'

export function UpcomingCelebrations({ items }: { items: CelebrationSummary[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Próximas celebrações"
        actions={
          <Button variant="link" className="h-auto p-0" asChild>
            <Link to="/escalas">Ver escalas</Link>
          </Button>
        }
      />
      {items.length ? (
        <ul className="pb-2.5">
          {items.map((item) => {
            const complete = item.filledRoles >= item.requiredRoles
            return (
              <li key={item.id}>
                <Link to={`/escalas/${item.id}`} className={row}>
                  <CelebrationDate date={item.date} time={item.time} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="line-clamp-2 text-base leading-snug font-semibold text-ink">{item.title}</span>
                      <ChapelTag chapel={item.chapel} />
                    </span>
                    <span className="block truncate text-[15px] text-muted">
                      {item.time}
                      {item.location ? `, ${item.location}` : ''}
                    </span>
                  </span>
                  <span className="w-20 shrink-0 text-right">
                    <span className={`tabular text-[15px] ${complete ? 'text-success' : 'text-ink-2'}`}>
                      {item.filledRoles} de {item.requiredRoles}
                    </span>
                    <Progress className="mt-1" value={item.requiredRoles ? (item.filledRoles / item.requiredRoles) * 100 : 0} tone={complete ? 'success' : 'brand'} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-5 pb-5 text-base text-muted">Nenhuma celebração marcada daqui para a frente.</p>
      )}
    </Card>
  )
}

export function UpcomingMeetings({ items }: { items: MeetingSummary[] }) {
  if (!items.length) return null
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Próximas reuniões"
        actions={
          <Button variant="link" className="h-auto p-0" asChild>
            <Link to="/agenda">Ver agenda</Link>
          </Button>
        }
      />
      <ul className="pb-2.5">
        {items.map((meeting) => (
          <li key={meeting.id}>
            <Link to={`/agenda/${meeting.id}`} className={row}>
              <DateTile date={meeting.date} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-base leading-snug font-semibold text-ink">{meeting.title}</span>
                <span className="block truncate text-[15px] text-muted">
                  {relativeDay(meeting.date)}, das {meeting.startTime} às {meeting.endTime}
                </span>
              </span>
              <StatusBadge kind="meeting" value={meeting.status} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
