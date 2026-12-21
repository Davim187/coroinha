import type { MeetingDetail } from '@coroinha/contracts'
import { meetingBodySchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useState } from 'react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { RequirePermission } from '@/components/access'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type Values = {
  title: string
  agenda: string
  date: string
  startTime: string
  endTime: string
  location: string
  notes: string
  decisions: string
  status: 'SCHEDULED' | 'HELD' | 'CANCELLED'
  participants: { name: string; userId?: string | null }[]
}

export function MeetingFormPage() {
  return (
    <RequirePermission permission="meetings.write">
      <MeetingForm />
    </RequirePermission>
  )
}

function MeetingForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const existing = useQuery({ queryKey: ['meeting', id], queryFn: () => api<MeetingDetail>(`/api/meetings/${id}`), enabled: Boolean(id) })
  const form = useForm<Values>({
    resolver: zodResolver(meetingBodySchema) as unknown as Resolver<Values>,
    values: existing.data
      ? {
          title: existing.data.title,
          agenda: existing.data.agenda ?? '',
          date: existing.data.date,
          startTime: existing.data.startTime,
          endTime: existing.data.endTime,
          location: existing.data.location ?? '',
          notes: existing.data.notes ?? '',
          decisions: existing.data.decisions ?? '',
          status: existing.data.status,
          participants: existing.data.participants.map((item) => ({ name: item.name, userId: item.userId })),
        }
      : undefined,
    defaultValues: { title: 'Reunião da coordenação', agenda: '', date: todayInput(), startTime: '19:30', endTime: '21:00', location: '', notes: '', decisions: '', status: 'SCHEDULED', participants: [] },
  })
  const save = useAction((values: Values) => api<MeetingDetail>(id ? `/api/meetings/${id}` : '/api/meetings', json(id ? 'PATCH' : 'POST', values)), {
    success: id ? 'Reunião atualizada.' : 'Reunião agendada.',
    invalidate: [['meetings'], ['meeting', id], ['dashboard']],
    onSuccess: (saved) => navigate(`/agenda/${saved.id}`, { replace: true }),
  })
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors
  const participants = form.watch('participants')

  function addParticipant() {
    const value = name.trim()
    if (value.length < 3) return
    if (participants.some((item) => item.name.toLocaleLowerCase('pt-BR') === value.toLocaleLowerCase('pt-BR'))) return setName('')
    form.setValue('participants', [...participants, { name: value, userId: null }])
    setName('')
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/agenda/${id}`, label: 'Voltar à reunião' } : { to: '/agenda', label: 'Agenda' }}
        title={id ? 'Editar reunião' : 'Agendar reunião'}
      />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Quando e onde">
          <Field label="Título" error={errors.title?.message} className="sm:col-span-2">
            <Input autoFocus {...form.register('title')} />
          </Field>
          <Field label="Data" error={errors.date?.message}>
            <Input type="date" {...form.register('date')} />
          </Field>
          <Field label="Local" optional error={errors.location?.message}>
            <Input placeholder="Salão paroquial" {...form.register('location')} />
          </Field>
          <Field label="Início" error={errors.startTime?.message}>
            <Input type="time" {...form.register('startTime')} />
          </Field>
          <Field label="Término" error={errors.endTime?.message}>
            <Input type="time" {...form.register('endTime')} />
          </Field>
          {id ? (
            <Field label="Situação">
              <Select {...form.register('status')}>
                <option value="SCHEDULED">Agendada</option>
                <option value="HELD">Realizada</option>
                <option value="CANCELLED">Cancelada</option>
              </Select>
            </Field>
          ) : null}
        </FormSection>
        <FormSection title="Pauta" description="O que será tratado. Uma linha por assunto ajuda na leitura.">
          <Field label="Pauta" optional error={errors.agenda?.message} className="sm:col-span-2">
            <Textarea rows={5} placeholder={'Escalas de dezembro\nRifa de Natal\nRetiro dos coroinhas'} {...form.register('agenda')} />
          </Field>
        </FormSection>
        <FormSection title="Participantes" description="Quem da coordenação vai participar.">
          <div className="flex gap-2 sm:col-span-2">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addParticipant()
                }
              }}
              placeholder="Nome e Enter"
              aria-label="Nome do participante"
            />
            <Button variant="outline" onClick={addParticipant}>
              Adicionar
            </Button>
          </div>
          {participants.length ? (
            <ul className="flex flex-wrap gap-1.5 sm:col-span-2">
              {participants.map((participant) => (
                <li key={participant.name} className="flex h-9 items-center gap-1 rounded-mark bg-surface-2 pr-1.5 pl-3 text-[15px] text-ink">
                  {participant.name}
                  <button
                    type="button"
                    aria-label={`Remover ${participant.name}`}
                    className="grid size-6 place-items-center rounded text-muted hover:bg-surface-3 hover:text-ink"
                    onClick={() => form.setValue('participants', participants.filter((item) => item.name !== participant.name))}
                  >
                    <X className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </FormSection>
        <FormSection title="Depois da reunião" description="Pode deixar em branco e completar depois.">
          <Field label="Decisões e encaminhamentos" optional error={errors.decisions?.message} className="sm:col-span-2">
            <Textarea rows={4} {...form.register('decisions')} />
          </Field>
          <Field label="Observações" optional error={errors.notes?.message} className="sm:col-span-2">
            <Textarea rows={3} {...form.register('notes')} />
          </Field>
        </FormSection>
        <FormActions>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            {id ? 'Salvar alterações' : 'Agendar'}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
