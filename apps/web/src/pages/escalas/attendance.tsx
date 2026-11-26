import { ROLE_LABELS, type AttendanceStatus, type CelebrationDetail, type LiturgicalRole, type ScaleStatus } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCan } from '@/components/access'
import { AttendanceSheet, type AttendanceRow } from '@/components/attendance-sheet'
import { PageHeader } from '@/components/layout'
import { EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { formatDateLong } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type Item = { assignmentId: string; role: LiturgicalRole; coroinhaName: string; status: AttendanceStatus | null; notes: string | null }

export function AttendancePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const can = useCan()
  const celebration = useQuery({ queryKey: ['celebration', id], queryFn: () => api<CelebrationDetail>(`/api/celebrations/${id}`) })
  const query = useQuery({
    queryKey: ['attendance', id],
    queryFn: () => api<{ status: ScaleStatus; items: Item[] }>(`/api/celebrations/${id}/attendance`),
  })
  const rows = useMemo<AttendanceRow[]>(
    () =>
      (query.data?.items ?? []).map((item) => ({
        id: item.assignmentId,
        name: item.coroinhaName,
        detail: ROLE_LABELS[item.role],
        status: item.status,
        notes: item.notes,
      })),
    [query.data],
  )
  const save = useAction(
    (items: AttendanceRow[]) =>
      api(`/api/celebrations/${id}/attendance`, json('PUT', { items: items.map((item) => ({ assignmentId: item.id, status: item.status, notes: item.notes })) })),
    {
      success: 'Presença registrada.',
      invalidate: [['attendance', id], ['celebration', id], ['celebrations'], ['dashboard']],
      onSuccess: () => navigate(`/escalas/${id}`),
    },
  )
  const draft = query.data?.status === 'DRAFT'

  return (
    <div>
      <PageHeader
        back={{ to: `/escalas/${id}`, label: 'Voltar à escala' }}
        eyebrow={celebration.data ? <span className="first-letter:uppercase">{formatDateLong(celebration.data.date)}</span> : 'Presença'}
        title={celebration.data ? `Presença · ${celebration.data.title}` : 'Presença'}
        description="Marque cada coroinha escalado. Nada é marcado automaticamente."
      />
      <QueryBoundary
        query={query}
        skeleton={<ListSkeleton rows={8} />}
        isEmpty={draft || rows.length === 0}
        empty={
          <EmptyState
            title={draft ? 'Publique a escala primeiro' : 'Ninguém escalado'}
            description={draft ? 'A presença só pode ser registrada depois que a escala é publicada.' : 'Preencha as funções da escala antes de registrar a presença.'}
            action={
              <Button asChild variant="outline">
                <Link to={`/escalas/${id}`}>Ir para a escala</Link>
              </Button>
            }
          />
        }
      >
        <AttendanceSheet rows={rows} readOnly={!can('attendance.write')} saving={save.isPending} onSave={(items) => save.mutate(items)} />
      </QueryBoundary>
    </div>
  )
}
