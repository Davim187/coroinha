import type { MeetingAttendanceView } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCan } from '@/components/access'
import { AttendanceSheet, type AttendanceRow } from '@/components/attendance-sheet'
import { PageHeader } from '@/components/layout'
import { EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { api } from '@/lib/api'
import { formatDateLong } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

export function MeetingAttendancePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const can = useCan()
  const query = useQuery({ queryKey: ['meeting-attendance', id], queryFn: () => api<MeetingAttendanceView>(`/api/meetings/${id}/attendance`) })
  const rows = useMemo<AttendanceRow[]>(
    () => (query.data?.items ?? []).map((item) => ({ id: item.coroinhaId, name: item.coroinhaName, status: item.status, notes: item.notes })),
    [query.data],
  )
  const save = useAction(
    (items: AttendanceRow[]) =>
      api(`/api/meetings/${id}/attendance`, json('PUT', { markHeld: true, items: items.map((item) => ({ coroinhaId: item.id, status: item.status, notes: item.notes })) })),
    {
      success: 'Presença registrada. A reunião foi marcada como realizada.',
      invalidate: [['meeting-attendance', id], ['meeting', id], ['meetings'], ['dashboard']],
      onSuccess: () => navigate(`/agenda/${id}`),
    },
  )
  const cancelled = query.data?.status === 'CANCELLED'
  return (
    <div>
      <PageHeader
        back={{ to: `/agenda/${id}`, label: 'Voltar à reunião' }}
        eyebrow={query.data ? <span className="first-letter:uppercase">{formatDateLong(query.data.date)}</span> : 'Presença'}
        title={query.data ? `Presença · ${query.data.title}` : 'Presença'}
        description="Todos os coroinhas ativos aparecem aqui. Marque a situação de cada um."
      />
      <QueryBoundary
        query={query}
        skeleton={<ListSkeleton rows={10} />}
        isEmpty={cancelled || rows.length === 0}
        empty={<EmptyState title={cancelled ? 'Reunião cancelada' : 'Nenhum coroinha ativo'} description={cancelled ? 'Não há presença para registrar.' : 'Cadastre ou reative coroinhas primeiro.'} />}
      >
        <AttendanceSheet rows={rows} readOnly={!can('meetings.write')} saving={save.isPending} onSave={(items) => save.mutate(items)} />
      </QueryBoundary>
    </div>
  )
}
