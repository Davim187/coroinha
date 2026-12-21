import type { AuditView } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { EmptyState, ListSkeleton, QueryBoundary } from '@/components/states'
import { Avatar } from '@/components/ui/avatar'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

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
  'scale.recurring': 'cadastrou missas repetidas',
  'scale.fill': 'preencheu as vagas de um período',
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
  'raffle.books': 'cadastrou blocos de rifa',
  'raffle.book': 'atualizou a entrega de um bloco',
  'raffle.participant': 'atualizou a planilha da rifa',
  'form.create': 'criou um formulário',
  'form.update': 'alterou um formulário',
  'form.delete': 'excluiu um formulário',
  'form.response.delete': 'excluiu uma resposta de formulário',
  'message.settings': 'alterou as mensagens do WhatsApp',
  'message.test': 'enviou uma mensagem de teste ao grupo',
  'message.birthday': 'enviou a mensagem de aniversário ao grupo',
  'message.scale': 'enviou uma escala ao grupo',
  'settings.update': 'alterou as configurações',
}

/** As últimas cem ações no sistema. Sem nome, a ação foi do próprio sistema. */
export function Activity() {
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => api<{ items: AuditView[] }>('/api/audit') })
  return (
    <QueryBoundary query={audit} skeleton={<ListSkeleton />} isEmpty={!audit.data?.items.length} empty={<EmptyState compact title="Nenhuma atividade registrada" />}>
      <ol className="panel overflow-hidden">
        {audit.data?.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
            <Avatar name={item.userName ?? 'Sistema'} className="size-8" />
            <p className="min-w-0 flex-1 text-[15px] text-ink-2">
              <span className="font-semibold text-ink">{item.userName ?? 'O sistema'}</span> {actions[item.action] ?? item.action}
            </p>
            <time className="tabular shrink-0 text-sm text-muted">{formatDateTime(item.createdAt)}</time>
          </li>
        ))}
      </ol>
    </QueryBoundary>
  )
}
