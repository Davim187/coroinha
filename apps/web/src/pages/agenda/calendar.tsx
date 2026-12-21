import { liturgicalDay, type MeetingSummary, type Paginated } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Can } from '@/components/access'
import { DateTile } from '@/components/date-tile'
import { PageHeader } from '@/components/layout'
import { liturgicalColorPhrase, liturgicalSwatch } from '@/components/liturgy'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { api, withQuery } from '@/lib/api'
import { currentMonth, monthLabel, relativeDay, shiftMonth, todayInput } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'
import { cn } from '@/lib/utils'

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export function AgendaPage() {
  const { values, set } = useSearchState({ month: currentMonth(), day: '' })
  const month = /^\d{4}-\d{2}$/.test(values.month) ? values.month : currentMonth()
  const query = useQuery({
    queryKey: ['meetings', 'month', month],
    queryFn: () => api<Paginated<MeetingSummary>>(withQuery('/api/meetings', { month, pageSize: 100 })),
    placeholderData: (previous) => previous,
  })
  const upcoming = useQuery({
    queryKey: ['meetings', 'upcoming'],
    queryFn: () => api<Paginated<MeetingSummary>>(withQuery('/api/meetings', { when: 'upcoming', pageSize: 5 })),
  })

  const [year, monthNumber] = month.split('-').map(Number) as [number, number]
  const offset = new Date(year, monthNumber - 1, 1).getDay()
  const days = new Date(year, monthNumber, 0).getDate()
  const cells = [...Array<null>(offset).fill(null), ...Array.from({ length: days }, (_, index) => index + 1)]
  while (cells.length % 7) cells.push(null)
  const meetings = query.data?.items ?? []
  const today = todayInput()
  const selected = values.day ? `${month}-${values.day.padStart(2, '0')}` : ''
  const visible = selected ? meetings.filter((item) => item.date === selected) : meetings

  return (
    <div>
      <PageHeader
        title="Agenda"
        description="Reuniões da coordenação: pauta, quem participa, decisões e presença dos coroinhas."
        actions={
          <Can permission="meetings.write">
            <Button asChild>
              <Link to="/agenda/nova">
                <Plus />
                Agendar reunião
              </Link>
            </Button>
          </Can>
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <section className="panel">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="font-display text-[22px] text-ink first-letter:uppercase">{monthLabel(month)}</h2>
            <div className="flex items-center gap-1">
              {month !== currentMonth() ? (
                <Button variant="ghost" size="sm" onClick={() => set({ month: currentMonth(), day: '' })}>
                  Hoje
                </Button>
              ) : null}
              <Button variant="outline" size="icon-sm" aria-label="Mês anterior" onClick={() => set({ month: shiftMonth(month, -1), day: '' })}>
                <ChevronLeft />
              </Button>
              <Button variant="outline" size="icon-sm" aria-label="Próximo mês" onClick={() => set({ month: shiftMonth(month, 1), day: '' })}>
                <ChevronRight />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-line">
            {WEEKDAYS.map((label) => (
              <span key={label} className="py-2 text-center text-sm font-semibold text-muted">
                {label}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((value, index) => {
              if (!value) return <div key={index} className="min-h-16 border-r border-b border-line bg-surface-2/50 last:border-r-0 sm:min-h-24 [&:nth-child(7n)]:border-r-0" />
              const iso = `${month}-${String(value).padStart(2, '0')}`
              const items = meetings.filter((item) => item.date === iso)
              const isSelected = iso === selected
              const liturgy = liturgicalDay(iso)
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => set({ day: isSelected ? '' : String(value) })}
                  aria-pressed={isSelected}
                  aria-label={`${value}, ${liturgy.title}, ${liturgicalColorPhrase[liturgy.color]}, ${items.length === 1 ? '1 reunião' : `${items.length} reuniões`}`}
                  title={`${liturgy.title}, ${liturgicalColorPhrase[liturgy.color]}`}
                  className={cn(
                    'relative flex min-h-16 flex-col items-start gap-1 border-r border-b border-line p-1.5 pt-2.5 text-left transition-colors hover:bg-surface-2 sm:min-h-24 [&:nth-child(7n)]:border-r-0',
                    isSelected && 'bg-brand-soft hover:bg-brand-soft',
                  )}
                >
                  <span aria-hidden className={cn('absolute inset-x-0 top-0 h-1', liturgicalSwatch[liturgy.color])} />
                  <span className={cn('tabular grid h-6 min-w-6 place-items-center rounded-mark px-1 text-[15px]', iso === today ? 'bg-brand font-bold text-brand-ink' : 'text-ink-2')}>{value}</span>
                  {liturgy.feast ? <span className="hidden text-[13px] leading-tight text-muted sm:line-clamp-2">{liturgy.title}</span> : null}
                  {items.slice(0, 2).map((item) => (
                    <span
                      key={item.id}
                      className={cn(
                        'hidden w-full truncate rounded-mark px-1.5 py-0.5 text-sm sm:block',
                        item.status === 'CANCELLED' ? 'bg-surface-2 text-muted line-through' : item.status === 'HELD' ? 'bg-success-soft text-success' : 'bg-brand text-brand-ink',
                      )}
                    >
                      {item.startTime} {item.title}
                    </span>
                  ))}
                  {items.length ? <span className="size-2 rounded-[2px] bg-link sm:hidden" /> : null}
                  {items.length > 2 ? <span className="hidden text-sm text-muted sm:block">+{items.length - 2}</span> : null}
                </button>
              )
            })}
          </div>
          <p className="px-4 py-3 text-sm text-muted">A faixa de cada dia mostra a cor litúrgica.</p>
        </section>

        <aside className="space-y-6">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-ink">{selected ? `Dia ${Number(values.day)}` : 'Neste mês'}</h2>
              {selected ? (
                <Button variant="ghost" size="sm" onClick={() => set({ day: '' })}>
                  Ver o mês
                </Button>
              ) : null}
            </div>
            <QueryBoundary
              query={query}
              isEmpty={visible.length === 0}
              empty={<EmptyState compact icon={CalendarDays} title={selected ? 'Nada marcado neste dia' : 'Nenhuma reunião neste mês'} />}
            >
              <ul className="space-y-2">
                {visible.map((item) => (
                  <MeetingItem key={item.id} item={item} />
                ))}
              </ul>
            </QueryBoundary>
          </div>
          {upcoming.data?.items.length ? (
            <div>
              <h2 className="mb-3 text-[19px] font-bold text-ink">Próximas</h2>
              <ul className="space-y-2">
                {upcoming.data.items.map((item) => (
                  <MeetingItem key={item.id} item={item} />
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

function MeetingItem({ item }: { item: MeetingSummary }) {
  return (
    <li>
      <Link to={`/agenda/${item.id}`} className="panel flex items-start gap-3 p-3 transition-colors hover:border-link/50">
        <DateTile date={item.date} />
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-snug font-semibold text-ink">{item.title}</span>
          <span className="mt-0.5 mb-1.5 block text-[15px] text-muted">
            {relativeDay(item.date)}, das {item.startTime} às {item.endTime}
          </span>
          <StatusBadge kind="meeting" value={item.status} />
        </span>
      </Link>
    </li>
  )
}
