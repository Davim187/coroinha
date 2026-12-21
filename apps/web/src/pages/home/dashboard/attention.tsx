import type { DashboardData } from '@coroinha/contracts'
import { CalendarClock, ChevronRight, ClipboardCheck, Ticket } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CelebrationDate } from '@/components/liturgy'
import { Card, CardHeader } from '@/components/ui/card'
import { formatDateShort, plural, relativeDay } from '@/lib/format'

function Item({ to, leading, title, detail }: { to: string; leading: ReactNode; title: ReactNode; detail: ReactNode }) {
  return (
    <li className="border-t border-line first:border-0">
      <Link to={to} className="group flex items-center gap-3.5 px-5 py-3 transition-colors hover:bg-surface-2">
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-ink">{title}</span>
          <span className="block text-[15px] text-muted">{detail}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  )
}

function IconTile({ icon: Icon }: { icon: typeof Ticket }) {
  return (
    <span className="grid h-14 w-[52px] shrink-0 place-items-center rounded-tile bg-surface-2 text-link">
      <Icon className="size-6" strokeWidth={1.75} />
    </span>
  )
}

/** Pendências em ordem de urgência: vagas nas próximas missas, presenças, rifa e reuniões de hoje e amanhã. */
export function Attention({ data }: { data: DashboardData }) {
  const gaps = data.upcomingCelebrations.filter((item) => item.filledRoles < item.requiredRoles).slice(0, 3)
  const items = [
    ...gaps.map((item) => (
      <Item
        key={`gap-${item.id}`}
        to={`/escalas/${item.id}`}
        leading={<CelebrationDate date={item.date} time={item.time} />}
        title={item.title}
        detail={`${plural(item.requiredRoles - item.filledRoles, 'função sem nome', 'funções sem nome')}, ${relativeDay(item.date)} às ${item.time}`}
      />
    )),
    ...data.attendanceQueue.slice(0, 3).map((item) => (
      <Item
        key={`attendance-${item.id}`}
        to={`/escalas/${item.id}/presenca`}
        leading={<IconTile icon={ClipboardCheck} />}
        title={`Registrar presença: ${item.title}`}
        detail={`${formatDateShort(item.date)}, ${relativeDay(item.date)}`}
      />
    )),
    ...(data.rafflePendingParticipants
      ? [
          <Item
            key="raffle"
            to="/rifas?status=ACTIVE"
            leading={<IconTile icon={Ticket} />}
            title={`${plural(data.rafflePendingParticipants, 'coroinha ainda não prestou', 'coroinhas ainda não prestaram')} contas da rifa`}
            detail="A planilha da rifa mostra quem falta e quais cartelas."
          />,
        ]
      : []),
    ...data.upcomingMeetings
      .filter((item) => item.soon)
      .map((meeting) => (
        <Item
          key={`meeting-${meeting.id}`}
          to={`/agenda/${meeting.id}`}
          leading={<IconTile icon={CalendarClock} />}
          title={meeting.title}
          detail={`Reunião ${relativeDay(meeting.date)}, das ${meeting.startTime} às ${meeting.endTime}${meeting.location ? `, ${meeting.location}` : ''}`}
        />
      )),
  ]

  return (
    <Card className="overflow-hidden">
      <CardHeader title="Precisa da sua atenção" />
      {items.length ? <ul>{items}</ul> : <p className="px-5 pb-5 text-base text-muted">Nada pendente. As próximas escalas estão completas e as presenças em dia.</p>}
    </Card>
  )
}
