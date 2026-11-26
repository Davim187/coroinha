import type { RaffleDetail } from '@coroinha/contracts'
import { raffleBodySchema } from '@coroinha/validators'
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
import { json, useAction } from '@/lib/mutation'

type Values = {
  name: string
  description: string
  prize: string
  unitPrice: string
  blockSize: number
  treasurerName: string
  startsAt: string
  endsAt: string
  drawAt: string
  goalAmount: string
  notes: string
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED'
}

export function RaffleFormPage() {
  return (
    <RequirePermission permission="raffles.write">
      <RaffleForm />
    </RequirePermission>
  )
}

function RaffleForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const existing = useQuery({ queryKey: ['raffle', id], queryFn: () => api<RaffleDetail>(`/api/raffles/${id}`), enabled: Boolean(id) })
  const hasBooks = Boolean(existing.data?.books.length)
  const form = useForm<Values>({
    resolver: zodResolver(raffleBodySchema) as unknown as Resolver<Values>,
    values: existing.data
      ? {
          name: existing.data.name,
          description: existing.data.description ?? '',
          prize: existing.data.prize,
          unitPrice: existing.data.unitPrice.replace('.', ','),
          blockSize: existing.data.blockSize,
          treasurerName: existing.data.treasurerName ?? '',
          startsAt: existing.data.startsAt ?? '',
          endsAt: existing.data.endsAt ?? '',
          drawAt: existing.data.drawAt ?? '',
          goalAmount: existing.data.summary.goalAmount?.replace('.', ',') ?? '',
          notes: existing.data.notes ?? '',
          status: existing.data.status,
        }
      : undefined,
    defaultValues: { name: '', description: '', prize: '', unitPrice: '10,00', blockSize: 20, treasurerName: '', startsAt: '', endsAt: '', drawAt: '', goalAmount: '', notes: '', status: 'ACTIVE' },
  })
  const save = useAction((values: Values) => api<RaffleDetail>(id ? `/api/raffles/${id}` : '/api/raffles', json(id ? 'PATCH' : 'POST', values)), {
    success: id ? 'Rifa atualizada.' : 'Rifa criada. Agora cadastre os blocos.',
    invalidate: [['raffles'], ['raffle', id], ['dashboard']],
    onSuccess: (saved) => navigate(`/rifas/${saved.id}`, { replace: true }),
  })
  if (id && existing.isLoading) return <DetailSkeleton />
  const errors = form.formState.errors

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={id ? { to: `/rifas/${id}`, label: existing.data?.name ?? 'Voltar' } : { to: '/rifas', label: 'Rifas' }} title={id ? 'Editar rifa' : 'Nova rifa'} />
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Rifa" description="O que está sendo sorteado e quanto custa cada cartela.">
          <Field label="Nome" error={errors.name?.message} className="sm:col-span-2">
            <Input autoFocus placeholder="Rifa dos Coroinhas 2026" {...form.register('name')} />
          </Field>
          <Field label="Prêmio" error={errors.prize?.message}>
            <Input {...form.register('prize')} />
          </Field>
          <Field label="Valor da cartela" error={errors.unitPrice?.message}>
            <Input inputMode="decimal" placeholder="10,00" {...form.register('unitPrice')} />
          </Field>
          <Field label="Cartelas por bloco" hint={hasBooks ? 'Travado: os blocos já foram cadastrados.' : 'Bloco 37 com 20 cartelas = 0721 a 0740.'} error={errors.blockSize?.message}>
            <Input type="number" min={1} disabled={hasBooks} {...form.register('blockSize', { valueAsNumber: true })} />
          </Field>
          <Field label="Tesoureiro" optional hint="Quem recebe o dinheiro dos blocos fechados." error={errors.treasurerName?.message}>
            <Input placeholder="Mardonio" {...form.register('treasurerName')} />
          </Field>
          <Field label="Descrição" optional error={errors.description?.message} className="sm:col-span-2">
            <Textarea rows={2} {...form.register('description')} />
          </Field>
        </FormSection>
        <FormSection title="Datas e meta" description="Tudo opcional.">
          <Field label="Início" optional error={errors.startsAt?.message}>
            <Input type="date" {...form.register('startsAt')} />
          </Field>
          <Field label="Encerramento" optional error={errors.endsAt?.message}>
            <Input type="date" {...form.register('endsAt')} />
          </Field>
          <Field label="Sorteio" optional error={errors.drawAt?.message}>
            <Input type="date" {...form.register('drawAt')} />
          </Field>
          <Field label="Meta" optional error={errors.goalAmount?.message}>
            <Input inputMode="decimal" placeholder="2.000,00" {...form.register('goalAmount')} />
          </Field>
          <Field label="Situação" error={errors.status?.message}>
            <Select {...form.register('status')}>
              <option value="DRAFT">Rascunho</option>
              <option value="ACTIVE">Em andamento</option>
              <option value="CLOSED">Encerrada — sem alterações</option>
            </Select>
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
            {id ? 'Salvar alterações' : 'Criar rifa'}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
