import type { AuditView, SettingsView } from '@coroinha/contracts'
import { settingsSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { RequirePermission } from '@/components/access'
import { Field, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton, EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

const actions: Record<string, string> = {
  'auth.login': 'entrou no sistema',
  'auth.password': 'trocou a própria senha',
  'user.create': 'criou um usuário',
  'user.update': 'atualizou um usuário',
  'user.password': 'redefiniu uma senha',
  'coroinha.create': 'cadastrou um coroinha',
  'coroinha.update': 'atualizou um coroinha',
  'coroinha.archive': 'arquivou um coroinha',
  'coroinha.restore': 'restaurou um coroinha',
  'scale.create': 'criou uma celebração',
  'scale.update': 'atualizou uma celebração',
  'scale.assign': 'alterou uma escala',
  'scale.publish': 'publicou uma escala',
  'scale.complete': 'concluiu uma escala',
  'scale.reopen': 'reabriu uma escala',
  'scale.duplicate': 'duplicou uma escala',
  'scale.delete': 'excluiu uma escala',
  'attendance.save': 'registrou presenças',
  'raffle.create': 'criou uma rifa',
  'raffle.split': 'desfez blocos em miniblocos',
  'raffle.batch': 'acrescentou blocos numa rifa',
  'raffle.update': 'atualizou uma rifa',
  'raffle.block': 'lançou valores de um minibloco',
  'raffle.assign': 'atrelou um minibloco a um coroinha',
  'raffle.return': 'registrou devolução de rifas',
  'raffle.delete': 'excluiu uma rifa',
  'fundraising.create': 'criou uma arrecadação',
  'fundraising.update': 'atualizou uma arrecadação',
  'fundraising.transaction': 'registrou um lançamento',
  'fundraising.delete': 'excluiu uma arrecadação',
  'meeting.create': 'agendou uma reunião',
  'meeting.update': 'atualizou uma reunião',
  'meeting.cancel': 'cancelou uma reunião',
  'meeting.delete': 'excluiu uma reunião',
  'meeting.attendance': 'registrou presença de reunião',
  'report.attendance.email': 'enviou o relatório mensal',
  'settings.update': 'alterou as configurações',
}

export function SettingsPage() {
  return (
    <RequirePermission permission="admin">
      <Settings />
    </RequirePermission>
  )
}

function Settings() {
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<SettingsView>('/api/settings') })
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => api<{ items: AuditView[] }>('/api/audit') })
  const form = useForm<SettingsView>({ resolver: zodResolver(settingsSchema) as Resolver<SettingsView>, values: settings.data })
  const save = useAction((values: SettingsView) => api('/api/settings', json('PATCH', values)), { success: 'Configurações salvas.', invalidate: [['settings']] })
  const errors = form.formState.errors
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Configurações" />
      <Tabs defaultValue="geral">
        <TabsList className="mb-6">
          <TabsTrigger value="geral">Geral</TabsTrigger>
          <TabsTrigger value="auditoria">Registro de atividades</TabsTrigger>
        </TabsList>
        <TabsContent value="geral">
          <QueryBoundary query={settings} skeleton={<DetailSkeleton />}>
            <form noValidate onSubmit={form.handleSubmit((values) => save.mutate(values))}>
              <FormSection title="Pastoral" description="Aparece no menu, nos PDFs e nos e-mails.">
                <Field label="Nome da pastoral" error={errors.parishName?.message} className="sm:col-span-2">
                  <Input {...form.register('parishName')} />
                </Field>
              </FormSection>
              <FormSection title="Regras das escalas" description="Usadas nos avisos e nas sugestões de nomes.">
                <Field label="Duração de uma celebração (min)" hint="Para avisar conflito de horário no mesmo dia." error={errors.celebrationDurationMinutes?.message}>
                  <Input type="number" min={30} max={240} {...form.register('celebrationDurationMinutes', { valueAsNumber: true })} />
                </Field>
                <Field label="Janela de equilíbrio (dias)" hint="Período considerado para saber quem serviu demais." error={errors.balanceWindowDays?.message}>
                  <Input type="number" min={7} max={365} {...form.register('balanceWindowDays', { valueAsNumber: true })} />
                </Field>
              </FormSection>
              <div className="flex justify-end">
                <Button type="submit" loading={save.isPending}>
                  Salvar configurações
                </Button>
              </div>
            </form>
          </QueryBoundary>
        </TabsContent>
        <TabsContent value="auditoria">
          <QueryBoundary query={audit} skeleton={<ListSkeleton />} isEmpty={!audit.data?.items.length} empty={<EmptyState compact title="Nenhuma atividade registrada" />}>
            <ol className="overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
              {audit.data?.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
                  <Avatar name={item.userName ?? 'Sistema'} className="size-7 text-[11px]" />
                  <p className="min-w-0 flex-1 truncate text-sm text-ink-2">
                    <span className="font-medium text-ink">{item.userName ?? 'Sistema'}</span> {actions[item.action] ?? item.action}
                  </p>
                  <time className="tabular shrink-0 text-xs text-muted">{formatDateTime(item.createdAt)}</time>
                </li>
              ))}
            </ol>
          </QueryBoundary>
        </TabsContent>
      </Tabs>
    </div>
  )
}
