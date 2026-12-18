import type { MeetingDetail } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Ban, CalendarClock, ClipboardCheck, FileDown, MapPin, MoreHorizontal, Pencil, Trash2, UserRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { MetaItem } from '@/components/data'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { Progress } from '@/components/ui/progress'
import { api, downloadFile } from '@/lib/api'
import { formatDateLong, relativeDay } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'

export function MeetingDetailPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['meeting', id], queryFn: () => api<MeetingDetail>(`/api/meetings/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Detail meeting={query.data} /> : null}
    </QueryBoundary>
  )
}

function TextBlock({ title, text, empty }: { title: string; text: string | null; empty: string }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="px-5 pb-5">
        {text ? <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink-2">{text}</p> : <p className="text-sm text-muted">{empty}</p>}
      </div>
    </Card>
  )
}

function Detail({ meeting }: { meeting: MeetingDetail }) {
  const can = useCan()
  const navigate = useNavigate()
  const canWrite = can('meetings.write')
  const cancelled = meeting.status === 'CANCELLED'
  const cancelConfirm = useConfirm()
  const removeConfirm = useConfirm()
  const invalidate = [['meeting', meeting.id], ['meetings'], ['dashboard']]
  const cancel = useAction(() => api(`/api/meetings/${meeting.id}/cancel`, json('POST')), { success: 'Reunião cancelada.', invalidate })
  const destroy = useAction(() => api(`/api/meetings/${meeting.id}`, json('DELETE')), {
    success: 'Reunião excluída.',
    invalidate: [['meetings'], ['dashboard']],
    onSuccess: () => navigate('/agenda', { replace: true }),
  })

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        back={{ to: '/agenda', label: 'Agenda' }}
        eyebrow={<span className="first-letter:uppercase">{formatDateLong(meeting.date)}</span>}
        title={meeting.title}
        meta={
          <>
            <StatusBadge kind="meeting" value={meeting.status} />
            <MetaItem icon={CalendarClock}>
              {meeting.startTime}–{meeting.endTime} · {relativeDay(meeting.date)}
            </MetaItem>
            {meeting.location ? <MetaItem icon={MapPin}>{meeting.location}</MetaItem> : null}
          </>
        }
        actions={
          <>
            {canWrite && !cancelled ? (
              <Button asChild variant={meeting.status === 'HELD' ? 'outline' : 'accent'}>
                <Link to={`/agenda/${meeting.id}/presenca`}>
                  <ClipboardCheck />
                  {meeting.attendanceCounted ? 'Ver presença' : 'Registrar presença'}
                </Link>
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Mais ações">
                  <MoreHorizontal />
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                {canWrite ? (
                  <DropdownItem asChild>
                    <Link to={`/agenda/${meeting.id}/editar`}>
                      <Pencil />
                      Editar reunião
                    </Link>
                  </DropdownItem>
                ) : null}
                <DropdownItem
                  icon={<FileDown />}
                  onSelect={() =>
                    downloadFile(`/api/meetings/${meeting.id}/report.pdf`, `reuniao-${meeting.date}.pdf`).catch((error) =>
                      toast.error(errorMessage(error, 'Não foi possível gerar o relatório.')),
                    )
                  }
                >
                  Relatório completo (PDF)
                </DropdownItem>
                {canWrite ? (
                  <>
                    <DropdownSeparator />
                    {!cancelled ? (
                      <DropdownItem icon={<Ban />} danger onSelect={cancelConfirm.ask}>
                        Cancelar reunião
                      </DropdownItem>
                    ) : null}
                    <DropdownItem icon={<Trash2 />} danger onSelect={removeConfirm.ask}>
                      Excluir
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-5">
          <TextBlock title="Pauta" text={meeting.agenda} empty="Nenhuma pauta registrada." />
          <TextBlock title="Decisões e encaminhamentos" text={meeting.decisions} empty="Registre aqui o que foi decidido, editando a reunião." />
          {meeting.notes ? <TextBlock title="Observações" text={meeting.notes} empty="" /> : null}
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Presença dos coroinhas" />
            <div className="px-5 pb-5">
              <p className="tabular text-sm text-ink">
                <span className="font-figure text-2xl">{meeting.attendanceCounted}</span>
                <span className="text-muted"> de {meeting.attendanceTotal} registrados</span>
              </p>
              <Progress className="mt-2" value={meeting.attendanceTotal ? (meeting.attendanceCounted / meeting.attendanceTotal) * 100 : 0} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Responsável" />
            <div className="flex items-center gap-3 px-5 pb-5">
              <Avatar name={meeting.organizer.name} className="size-8 text-xs" />
              <span className="text-sm text-ink">{meeting.organizer.name}</span>
            </div>
          </Card>
          <Card>
            <CardHeader title="Participantes" />
            <div className="px-5 pb-5">
              {meeting.participants.length ? (
                <ul className="space-y-2">
                  {meeting.participants.map((item) => (
                    <li key={item.id} className="flex items-center gap-2.5 text-sm text-ink">
                      <UserRound className="size-4 text-muted" />
                      {item.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Não informados.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={cancelConfirm.open}
        onOpenChange={cancelConfirm.setOpen}
        title="Cancelar esta reunião?"
        description="Ela continua na agenda, marcada como cancelada."
        confirmLabel="Cancelar reunião"
        danger
        pending={cancel.isPending}
        onConfirm={() => cancel.mutateAsync()}
      />
      <ConfirmDialog
        open={removeConfirm.open}
        onOpenChange={removeConfirm.setOpen}
        title="Excluir esta reunião?"
        description="Ela some da agenda junto com a presença registrada. Para manter o histórico, prefira cancelar."
        confirmLabel="Excluir"
        danger
        pending={destroy.isPending}
        onConfirm={() => destroy.mutateAsync()}
      />
    </div>
  )
}
