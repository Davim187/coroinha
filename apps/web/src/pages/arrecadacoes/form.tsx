import type { FundraisingDetail } from '@coroinha/contracts'
import { fundraisingBodySchema } from '@coroinha/validators'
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
import { Input, Select, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type Values = { name: string; description: string; category: string; startsAt: string; endsAt: string; goalAmount: string; notes: string; status: 'ONGOING' | 'CLOSED' }

const categories = ['Contribuição', 'Campanha', 'Evento', 'Venda', 'Outra']

export function FundraisingFormPage() {
  return (
    <RequirePermission permission="fundraising.write">
      <FundraisingForm />
    </RequirePermission>
  )
}

function FundraisingForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const existing = useQuery({ queryKey: ['fundraising', id], queryFn: () => api<FundraisingDetail>(`/api/fundraisings/${id}`), enabled: Boolean(id) })
  const form = useForm<Values>({
    resolver: zodResolver(fundraisingBodySchema) as unknown as Resolver<Values>,
    values: existing.data
      ? {
          name: existing.data.name,
          description: existing.data.description ?? '',
          category: existing.data.category,
          startsAt: existing.data.startsAt,
          endsAt: existing.data.endsAt ?? '',
          goalAmount: existing.data.totals.goalAmount?.replace('.', ',') ?? '',
          notes: existing.data.notes ?? '',
          status: existing.data.status,
        }
      : undefined,
    defaultValues: { name: '', description: '', category: 'Campanha', startsAt: todayInput(), endsAt: '', goalAmount: '', notes: '', status: 'ONGOING' },
  })
  const save = useAction(
    (values: Values) =>
      api<FundraisingDetail>(id ? `/api/fundraisings/${id}` : '/api/fundraisings', json(id ? 'PATCH' : 'POST', { ...values, endsAt: values.endsAt || null, goalAmount: values.goalAmount || null })),
    {
      success: id ? 'Arrecadação atualizada.' : 'Arrecadação criada.',
      invalidate: [['fundraisings'], ['fundraising', id], ['dashboard']],
      onSuccess: (saved) => navigate(`/arrecadacoes/${saved.id}`, { replace: true }),
    },
  )
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/arrecadacoes/${id}`, label: existing.data?.name ?? 'Voltar' } : { to: '/arrecadacoes', label: 'Arrecadações' }}
        title={id ? 'Editar arrecadação' : 'Nova arrecadação'}
        description={id ? undefined : 'O saldo é calculado pelos lançamentos; não precisa digitar valor aqui.'}
      />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Campanha" description="Para que serve o dinheiro arrecadado.">
          <Field label="Nome" error={errors.name?.message} className="sm:col-span-2">
            <Input autoFocus placeholder="Festa junina 2026" {...form.register('name')} />
          </Field>
          <Field label="Categoria" error={errors.category?.message}>
            <Select {...form.register('category')}>
              {[...new Set([...categories, existing.data?.category].filter(Boolean) as string[])].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
          </Field>
          <Field label="Situação">
            <Select {...form.register('status')}>
              <option value="ONGOING">Em andamento</option>
              <option value="CLOSED">Encerrada — sem novos lançamentos</option>
            </Select>
          </Field>
          <Field label="Finalidade" optional error={errors.description?.message} className="sm:col-span-2">
            <Textarea rows={2} placeholder="Compra de túnicas novas" {...form.register('description')} />
          </Field>
        </FormSection>
        <FormSection title="Período e meta">
          <Field label="Início" error={errors.startsAt?.message}>
            <Input type="date" {...form.register('startsAt')} />
          </Field>
          <Field label="Encerramento" optional error={errors.endsAt?.message}>
            <Input type="date" {...form.register('endsAt')} />
          </Field>
          <Field label="Meta" optional error={errors.goalAmount?.message}>
            <Input inputMode="decimal" placeholder="500,00" {...form.register('goalAmount')} />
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
            {id ? 'Salvar alterações' : 'Criar arrecadação'}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
