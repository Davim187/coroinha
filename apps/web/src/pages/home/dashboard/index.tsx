import type { DashboardData } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Plus, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Can, useCan } from '@/components/access'
import { CommunityFilter } from '@/components/community'
import { PageHeader } from '@/components/layout'
import { YearRibbon } from '@/components/liturgy'
import { EmptyState, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth'
import { api, withQuery } from '@/lib/api'
import { formatDateLong, todayInput } from '@/lib/format'
import { useSearchState } from '@/lib/use-search-state'
import { Attention } from './attention'
import { Birthdays } from './birthdays'
import { Charts } from './charts'
import { NextCelebration } from './next-celebration'
import { Today } from './today'
import { UpcomingCelebrations, UpcomingMeetings } from './upcoming'

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

const columns = 'grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.35fr_1fr]'

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-56 rounded-card" />
      <div className={columns}>
        <Skeleton className="h-72 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const can = useCan()
  const { values, set } = useSearchState({ community: '' })
  const community = values.community
  const query = useQuery({
    queryKey: ['dashboard', community],
    queryFn: () => api<DashboardData>(withQuery('/api/dashboard', { community })),
    placeholderData: (previous) => previous,
  })
  const data = query.data
  const today = todayInput()
  const next = data?.upcomingCelebrations[0]

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.name.split(' ')[0] ?? ''}`}
        date={formatDateLong(today)}
        actions={
          <Can permission="scales.write">
            <Button asChild>
              <Link to="/escalas/nova">
                <Plus />
                Nova celebração
              </Link>
            </Button>
          </Can>
        }
      />
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-8">
        <YearRibbon date={today} className="min-w-0 flex-1" />
        <CommunityFilter value={community} onChange={(next) => set({ community: next })} className="lg:w-64" />
      </div>

      <QueryBoundary query={query} skeleton={<DashboardSkeleton />}>
        {data ? (
          data.coroinhasActive === 0 && !community && can('coroinhas.write') ? (
            <EmptyState
              icon={UsersRound}
              title="Comece pelos coroinhas"
              description="Cadastre quem serve na pastoral. Depois disso, as escalas, as presenças e as rifas passam a funcionar."
              action={
                <Button asChild>
                  <Link to="/coroinhas/novo">Cadastrar o primeiro coroinha</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {next ? <NextCelebration item={next} /> : null}
              <div className={columns}>
                <div className="grid grid-cols-1 gap-5">
                  <Attention data={data} />
                  {can('scales.read') ? <UpcomingCelebrations items={data.upcomingCelebrations} /> : null}
                </div>
                <div className="grid grid-cols-1 gap-5">
                  <Today data={data} community={community} />
                  {can('coroinhas.read') ? <Birthdays /> : null}
                  <UpcomingMeetings items={data.upcomingMeetings} />
                </div>
              </div>
              {can('scales.read') ? <Charts data={data} /> : null}
            </div>
          )
        ) : null}
      </QueryBoundary>
    </div>
  )
}
