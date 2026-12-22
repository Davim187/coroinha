import type { CelebrationDetail } from '@coroinha/contracts'
import { celebrationBodySchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Repeat } from 'lucide-react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RequirePermission } from '@/components/access'
import { CommunityOptions, useChapels } from '@/components/community'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'
import { LiturgyTag } from '@/components/liturgy'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'
import { TitlePresets } from './title-presets'

type Values = { title: string; date: string; time: string; chapelId: string; location: string; notes: string }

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
      ? {
          title: existing.data.title,
          date: existing.data.date,
          time: existing.data.time,
          chapelId: existing.data.chapel?.id ?? '',
          location: existing.data.location ?? '',
          notes: existing.data.notes ?? '',
        }
      : undefined,
    defaultValues: { title: '', date: todayInput(), time: '19:00', chapelId: '', location: '', notes: '' },
  })
  const chapels = useChapels()
  const save = useAction((values: Values) => api<CelebrationDetail>(id ? `/api/celebrations/${id}` : '/api/celebrations', json(id ? 'PATCH' : 'POST', values)), {
    success: id ? 'Celebração atualizada.' : 'Celebração criada. Agora preencha as funções.',
    invalidate: [['celebrations'], ['celebration', id], ['dashboard'], ['chapels']],
    onSuccess: (saved) => navigate(`/escalas/${saved.id}`, { replace: true }),
  })
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors
  const [title, date, time] = form.watch(['title', 'date', 'time'])

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/escalas/${id}`, label: 'Voltar à escala' } : { to: '/escalas', label: 'Escalas' }}
        title={id ? 'Dados da celebração' : 'Nova celebração'}
        description={id ? undefined : 'A escala começa em preparação com as oito funções. Depois você ajusta quais serão usadas.'}
        actions={
          id ? undefined : (
            <Button variant="outline" asChild>
              <Link to="/escalas/repetir">
                <Repeat />
                Repetir toda semana
              </Link>
            </Button>
          )
        }
      />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Celebração" description="Nome, dia e horário aparecem na escala impressa.">
          <Field label="Nome ou tipo" error={errors.title?.message} className="sm:col-span-2">
            <Input autoFocus placeholder="Missa dominical" {...form.register('title')} />
          </Field>
          {!id ? (
            <TitlePresets className="-mt-1 sm:col-span-2" value={title} onPick={(preset) => form.setValue('title', preset, { shouldValidate: true })} />
          ) : null}
          <Field label="Data" error={errors.date?.message}>
            <Input type="date" {...form.register('date')} />
          </Field>
          <Field label="Horário" error={errors.time?.message}>
            <Input type="time" {...form.register('time')} />
          </Field>
          {/^\d{4}-\d{2}-\d{2}$/.test(date) ? (
            <div className="sm:col-span-2">
              <LiturgyTag date={date} time={time || '08:00'} />
              <p className="mt-1.5 text-sm text-muted">Sugestão do calendário litúrgico. Memórias de santos podem pedir outra cor.</p>
            </div>
          ) : null}
          {chapels.data?.length ? (
            <Field label="Comunidade" hint="A sugestão de nomes usa quem é desta comunidade." error={errors.chapelId?.message}>
              <Select {...form.register('chapelId')}>
                <CommunityOptions chapels={chapels.data} />
              </Select>
            </Field>
          ) : null}
          <Field label="Local" optional error={errors.location?.message} className={chapels.data?.length ? undefined : 'sm:col-span-2'}>
            <Input placeholder="Salão paroquial, endereço…" {...form.register('location')} />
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
