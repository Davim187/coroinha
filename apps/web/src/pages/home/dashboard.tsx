import type { CelebrationSummary, DashboardData } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  HandCoins,
  ListTodo,
  Plus,
  Ticket,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Can, useCan } from '@/components/access'
import { DateTile } from '@/components/date-tile'
import { Stat } from '@/components/data'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { useAuth } from '@/features/auth'
import { api } from '@/lib/api'
import { formatDateLong, formatDateShort, formatMoney, plural, relativeDay, todayInput } from '@/lib/format'

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

function AttentionItem({ icon: Icon, to, title, detail, tone = 'warning' }: { icon: LucideIcon; to: string; title: ReactNode; detail: ReactNode; tone?: 'warning' | 'neutral' }) {
  return (
    <li>
      <Link to={to} className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-surface-2">
        <span className={`grid size-10 shrink-0 place-items-center rounded-full ${tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-surface-2 text-ink-2'}`}>
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{title}</span>
          <span className="block truncate text-[13px] text-muted">{detail}</span>
        </span>
        <ArrowRight className="size-4 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
      </Link>
    </li>
  )
}

function Attention({ data }: { data: DashboardData }) {
  const upcomingGaps = data.upcomingCelebrations.filter((item) => item.filledRoles < item.requiredRoles)
  const items: ReactNode[] = []
  for (const item of upcomingGaps.slice(0, 3)) {
    items.push(
      <AttentionItem
        key={`gap-${item.id}`}
        icon={ListTodo}
        to={`/escalas/${item.id}`}
        title={`${item.title} · faltam ${item.requiredRoles - item.filledRoles} de ${item.requiredRoles} funções`}
        detail={`${formatDateShort(item.date)} às ${item.time} — ${relativeDay(item.date)}`}
      />,
    )
  }
  for (const item of data.attendanceQueue.slice(0, 3)) {
    items.push(
      <AttentionItem
        key={`att-${item.id}`}
        icon={ClipboardCheck}
        to={`/escalas/${item.id}/presenca`}
        title={`Registrar presença · ${item.title}`}
        detail={`${formatDateShort(item.date)} — ${relativeDay(item.date)}`}
      />,
    )
  }
  if (data.rafflePendingParticipants) {
    items.push(
      <AttentionItem
        key="raffle"
        icon={Ticket}
        to="/rifas?status=ACTIVE"
        title={`${plural(data.rafflePendingParticipants, 'coroinha ainda não prestou', 'coroinhas ainda não prestaram')} contas da rifa`}
        detail="Veja na planilha da rifa quem falta e quais cartelas."
        tone="neutral"
      />,
    )
  }
  for (const meeting of data.upcomingMeetings.filter((item) => item.soon)) {
    items.push(
      <AttentionItem
        key={`meet-${meeting.id}`}
        icon={CalendarClock}
        to={`/agenda/${meeting.id}`}
        title={`Reunião ${relativeDay(meeting.date)} · ${meeting.title}`}
        detail={`${meeting.startTime}–${meeting.endTime}${meeting.location ? ` · ${meeting.location}` : ''}`}
        tone="neutral"
      />,
    )
  }

  return (
    <Card>
      <CardHeader
        title="Precisa da sua atenção"
        description={items.length ? 'O que está pendente agora, em ordem de urgência.' : undefined}
      />
      {items.length ? (
        <ul className="px-2 pb-2">{items}</ul>
      ) : (
        <p className="px-5 pb-5 text-sm text-muted">Nada pendente. As escalas próximas estão completas e as presenças em dia.</p>
      )}
    </Card>
  )
}

function CelebrationRow({ item }: { item: CelebrationSummary }) {
  const complete = item.filledRoles >= item.requiredRoles
  return (
    <li>
      <Link to={`/escalas/${item.id}`} className="flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition hover:bg-surface-2">
        <DateTile date={item.date} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
          <span className="block truncate text-[13px] text-muted">
            {item.time}
            {item.location ? ` · ${item.location}` : ''}
          </span>
        </span>
        <span className="hidden w-28 sm:block">
          <span className={`tabular block text-right text-xs ${complete ? 'text-success' : 'text-muted'}`}>
            {item.filledRoles}/{item.requiredRoles} funções
          </span>
          <Progress className="mt-1.5" value={item.requiredRoles ? (item.filledRoles / item.requiredRoles) * 100 : 0} tone={complete ? 'success' : 'accent'} />
        </span>
      </Link>
    </li>
  )
}

const chartTooltip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 14, fontSize: 13, color: 'var(--ink)' },
  cursor: { fill: 'var(--surface-2)' },
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-[120px] rounded-card" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const can = useCan()
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => api<DashboardData>('/api/dashboard') })
  const data = query.data
  const firstName = user?.name.split(' ')[0] ?? ''

  return (
    <div>
      <header className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-ink sm:text-[32px]">
            {greeting()}, {firstName}
          </h1>
          <p className="mt-1.5 text-[15px] font-semibold text-accent-strong first-letter:uppercase">{formatDateLong(todayInput())}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Can permission="coroinhas.write">
            <Button variant="outline" asChild>
              <Link to="/coroinhas/novo">
                <UsersRound />
                Cadastrar coroinha
              </Link>
            </Button>
          </Can>
          <Can permission="scales.write">
            <Button asChild>
              <Link to="/escalas/nova">
                <Plus />
                Nova celebração
              </Link>
            </Button>
          </Can>
        </div>
      </header>

      <QueryBoundary query={query} skeleton={<DashboardSkeleton />}>
        {data ? (
          data.coroinhasActive === 0 && can('coroinhas.write') ? (
            <EmptyState
              icon={UsersRound}
              title="Comece pelos coroinhas"
              description="Cadastre quem serve na pastoral. Depois disso, as escalas, presenças e rifas passam a funcionar."
              action={
                <Button asChild>
                  <Link to="/coroinhas/novo">Cadastrar o primeiro coroinha</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5">
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Stat to="/coroinhas" icon={UsersRound} label="Coroinhas ativos" value={data.coroinhasActive} />
                {can('scales.read') ? (
                  <Stat
                    to="/escalas?pending=1"
                    icon={ListTodo}
                    label="Funções a preencher"
                    value={data.pendingRoles}
                    tone={data.pendingRoles ? 'warning' : undefined}
                    hint="nas próximas celebrações"
                  />
                ) : null}
                {can('scales.read') ? (
                  <Stat
                    to="/escalas?when=past"
                    icon={ClipboardCheck}
                    label="Presenças a registrar"
                    value={data.attendancePending}
                    tone={data.attendancePending ? 'warning' : undefined}
                    hint={data.attendancePending ? 'celebrações já realizadas' : 'tudo registrado'}
                  />
                ) : null}
                {data.fundraisingBalance !== null ? (
                  <Stat
                    to="/arrecadacoes?status=ONGOING"
                    icon={HandCoins}
                    label="Saldo das arrecadações"
                    value={formatMoney(data.fundraisingBalance)}
                    hint={`${plural(data.fundraisingParticipants ?? 0, 'coroinha participa', 'coroinhas participam')}`}
                  />
                ) : data.rafflesActive !== null ? (
                  <Stat
                    to="/rifas?status=ACTIVE"
                    icon={Ticket}
                    label="Recebido nas rifas"
                    value={formatMoney(data.raffleReceived)}
                    hint={plural(data.rafflesActive, 'rifa em andamento', 'rifas em andamento')}
                  />
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_1fr]">
                <Attention data={data} />
                {can('scales.read') ? (
                  <Card>
                    <CardHeader
                      title="Próximas celebrações"
                      actions={
                        <Button variant="ghost" size="sm" asChild>
                          <Link to="/escalas">
                            Ver todas <ArrowRight />
                          </Link>
                        </Button>
                      }
                    />
                    {data.upcomingCelebrations.length ? (
                      <ul className="px-2 pb-2">
                        {data.upcomingCelebrations.map((item) => (
                          <CelebrationRow key={item.id} item={item} />
                        ))}
                      </ul>
                    ) : (
                      <p className="px-5 pb-5 text-sm text-muted">Nenhuma celebração marcada daqui para frente.</p>
                    )}
                  </Card>
                ) : null}
              </div>

              {can('scales.read') && (data.attendanceChart.length || data.participationChart.length) ? (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                  <Card>
                    <CardHeader title="Presença nas últimas celebrações" description="Presentes (inclui atrasos) e ausências (inclui justificadas)." />
                    <div className="h-64 px-3 pb-4">
                      {data.attendanceChart.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data.attendanceChart} barGap={2}>
                            <CartesianGrid stroke="var(--line)" vertical={false} />
                            <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} width={28} />
                            <Tooltip {...chartTooltip} />
                            <Bar dataKey="present" name="Presentes" fill="var(--brand)" radius={[6, 6, 0, 0]} maxBarSize={22} />
                            <Bar dataKey="absent" name="Ausências" fill="var(--accent)" radius={[6, 6, 0, 0]} maxBarSize={22} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <p className="px-2 text-sm text-muted">As presenças registradas aparecerão aqui.</p>
                      )}
                    </div>
                  </Card>
                  <Card>
                    <CardHeader title="Quem mais serviu" description="Funções assumidas na janela de equilíbrio das escalas." />
                    <div className="h-64 px-3 pb-4">
                      {data.participationChart.length ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data.participationChart} layout="vertical" margin={{ left: 8 }}>
                            <CartesianGrid stroke="var(--line)" horizontal={false} />
                            <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                            <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12, fill: 'var(--ink-2)' }} axisLine={false} tickLine={false} />
                            <Tooltip {...chartTooltip} />
                            <Bar dataKey="count" name="Funções" fill="var(--brand)" radius={[0, 6, 6, 0]} maxBarSize={16} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <p className="px-2 text-sm text-muted">A distribuição das escalas recentes aparecerá aqui.</p>
                      )}
                    </div>
                  </Card>
                </div>
              ) : null}

              {data.upcomingMeetings.length ? (
                <Card>
                  <CardHeader
                    title="Próximas reuniões"
                    actions={
                      <Button variant="ghost" size="sm" asChild>
                        <Link to="/agenda">
                          Agenda <ArrowRight />
                        </Link>
                      </Button>
                    }
                  />
                  <ul className="grid grid-cols-1 gap-1 px-2 pb-2 md:grid-cols-2">
                    {data.upcomingMeetings.map((meeting) => (
                      <li key={meeting.id}>
                        <Link to={`/agenda/${meeting.id}`} className="flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition hover:bg-surface-2">
                          <DateTile date={meeting.date} muted />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">{meeting.title}</span>
                            <span className="block truncate text-[13px] text-muted">
                              {meeting.startTime}–{meeting.endTime} · {relativeDay(meeting.date)}
                            </span>
                          </span>
                          <StatusBadge kind="meeting" value={meeting.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </div>
          )
        ) : null}
      </QueryBoundary>
    </div>
  )
}
