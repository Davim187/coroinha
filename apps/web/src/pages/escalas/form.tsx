import type { CelebrationDetail } from '@coroinha/contracts'
import { celebrationBodySchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { RequirePermission } from '@/components/access'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type Values = { title: string; date: string; time: string; location: string; notes: string }

const presets = ['Missa dominical', 'Missa de sábado', 'Missa das crianças', 'Solenidade', 'Adoração']

export function CelebrationFormPage() {
  return (
    <RequirePermission permission="scales.write">
      <CelebrationForm />
    </RequirePermission>
  )
}

function CelebrationForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const existing = useQuery({ queryKey: ['celebration', id], queryFn: () => api<CelebrationDetail>(`/api/celebrations/${id}`), enabled: Boolean(id) })
  const form = useForm<Values>({
    resolver: zodResolver(celebrationBodySchema) as Resolver<Values>,
    values: existing.data
      ? { title: existing.data.title, date: existing.data.date, time: existing.data.time, location: existing.data.location ?? '', notes: existing.data.notes ?? '' }
      : undefined,
    defaultValues: { title: '', date: todayInput(), time: '19:00', location: '', notes: '' },
  })
  const save = useAction((values: Values) => api<CelebrationDetail>(id ? `/api/celebrations/${id}` : '/api/celebrations', json(id ? 'PATCH' : 'POST', values)), {
    success: id ? 'Celebração atualizada.' : 'Celebração criada. Agora preencha as funções.',
    invalidate: [['celebrations'], ['celebration', id], ['dashboard']],
    onSuccess: (saved) => navigate(`/escalas/${saved.id}`, { replace: true }),
  })
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors
  const title = form.watch('title')

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/escalas/${id}`, label: 'Voltar à escala' } : { to: '/escalas', label: 'Escalas' }}
        title={id ? 'Dados da celebração' : 'Nova celebração'}
        description={id ? undefined : 'A escala começa em preparação com as oito funções. Depois você ajusta quais serão usadas.'}
      />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Celebração" description="Nome, dia e horário aparecem na escala impressa.">
          <Field label="Nome ou tipo" error={errors.title?.message} className="sm:col-span-2">
            <Input autoFocus placeholder="Missa dominical" {...form.register('title')} />
          </Field>
          {!id ? (
            <div className="-mt-2 flex flex-wrap gap-1.5 sm:col-span-2">
              {presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => form.setValue('title', preset, { shouldValidate: true })}
                  className={`h-8 rounded-full border px-3.5 text-[13px] font-semibold transition ${title === preset ? 'border-accent bg-accent-soft text-accent-strong' : 'border-line bg-surface text-ink-2 hover:border-line-strong'}`}
                >
                  {preset}
                </button>
              ))}
            </div>
          ) : null}
          <Field label="Data" error={errors.date?.message}>
            <Input type="date" {...form.register('date')} />
          </Field>
          <Field label="Horário" error={errors.time?.message}>
            <Input type="time" {...form.register('time')} />
          </Field>
          <Field label="Local" optional error={errors.location?.message} className="sm:col-span-2">
            <Input placeholder="Matriz, capela…" {...form.register('location')} />
          </Field>
          <Field label="Observações" optional error={errors.notes?.message} className="sm:col-span-2">
            <Textarea rows={3} placeholder="Aparecem no fim da escala impressa." {...form.register('notes')} />
          </Field>
        </FormSection>
        <FormActions>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            {id ? 'Salvar' : 'Criar e montar a escala'}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
