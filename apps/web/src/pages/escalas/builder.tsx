import {
  LITURGICAL_ROLES,
  ROLE_GROUPS,
  ROLE_LABELS,
  type CelebrationDetail,
  type LiturgicalRole,
  type ScaleStatus,
} from '@coroinha/contracts'
import { duplicateScaleSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CalendarClock,
  Check,
  ClipboardCheck,
  Copy,
  FileDown,
  FileSpreadsheet,
  Lock,
  MapPin,
  MoreHorizontal,
  Pencil,
  Printer,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TriangleAlert,
  CircleCheckBig,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { CoroinhaPicker } from '@/components/coroinha-picker'
import { MetaItem } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Checkbox, Input } from '@/components/ui/input'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { api, downloadFile } from '@/lib/api'
import { formatDateLong, relativeDay, todayInput } from '@/lib/format'
import { errorMessage, json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'

type Slot = { coroinhaId: string; name: string; overrideReason: string } | null
type Slots = Record<LiturgicalRole, Slot>
type Proposal = { role: LiturgicalRole; coroinhaId: string; coroinhaName: string; warnings: string[] }

function slotsFrom(celebration: CelebrationDetail): Slots {
  return Object.fromEntries(
    LITURGICAL_ROLES.map((role) => {
      const found = celebration.assignments.find((item) => item.role === role)
      return [role, found ? { coroinhaId: found.coroinhaId, name: found.coroinhaName, overrideReason: found.overrideReason ?? '' } : null]
    }),
  ) as Slots
}

function sameSlots(left: Slots, right: Slots) {
  return LITURGICAL_ROLES.every(
    (role) => (left[role]?.coroinhaId ?? '') === (right[role]?.coroinhaId ?? '') && (left[role]?.overrideReason ?? '') === (right[role]?.overrideReason ?? ''),
  )
}

export function ScaleBuilderPage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['celebration', id], queryFn: () => api<CelebrationDetail>(`/api/celebrations/${id}`) })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <Builder key={query.data.id} celebration={query.data} /> : null}
    </QueryBoundary>
  )
}

const steps: { status: ScaleStatus; label: string; hint: string }[] = [
  { status: 'DRAFT', label: 'Em preparação', hint: 'Preencha as funções' },
  { status: 'PUBLISHED', label: 'Publicada', hint: 'Coroinhas avisados' },
  { status: 'COMPLETED', label: 'Concluída', hint: 'Presença registrada' },
]

function Stepper({ status }: { status: ScaleStatus }) {
  const current = steps.findIndex((step) => step.status === status)
  return (
    <ol className="flex items-stretch gap-1.5" aria-label="Etapas da escala">
      {steps.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li key={step.status} className="flex-1" aria-current={active ? 'step' : undefined}>
            <div className={cn('h-1 rounded-full', done || active ? 'bg-accent' : 'bg-surface-3')} />
            <div className="mt-2 flex items-center gap-1.5">
              {done ? <Check className="size-3.5 text-accent" /> : null}
              <span className={cn('text-[13px] font-medium', active ? 'text-ink' : done ? 'text-ink-2' : 'text-muted')}>{step.label}</span>
            </div>
            <p className="hidden text-xs text-muted sm:block">{step.hint}</p>
          </li>
        )
      })}
    </ol>
  )
}

function Builder({ celebration }: { celebration: CelebrationDetail }) {
  const can = useCan()
  const client = useQueryClient()
  const navigate = useNavigate()
  const canWrite = can('scales.write')
  const locked = celebration.status === 'COMPLETED'
  const editable = canWrite && !locked
  const saved = useMemo(() => slotsFrom(celebration), [celebration])
  const [slots, setSlots] = useState<Slots>(saved)
  const [proposals, setProposals] = useState<Proposal[] | null>(null)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const remove = useConfirm()

  useEffect(() => setSlots(saved), [saved])

  const enabled = celebration.roles.filter((role) => role.enabled).map((role) => role.role)
  const filled = enabled.filter((role) => slots[role]).length
  const dirty = !sameSlots(slots, saved)
  const payload = enabled.flatMap((role) => {
    const slot = slots[role]
    return slot ? [{ role, coroinhaId: slot.coroinhaId, overrideReason: slot.overrideReason || null }] : []
  })
  const repeatedIds = new Set(payload.map((item) => item.coroinhaId).filter((value, index, all) => all.indexOf(value) !== index))
  const attendanceRecorded = celebration.assignments.some((item) => item.attendance)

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
  const suggest = useAction(() => api<{ proposals: Proposal[] }>(`/api/celebrations/${celebration.id}/suggestions`), {
    onSuccess: (result) => setProposals(result.proposals),
  })
  const destroy = useAction(() => api(`/api/celebrations/${celebration.id}`, json('DELETE')), {
    success: 'Escala excluída.',
    invalidate: [['celebrations'], ['dashboard']],
    onSuccess: () => navigate('/escalas', { replace: true }),
  })

  function setSlot(role: LiturgicalRole, value: Slot) {
    setSlots((current) => ({ ...current, [role]: value }))
  }

  function download(kind: 'csv' | 'pdf') {
    downloadFile(`/api/celebrations/${celebration.id}/export.${kind}`, `escala-${celebration.date}.${kind}`).catch((error) =>
      toast.error(errorMessage(error, 'Não foi possível exportar.')),
    )
  }

  const primary = !canWrite ? null : celebration.status === 'DRAFT' ? (
    <Button variant="accent" onClick={() => publish.mutate()} loading={publish.isPending} disabled={filled === 0}>
      <Send />
      Publicar escala
    </Button>
  ) : can('attendance.write') ? (
    <Button asChild variant={celebration.status === 'COMPLETED' ? 'outline' : 'accent'}>
      <Link to={`/escalas/${celebration.id}/presenca`}>
        <ClipboardCheck />
        {attendanceRecorded ? 'Ver presença' : 'Registrar presença'}
      </Link>
    </Button>
  ) : null

  return (
    <div className={cn(dirty && 'pb-20')}>
      <PageHeader
        back={{ to: '/escalas', label: 'Escalas' }}
        eyebrow={<span className="first-letter:uppercase">{formatDateLong(celebration.date)}</span>}
        title={celebration.title}
        meta={
          <>
            <StatusBadge kind="scale" value={celebration.status} />
            <MetaItem icon={CalendarClock}>
              {celebration.time} · {relativeDay(celebration.date)}
            </MetaItem>
            {celebration.location ? <MetaItem icon={MapPin}>{celebration.location}</MetaItem> : null}
          </>
        }
        actions={
          <>
            {primary}
            <DropdownMenu>
              <DropdownTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Mais ações">
                  <MoreHorizontal />
                </Button>
              </DropdownTrigger>
              <DropdownContent>
                {editable ? (
                  <DropdownItem asChild>
                    <Link to={`/escalas/${celebration.id}/editar`}>
                      <Pencil />
                      Editar dados
                    </Link>
                  </DropdownItem>
                ) : null}
                {canWrite ? (
                  <DropdownItem icon={<Copy />} onSelect={() => setDuplicateOpen(true)}>
                    Duplicar para outra data
                  </DropdownItem>
                ) : null}
                {canWrite && celebration.status === 'PUBLISHED' ? (
                  <DropdownItem icon={<CircleCheckBig />} onSelect={() => transition.mutate('complete')}>
                    Marcar como concluída
                  </DropdownItem>
                ) : null}
                {canWrite && celebration.status === 'COMPLETED' ? (
                  <DropdownItem icon={<RotateCcw />} onSelect={() => transition.mutate('reopen')}>
                    Reabrir para edição
                  </DropdownItem>
                ) : null}
                <DropdownSeparator />
                <DropdownItem asChild>
                  <Link to={`/imprimir/escalas/${celebration.id}`} target="_blank">
                    <Printer />
                    Imprimir
                  </Link>
                </DropdownItem>
                <DropdownItem icon={<FileDown />} onSelect={() => download('pdf')}>
                  Baixar PDF
                </DropdownItem>
                <DropdownItem icon={<FileSpreadsheet />} onSelect={() => download('csv')}>
                  Baixar planilha (CSV)
                </DropdownItem>
                {canWrite ? (
                  <>
                    <DropdownSeparator />
                    <DropdownItem icon={<Trash2 />} danger onSelect={remove.ask}>
                      Excluir escala
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-5 rounded-card border border-line/70 bg-surface p-5 shadow-sm dark:border-line lg:grid-cols-[1fr_auto] lg:items-center">
        <Stepper status={celebration.status} />
        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div className="min-w-36">
            <p className="tabular text-sm text-ink">
              <span className="font-figure text-2xl">{filled}</span>
              <span className="text-muted"> de {enabled.length} funções</span>
            </p>
            <Progress className="mt-1.5" value={enabled.length ? (filled / enabled.length) * 100 : 0} tone={filled === enabled.length ? 'success' : 'accent'} />
          </div>
          {editable ? (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => suggest.mutate()} loading={suggest.isPending} disabled={filled === enabled.length}>
                <Sparkles />
                Sugerir nomes
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm">
                    <SlidersHorizontal />
                    Funções
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 p-2">
                  <p className="px-2 pt-1 pb-2 text-xs text-muted">Desmarque as funções que não serão usadas nesta celebração.</p>
                  {celebration.roles.map((role) => {
                    const assigned = Boolean(saved[role.role])
                    return (
                      <Checkbox
                        key={role.role}
                        className="rounded-xl px-2 py-1.5 hover:bg-surface-2"
                        checked={role.enabled}
                        disabled={toggleRole.isPending || (role.enabled && assigned)}
                        onChange={() => toggleRole.mutate(role.role)}
                        label={ROLE_LABELS[role.role]}
                        description={role.enabled && assigned ? 'Tire o coroinha antes de desativar.' : undefined}
                      />
                    )
                  })}
                </PopoverContent>
              </Popover>
            </div>
          ) : null}
        </div>
      </div>

      {locked ? (
        <div className="mb-5 flex items-center gap-2.5 rounded-2xl bg-surface-2 px-5 py-3.5 text-sm text-ink-2">
          <Lock className="size-4 text-muted" />
          Escala concluída. Para mudar nomes ou funções, reabra pelo menu de ações.
        </div>
      ) : null}

      {celebration.balanceAlerts.length ? (
        <div className="mb-5 flex gap-3 rounded-2xl border border-warning/25 bg-warning-soft px-5 py-3.5 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            {celebration.balanceAlerts.map((alert) => (
              <p key={alert}>{alert}</p>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {ROLE_GROUPS.map((group) => {
          const roles = group.roles.filter((role) => enabled.includes(role))
          if (!roles.length) return null
          return (
            <section key={group.id}>
              <h2 className="mb-3 text-[19px] font-bold text-ink">{group.title}</h2>
              <div className="grid grid-cols-1 gap-2.5">
                {roles.map((role) => {
                  const slot = slots[role]
                  const assignment = celebration.assignments.find((item) => item.role === role)
                  const unchanged = slot?.coroinhaId === assignment?.coroinhaId
                  const warnings = unchanged ? (assignment?.warnings ?? []) : []
                  const repeated = Boolean(slot && repeatedIds.has(slot.coroinhaId))
                  const attendanceLocked = Boolean(assignment?.attendance) && !locked
                  return (
                    <div
                      key={role}
                      className={cn(
                        'rounded-2xl border bg-surface p-4 shadow-xs transition-colors',
                        slot ? 'border-line' : 'border-dashed border-line-strong bg-surface/50',
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-ink-2">{ROLE_LABELS[role]}</p>
                        {assignment?.attendance && unchanged ? (
                          <StatusBadge kind="attendance" value={assignment.attendance} />
                        ) : !slot ? (
                          <span className="text-xs text-warning">vaga</span>
                        ) : null}
                      </div>
                      <CoroinhaPicker
                        value={slot ? { id: slot.coroinhaId, name: slot.name } : null}
                        disabled={!editable || attendanceLocked}
                        invalid={repeated && !can('scales.override')}
                        onChange={(value) => setSlot(role, value ? { coroinhaId: value.id, name: value.name, overrideReason: slot?.overrideReason ?? '' } : null)}
                      />
                      {repeated ? (
                        can('scales.override') ? (
                          <Input
                            className="mt-2"
                            placeholder="Por que o mesmo coroinha em duas funções? (mín. 10 letras)"
                            value={slot?.overrideReason ?? ''}
                            onChange={(event) => setSlot(role, slot ? { ...slot, overrideReason: event.target.value } : null)}
                          />
                        ) : (
                          <p className="mt-2 text-xs text-danger">Este coroinha já está em outra função.</p>
                        )
                      ) : null}
                      {warnings.map((warning) => (
                        <p key={warning} className="mt-2 flex gap-1.5 text-xs text-warning">
                          <TriangleAlert className="mt-px size-3.5 shrink-0" />
                          {warning}
                        </p>
                      ))}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      {celebration.notes ? (
        <div className="mt-6 rounded-2xl bg-surface-2 px-5 py-4">
          <p className="eyebrow">Observações</p>
          <p className="mt-1 text-sm whitespace-pre-wrap text-ink-2">{celebration.notes}</p>
        </div>
      ) : null}

      {dirty ? (
        <div className="fixed inset-x-0 bottom-0 z-30 animate-rise border-t border-line bg-surface/95 backdrop-blur lg:left-[256px]">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 lg:px-10">
            <p className="text-sm text-ink-2">Alterações não salvas</p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setSlots(saved)}>
                Descartar
              </Button>
              <Button onClick={() => save.mutate()} loading={save.isPending}>
                Salvar escala
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Dialog open={proposals !== null} onOpenChange={(open) => !open && setProposals(null)}>
        <DialogContent title="Sugestão para as vagas" description="Prioriza quem serviu menos nos últimos dias e evita conflito de horário. Nada é salvo até você confirmar.">
          {proposals?.length ? (
            <ul className="mb-5 divide-y divide-line rounded-2xl border border-line">
              {proposals.map((item) => (
                <li key={item.role} className="px-3.5 py-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">{ROLE_LABELS[item.role]}</span>
                    <span className="font-medium text-ink">{item.coroinhaName}</span>
                  </div>
                  {item.warnings.map((warning) => (
                    <p key={warning} className="mt-1 text-xs text-warning">
                      {warning}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-5 text-sm text-muted">Não há vagas ou não sobrou coroinha ativo disponível.</p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setProposals(null)}>
              Agora não
            </Button>
            {proposals?.length ? (
              <Button
                onClick={() => {
                  setSlots((current) => {
                    const next = { ...current }
                    for (const item of proposals) next[item.role] ??= { coroinhaId: item.coroinhaId, name: item.coroinhaName, overrideReason: '' }
                    return next
                  })
                  setProposals(null)
                }}
              >
                Preencher as vagas
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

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

function DuplicateDialog({ celebration, open, onOpenChange }: { celebration: CelebrationDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  type Values = { title: string; date: string; time: string; copyAssignments: boolean }
  const form = useForm<Values>({
    resolver: zodResolver(duplicateScaleSchema) as Resolver<Values>,
    defaultValues: { title: celebration.title, date: todayInput(), time: celebration.time, copyAssignments: false },
  })
  const duplicate = useAction(
    (values: Values) => api<{ celebration: CelebrationDetail; skipped: string[] }>(`/api/celebrations/${celebration.id}/duplicate`, json('POST', values)),
    {
      success: 'Cópia criada.',
      invalidate: [['celebrations']],
      onSuccess: (result) => {
        if (result.skipped.length) toast.message(`Não foram copiados (inativos ou arquivados): ${result.skipped.join(', ')}`)
        onOpenChange(false)
        navigate(`/escalas/${result.celebration.id}`)
      },
    },
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Duplicar escala" description="A cópia nasce em preparação, com as mesmas funções disponíveis.">
        <form className="grid grid-cols-1 gap-4" onSubmit={form.handleSubmit((values) => duplicate.mutate(values))}>
          <Field label="Nome" error={form.formState.errors.title?.message}>
            <Input {...form.register('title')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nova data" error={form.formState.errors.date?.message}>
              <Input type="date" {...form.register('date')} />
            </Field>
            <Field label="Horário" error={form.formState.errors.time?.message}>
              <Input type="time" {...form.register('time')} />
            </Field>
          </div>
          <Checkbox label="Copiar também os coroinhas escalados" {...form.register('copyAssignments')} />
          <div className="mt-1 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={duplicate.isPending}>
              Criar cópia
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
