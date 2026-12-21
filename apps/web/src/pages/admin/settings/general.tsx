import type { SettingsView } from '@coroinha/contracts'
import { settingsSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm, type Resolver } from 'react-hook-form'
import { Field, FormSection } from '@/components/form'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { brandKey } from '@/lib/brand'
import { json, useAction } from '@/lib/mutation'
import { LogoField } from './logo-field'

/** Identidade da paróquia e as regras que orientam as escalas. */
export function GeneralSettings() {
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<SettingsView>('/api/settings') })
  const form = useForm<SettingsView>({ resolver: zodResolver(settingsSchema) as Resolver<SettingsView>, values: settings.data })
  const save = useAction((values: SettingsView) => api('/api/settings', json('PATCH', values)), { success: 'Configurações salvas.', invalidate: [['settings'], [...brandKey]] })
  const errors = form.formState.errors
  return (
    <QueryBoundary query={settings} skeleton={<DetailSkeleton />}>
      <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
        <FormSection title="Identidade da paróquia" description="O nome e a logo aparecem no menu, no login, nos formulários públicos, nos PDFs e nos e-mails.">
          <Field label="Nome da paróquia ou pastoral" error={errors.parishName?.message} className="sm:col-span-2">
            <Input {...form.register('parishName')} />
          </Field>
          <LogoField
            value={form.watch('parishLogo') ?? null}
            name={form.watch('parishName')}
            error={errors.parishLogo?.message}
            changed={Boolean(form.formState.dirtyFields.parishLogo)}
            onChange={(value) => form.setValue('parishLogo', value, { shouldDirty: true, shouldValidate: true })}
          />
        </FormSection>
        <FormSection title="Regras das escalas" description="Usadas nos avisos e nas sugestões de nomes.">
          <Field label="Duração de uma celebração (min)" hint="Para avisar conflito de horário no mesmo dia." error={errors.celebrationDurationMinutes?.message}>
            <Input type="number" min={30} max={240} {...form.register('celebrationDurationMinutes', { valueAsNumber: true })} />
          </Field>
          <Field label="Janela de equilíbrio (dias)" hint="Período considerado para saber quem serviu demais." error={errors.balanceWindowDays?.message}>
            <Input type="number" min={7} max={365} {...form.register('balanceWindowDays', { valueAsNumber: true })} />
          </Field>
        </FormSection>
        <div className="mt-6 flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Salvar configurações
          </Button>
        </div>
      </form>
    </QueryBoundary>
  )
}
