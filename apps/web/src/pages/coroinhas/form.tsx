import type { CoroinhaDetail, CoroinhaSummary } from '@coroinha/contracts'
import { coroinhaBodySchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { RequirePermission } from '@/components/access'
import { CommunityOptions, useChapels } from '@/components/community'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type FormValues = {
  fullName: string
  birthDate: string
  phone: string
  guardianName: string
  guardianPhone: string
  joinedAt: string
  notes: string
  status: 'ACTIVE' | 'INACTIVE'
  chapelId: string
}

export function CoroinhaFormPage() {
  return (
    <RequirePermission permission="coroinhas.write">
      <CoroinhaForm />
    </RequirePermission>
  )
}

function CoroinhaForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const existing = useQuery({
    queryKey: ['coroinha', id],
    queryFn: () => api<CoroinhaDetail>(`/api/coroinhas/${id}`),
    enabled: Boolean(id),
  })
  const form = useForm<FormValues>({
    resolver: zodResolver(coroinhaBodySchema) as Resolver<FormValues>,
    values: existing.data
      ? {
          fullName: existing.data.fullName,
          birthDate: existing.data.birthDate ?? '',
          phone: existing.data.phone ?? '',
          guardianName: existing.data.guardianName ?? '',
          guardianPhone: existing.data.guardianPhone ?? '',
          joinedAt: existing.data.joinedAt ?? '',
          notes: existing.data.notes ?? '',
          status: existing.data.status,
          chapelId: existing.data.chapel?.id ?? '',
        }
      : undefined,
    defaultValues: { fullName: '', birthDate: '', phone: '', guardianName: '', guardianPhone: '', joinedAt: todayInput(), notes: '', status: 'ACTIVE', chapelId: '' },
  })
  const chapels = useChapels()
  const save = useAction(
    (values: FormValues) => api<CoroinhaSummary>(id ? `/api/coroinhas/${id}` : '/api/coroinhas', json(id ? 'PATCH' : 'POST', values)),
    {
      success: id ? 'Cadastro atualizado.' : 'Coroinha cadastrado.',
      invalidate: [['coroinhas'], ['coroinha', id], ['dashboard'], ['chapels']],
      onSuccess: (person) => navigate(`/coroinhas/${person.id}`, { replace: true }),
    },
  )
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/coroinhas/${id}`, label: existing.data?.fullName ?? 'Voltar' } : { to: '/coroinhas', label: 'Coroinhas' }}
        title={id ? 'Editar cadastro' : 'Cadastrar coroinha'}
        description={id ? undefined : 'Só o nome é obrigatório. O resto pode ser completado depois.'}
      />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Identificação" description="Como o coroinha aparece nas escalas e relatórios.">
          <Field label="Nome completo" error={errors.fullName?.message} className="sm:col-span-2">
            <Input autoFocus autoComplete="off" {...form.register('fullName')} />
          </Field>
          <Field label="Data de nascimento" optional error={errors.birthDate?.message}>
            <Input type="date" max={todayInput()} {...form.register('birthDate')} />
          </Field>
          <Field label="Telefone" optional error={errors.phone?.message} hint="Com DDD.">
            <Input type="tel" inputMode="tel" placeholder="(11) 98765-4321" {...form.register('phone')} />
          </Field>
        </FormSection>
        <FormSection title="Responsável" description="Quem a coordenação procura em caso de falta ou aviso.">
          <Field label="Nome do responsável" optional error={errors.guardianName?.message}>
            <Input {...form.register('guardianName')} />
          </Field>
          <Field label="Telefone do responsável" optional error={errors.guardianPhone?.message}>
            <Input type="tel" inputMode="tel" placeholder="(11) 98765-4321" {...form.register('guardianPhone')} />
          </Field>
        </FormSection>
        <FormSection title="Na pastoral" description="Só coroinhas ativos entram nas escalas e nas sugestões.">
          {chapels.data?.length ? (
            <Field label="Comunidade" hint="A sugestão de escala usa quem é da mesma comunidade da missa." error={errors.chapelId?.message} className="sm:col-span-2">
              <Select {...form.register('chapelId')}>
                <CommunityOptions chapels={chapels.data} />
              </Select>
            </Field>
          ) : null}
          <Field label="Data de entrada" optional error={errors.joinedAt?.message}>
            <Input type="date" {...form.register('joinedAt')} />
          </Field>
          <Field label="Situação" error={errors.status?.message}>
            <Select {...form.register('status')}>
              <option value="ACTIVE">Ativo — pode ser escalado</option>
              <option value="INACTIVE">Inativo — fora das escalas</option>
            </Select>
          </Field>
          <Field label="Observações" optional error={errors.notes?.message} className="sm:col-span-2">
            <Textarea rows={4} placeholder="Restrições de horário, funções que já domina, etc." {...form.register('notes')} />
          </Field>
        </FormSection>
        <FormActions>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" loading={save.isPending}>
            {id ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
