import { birthdayMessage, DEFAULT_BIRTHDAY_TEMPLATE, type MessageConnection, type MessageSettingsView } from '@coroinha/contracts'
import { messageSettingsSchema, type MessageSettingsBody } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, RefreshCw, Send } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Field, FormSection } from '@/components/form'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/input'
import { WhatsappText } from '@/components/whatsapp-text'
import { api } from '@/lib/api'
import { useBrand } from '@/lib/brand'
import { messageStatusKey } from '@/lib/messages'
import { json, useAction } from '@/lib/mutation'

export function MessageSettings() {
  const query = useQuery({ queryKey: ['messages', 'settings'], queryFn: () => api<MessageSettingsView>('/api/messages/settings') })
  return (
    <QueryBoundary query={query} skeleton={<DetailSkeleton />}>
      {query.data ? <MessageForm settings={query.data} /> : null}
    </QueryBoundary>
  )
}

function Connection({ state, checking, onRetry }: { state?: MessageConnection; checking: boolean; onRetry: () => void }) {
  if (checking || !state) return <p className="text-base text-muted sm:col-span-2">Verificando a conexão e buscando os grupos…</p>
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
      <p className="flex items-start gap-2 text-base text-ink">
        {state.connected ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" />}
        {state.connected ? 'Número conectado.' : state.reason}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RefreshCw />
        Verificar de novo
      </Button>
    </div>
  )
}

function MessageForm({ settings }: { settings: MessageSettingsView }) {
  const brand = useBrand()
  const connection = useQuery({
    queryKey: ['messages', 'connection'],
    queryFn: () => api<MessageConnection>('/api/messages/connection'),
    enabled: settings.configured,
    staleTime: 5 * 60_000,
  })
  const form = useForm<MessageSettingsBody>({
    resolver: zodResolver(messageSettingsSchema),
    values: {
      groupId: settings.groupId,
      groupName: settings.groupName,
      birthdayEnabled: settings.birthdayEnabled,
      birthdayTime: settings.birthdayTime,
      birthdayTemplate: settings.birthdayTemplate,
    },
  })
  const save = useAction((values: MessageSettingsBody) => api<MessageSettingsView>('/api/messages/settings', json('PATCH', values)), {
    success: 'Mensagens salvas.',
    invalidate: [['messages', 'settings'], messageStatusKey, ['birthdays']],
  })
  const test = useAction(() => api<{ groupName: string | null }>('/api/messages/test', json('POST')), {
    success: (result) => `Teste enviado para ${result.groupName ?? 'o grupo'}.`,
  })
  const errors = form.formState.errors
  const groupId = form.watch('groupId')
  const template = form.watch('birthdayTemplate')
  const groups = connection.data?.groups ?? []
  // O grupo salvo continua na lista mesmo com o WhatsApp fora do ar.
  const options = settings.groupId && !groups.some((group) => group.id === settings.groupId) ? [{ id: settings.groupId, name: settings.groupName ?? 'Grupo escolhido', size: null }, ...groups] : groups

  return (
    <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
      <FormSection title="Grupo" description="Para onde vão os aniversários e as escalas enviadas pelo sistema.">
        {settings.configured ? (
          <Connection state={connection.data} checking={connection.isFetching} onRetry={() => void connection.refetch()} />
        ) : (
          <p className="rounded-field bg-brand-soft px-4 py-3 text-base text-ink sm:col-span-2">
            O servidor do WhatsApp ainda não foi ligado ao sistema. Enquanto isso, as escalas e os aniversários têm os botões de copiar o texto e abrir o WhatsApp.
          </p>
        )}
        <Field label="Grupo do WhatsApp" error={errors.groupId?.message} hint="Só aparecem os grupos de que o número conectado participa." className="sm:col-span-2">
          <Select
            value={groupId ?? ''}
            disabled={!options.length}
            onChange={(event) => {
              const group = options.find((item) => item.id === event.target.value)
              form.setValue('groupId', group?.id ?? null, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })
              form.setValue('groupName', group?.name ?? null, { shouldDirty: true })
            }}
          >
            <option value="">Nenhum grupo</option>
            {options.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
                {group.size ? ` (${group.size} pessoas)` : ''}
              </option>
            ))}
          </Select>
        </Field>
        {settings.ready ? (
          <div className="sm:col-span-2">
            <Button variant="outline" onClick={() => test.mutate()} loading={test.isPending} disabled={groupId !== settings.groupId}>
              {test.isPending ? null : <Send />}
              Enviar mensagem de teste
            </Button>
          </div>
        ) : null}
      </FormSection>

      <FormSection title="Aniversariantes do dia" description="Uma mensagem por dia, só quando há aniversariante entre os coroinhas ativos.">
        <Checkbox
          className="sm:col-span-2"
          label="Enviar sozinho todo dia"
          description="Sai em até cinco minutos depois do horário escolhido. Se você ligar mais tarde, a mensagem de hoje ainda sai."
          disabled={!settings.configured}
          {...form.register('birthdayEnabled')}
        />
        <Field label="Horário" hint="Horário de Brasília." error={errors.birthdayTime?.message}>
          <Input type="time" {...form.register('birthdayTime')} />
        </Field>
        <Field label="Mensagem" hint="{nomes} vira o nome de quem faz aniversário e {paroquia}, o nome da paróquia. Texto entre *asteriscos* fica em negrito." error={errors.birthdayTemplate?.message} className="sm:col-span-2">
          <Textarea rows={6} {...form.register('birthdayTemplate')} />
        </Field>
        <div className="sm:col-span-2">
          <p className="text-[15px] font-semibold text-ink">Como vai chegar</p>
          <WhatsappText className="mt-1.5" text={birthdayMessage(template || DEFAULT_BIRTHDAY_TEMPLATE, ['Ana Souza', 'Pedro Lima'], brand.data?.parishName ?? '')} />
          {template !== DEFAULT_BIRTHDAY_TEMPLATE ? (
            <Button variant="link" className="mt-2" onClick={() => form.setValue('birthdayTemplate', DEFAULT_BIRTHDAY_TEMPLATE, { shouldDirty: true })}>
              Voltar ao texto padrão
            </Button>
          ) : null}
        </div>
      </FormSection>
      <div className="mt-6 flex justify-end">
        <Button type="submit" loading={save.isPending}>
          Salvar mensagens
        </Button>
      </div>
    </form>
  )
}
