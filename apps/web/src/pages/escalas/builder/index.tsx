import { communityName, ROLE_GROUPS, type CelebrationDetail, type LiturgicalRole, type ScaleProposal } from '@coroinha/contracts'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, ClipboardCheck, Lock, MapPin, MessageCircle, Send, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ChapelTag, useChapels } from '@/components/community'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { MetaItem } from '@/components/data'
import { PageHeader } from '@/components/layout'
import { LiturgyTag } from '@/components/liturgy'
import { SaveBar } from '@/components/save-bar'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { formatDateLong, relativeDay } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'
import { ActionsMenu } from './actions-menu'
import { DuplicateDialog } from './duplicate-dialog'
import { ProgressPanel } from './progress-panel'
import { RoleCard } from './role-card'
import { ShareDialog } from './share-dialog'
import { repeatedPeople, sameSlots, slotsFrom, type Slot, type Slots } from './slots'
import { SuggestionDialog } from './suggestion-dialog'

export function ScaleBuilderPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['celebration', id], queryFn: () => api<CelebrationDetail>(`/api/celebrations/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Builder key={query.data.id} celebration={query.data} /> : null}
    </QueryBoundary>
  )
}

function Builder({ celebration }: { celebration: CelebrationDetail }) {
  const can = useCan()
  const hasChapels = Boolean(useChapels().data?.length)
  const client = useQueryClient()
  const navigate = useNavigate()
  const canWrite = can('scales.write')
  const locked = celebration.status === 'COMPLETED'
  const editable = canWrite && !locked
  const saved = useMemo(() => slotsFrom(celebration), [celebration])
  const [slots, setSlots] = useState<Slots>(saved)
  const [proposals, setProposals] = useState<ScaleProposal[] | null>(null)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const remove = useConfirm()

  useEffect(() => setSlots(saved), [saved])

  const enabled = celebration.roles.filter((role) => role.enabled).map((role) => role.role)
  const filled = enabled.filter((role) => slots[role]).length
  const dirty = !sameSlots(slots, saved)
  const payload = enabled.flatMap((role) => {
    const slot = slots[role]
    return slot ? [{ role, coroinhaId: slot.coroinhaId, overrideReason: slot.overrideReason || null }] : []
  })
  const repeated = repeatedPeople(payload.map((item) => item.coroinhaId))

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)

  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['celebration', celebration.id] }),
      client.invalidateQueries({ queryKey: ['celebrations'] }),
      client.invalidateQueries({ queryKey: ['dashboard'] }),
    ])

  async function persist() {
    if (!dirty) return
    await api(`/api/celebrations/${celebration.id}/assignments`, json('PUT', { assignments: payload }))
  }

  const save = useAction(persist, { success: 'Escala salva.', onSuccess: refresh })
  const publish = useAction(
    async () => {
      await persist()
      await api(`/api/celebrations/${celebration.id}/publish`, json('POST'))
    },
    { success: 'Escala publicada.', onSuccess: refresh },
  )
  const transition = useAction((action: 'complete' | 'reopen') => api(`/api/celebrations/${celebration.id}/${action}`, json('POST')), {
    success: 'Situação da escala atualizada.',
    onSuccess: refresh,
  })
  const toggleRole = useAction(
    (role: LiturgicalRole) => {
      const roles = Object.fromEntries(celebration.roles.map((item) => [item.role, item.role === role ? !item.enabled : item.enabled]))
      return api(`/api/celebrations/${celebration.id}/roles`, json('PATCH', { roles }))
    },
    { onSuccess: refresh },
  )
  // Vai com os nomes que estão na tela, salvos ou não.
  const suggest = useAction(
    () => api<{ proposals: ScaleProposal[] }>(`/api/celebrations/${celebration.id}/suggestions`, json('POST', { assignments: payload })),
    { onSuccess: (result) => setProposals(result.proposals) },
  )
  const destroy = useAction(() => api(`/api/celebrations/${celebration.id}`, json('DELETE')), {
    success: 'Escala excluída.',
    invalidate: [['celebrations'], ['dashboard']],
    onSuccess: () => navigate('/escalas', { replace: true }),
  })

  function setSlot(role: LiturgicalRole, value: Slot) {
    setSlots((current) => ({ ...current, [role]: value }))
  }

  function share() {
    if (dirty) toast.message('Salve a escala antes de enviar, para o texto sair com os nomes novos.')
    else setShareOpen(true)
  }

  const primary = !canWrite ? null : celebration.status === 'DRAFT' ? (
    <Button onClick={() => publish.mutate()} loading={publish.isPending} disabled={filled === 0}>
      {publish.isPending ? null : <Send />}
      Publicar escala
    </Button>
  ) : can('attendance.write') ? (
    <Button asChild variant={locked ? 'outline' : 'default'}>
      <Link to={`/escalas/${celebration.id}/presenca`}>
        <ClipboardCheck />
        {celebration.assignments.some((item) => item.attendance) ? 'Ver presença' : 'Registrar presença'}
      </Link>
    </Button>
  ) : null

  return (
    <div className={dirty ? 'pb-20' : undefined}>
      <PageHeader
        back={{ to: '/escalas', label: 'Escalas' }}
        date={`${formatDateLong(celebration.date)}, ${relativeDay(celebration.date)}`}
        title={celebration.title}
        meta={
          <>
            <StatusBadge kind="scale" value={celebration.status} />
            <ChapelTag chapel={celebration.chapel} matriz={hasChapels} />
            <LiturgyTag date={celebration.date} time={celebration.time} />
            <span className="ml-1 flex flex-wrap gap-x-4 gap-y-1">
              <MetaItem icon={CalendarClock}>{celebration.time}</MetaItem>
              {celebration.location ? <MetaItem icon={MapPin}>{celebration.location}</MetaItem> : null}
            </span>
          </>
        }
        actions={
          <>
            {celebration.status === 'PUBLISHED' ? (
              <Button variant="outline" onClick={share}>
                <MessageCircle />
                Enviar no WhatsApp
              </Button>
            ) : null}
            {primary}
            <ActionsMenu
              celebration={celebration}
              canWrite={canWrite}
              onShare={share}
              onDuplicate={() => setDuplicateOpen(true)}
              onTransition={(action) => transition.mutate(action)}
              onRemove={remove.ask}
            />
          </>
        }
      />

      <ProgressPanel
        celebration={celebration}
        saved={saved}
        filled={filled}
        total={enabled.length}
        editable={editable}
        suggesting={suggest.isPending}
        onSuggest={() => suggest.mutate()}
        togglingRole={toggleRole.isPending}
        onToggleRole={(role) => toggleRole.mutate(role)}
      />

      {locked ? (
        <p className="mb-5 flex items-center gap-2.5 rounded-field bg-surface-2 px-4 py-3 text-base text-ink-2">
          <Lock className="size-4 shrink-0 text-muted" />
          Escala concluída. Para mudar nomes ou funções, reabra pelo menu de ações.
        </p>
      ) : null}

      {celebration.balanceAlerts.length ? (
        <div className="mb-5 flex gap-3 rounded-field bg-warning-soft px-4 py-3 text-base text-warning">
          <TriangleAlert className="mt-1 size-4 shrink-0" />
          <div className="space-y-1">
            {celebration.balanceAlerts.map((alert) => (
              <p key={alert}>{alert}</p>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {ROLE_GROUPS.map((group) => {
          const roles = group.roles.filter((role) => enabled.includes(role))
          if (!roles.length) return null
          return (
            <section key={group.id}>
              <h2 className="mb-3 font-display text-[22px] text-ink">{group.title}</h2>
              <ul className="panel">
                {roles.map((role) => {
                  const slot = slots[role]
                  const assignment = celebration.assignments.find((item) => item.role === role)
                  return (
                    <RoleCard
                      key={role}
                      role={role}
                      slot={slot}
                      assignment={assignment}
                      repeated={Boolean(slot && repeated.has(slot.coroinhaId))}
                      canOverride={can('scales.override')}
                      disabled={!editable || (Boolean(assignment?.attendance) && !locked)}
                      community={hasChapels ? celebration.chapel : undefined}
                      onChange={(value) => setSlot(role, value)}
                    />
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      {celebration.notes ? (
        <section className="mt-6">
          <h2 className="mb-1.5 text-[17px] font-bold text-ink">Observações</h2>
          <p className="max-w-[70ch] text-base whitespace-pre-wrap text-ink-2">{celebration.notes}</p>
        </section>
      ) : null}

      {dirty ? (
        <SaveBar message="Alterações não salvas">
          <Button variant="ghost" onClick={() => setSlots(saved)}>
            Descartar
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending}>
            Salvar escala
          </Button>
        </SaveBar>
      ) : null}

      <SuggestionDialog
        proposals={proposals}
        community={hasChapels ? communityName(celebration.chapel) : undefined}
        onClose={() => setProposals(null)}
        onApply={(names) => {
          setSlots((current) => {
            const next = { ...current }
            // As sugestões são sempre da comunidade da celebração.
            for (const [role, person] of names) next[role] = { coroinhaId: person.coroinhaId, name: person.coroinhaName, overrideReason: '', chapel: celebration.chapel }
            return next
          })
          setProposals(null)
        }}
      />
      <ShareDialog celebration={celebration} open={shareOpen} onOpenChange={setShareOpen} />
      <DuplicateDialog celebration={celebration} open={duplicateOpen} onOpenChange={setDuplicateOpen} />

      <ConfirmDialog
        open={remove.open}
        onOpenChange={remove.setOpen}
        title="Excluir esta escala?"
        description="A celebração, as funções preenchidas e as presenças registradas serão apagadas. Não dá para desfazer."
        confirmLabel="Excluir"
        danger
        pending={destroy.isPending}
        onConfirm={() => destroy.mutateAsync()}
      />

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Sair sem salvar?"
        description="As mudanças feitas nesta escala serão perdidas."
        confirmLabel="Sair sem salvar"
        danger
        onConfirm={() => blocker.proceed?.()}
      />
    </div>
  )
}
