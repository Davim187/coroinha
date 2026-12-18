import type { AuditView, SettingsView } from '@coroinha/contracts'
import { settingsSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ImageUp, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { RequirePermission } from '@/components/access'
import { Field, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { ParishMark } from '@/components/parish-mark'
import { DetailSkeleton, EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { brandKey, shrinkImage } from '@/lib/brand'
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
  const save = useAction((values: SettingsView) => api('/api/settings', json('PATCH', values)), { success: 'Configurações salvas.', invalidate: [['settings'], [...brandKey]] })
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
            <ol className="overflow-hidden rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
              {audit.data?.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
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

/** Envio da logo: a imagem é reduzida no navegador antes de ir para o servidor. */
function LogoField({ value, name, error, changed, onChange }: { value: string | null; name?: string; error?: string; changed: boolean; onChange: (value: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:col-span-2">
      <span className="pl-1 text-[13.5px] font-semibold text-ink-2">Logo</span>
      <div className="flex flex-wrap items-center gap-5 rounded-card bg-surface-2 p-4">
        <ParishMark logo={value} name={name} size={80} />
        <div className="grid grid-cols-1 gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" loading={reading} onClick={() => input.current?.click()}>
              <ImageUp />
              {value ? 'Trocar logo' : 'Enviar logo'}
            </Button>
            {value ? (
              <Button variant="danger-ghost" size="sm" onClick={() => onChange(null)}>
                <Trash2 />
                Remover
              </Button>
            ) : null}
          </div>
          <p className="text-[13px] text-muted">PNG, JPEG ou WebP. Prefira uma imagem quadrada com fundo transparente.</p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            setProblem(null)
            setReading(true)
            try {
              onChange(await shrinkImage(file))
            } catch (reason) {
              setProblem(reason instanceof Error ? reason.message : 'Não foi possível ler a imagem.')
            } finally {
              setReading(false)
            }
          }}
        />
      </div>
      {problem || error ? <p className="pl-1 text-[13px] text-danger">{problem ?? error}</p> : null}
      {changed ? <p className="pl-1 text-[13px] font-semibold text-accent-strong">A alteração da logo vale depois de salvar.</p> : null}
    </div>
  )
}
