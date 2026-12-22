import { joinNames, type BirthdaysView } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Check, Copy, MessageCircle, Send } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCan } from '@/components/access'
import { ConfirmDialog, useConfirm } from '@/components/confirm'
import { ChapelTag } from '@/components/community'
import { DateTile } from '@/components/date-tile'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { WhatsappText } from '@/components/whatsapp-text'
import { api } from '@/lib/api'
import { formatDateTime, relativeDay } from '@/lib/format'
import { copyText, useMessageStatus, whatsappLink } from '@/lib/messages'
import { json, useAction } from '@/lib/mutation'

/** Quem faz aniversário hoje, com a mensagem para o grupo, e quem faz nas próximas duas semanas. */
export function Birthdays() {
  const can = useCan()
  const query = useQuery({ queryKey: ['birthdays'], queryFn: () => api<BirthdaysView>('/api/messages/birthdays') })
  const status = useMessageStatus()
  const send = useAction(() => api<{ groupName: string | null }>('/api/messages/birthdays', json('POST')), {
    success: (result) => `Mensagem enviada para ${result.groupName ?? 'o grupo'}.`,
    invalidate: [['birthdays']],
  })
  const confirm = useConfirm()
  const data = query.data
  if (!data || (!data.today.length && !data.upcoming.length)) return null

  return (
    <Card>
      <CardHeader title="Aniversários" />
      {data.today.length ? (
        <div className="mx-5 mb-4 rounded-tile bg-brand-soft p-4">
          <div className="flex items-center gap-3">
            <Avatar name={data.today[0]?.name ?? ''} className="size-11 bg-surface text-link" />
            <p className="min-w-0 text-base text-ink">
              Hoje é o dia de <span className="font-bold">{joinNames(data.today.map((person) => person.name))}</span>
              {data.today.length === 1 ? `, que faz ${data.today[0]?.age} anos` : ''}.
            </p>
          </div>
          {data.sentAt ? (
            <p className="mt-3 flex items-center gap-1.5 text-[15px] text-ink-2">
              <Check className="size-4 text-success" /> Mensagem enviada ao grupo em {formatDateTime(data.sentAt)}.
            </p>
          ) : data.text ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {status.data?.ready && can('coroinhas.write') ? (
                <Button size="sm" onClick={confirm.ask}>
                  <Send />
                  Dar parabéns no grupo
                </Button>
              ) : (
                <Button size="sm" asChild>
                  <a href={whatsappLink(data.text)} target="_blank" rel="noreferrer">
                    <MessageCircle />
                    Abrir no WhatsApp
                  </a>
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => void copyText(data.text ?? '')}>
                <Copy />
                Copiar mensagem
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {data.upcoming.length ? (
        <ul className="pb-3">
          {data.upcoming.slice(0, 4).map((person) => (
            <li key={person.coroinhaId}>
              <Link to={`/coroinhas/${person.coroinhaId}`} className="flex items-center gap-3.5 px-5 py-2 transition-colors hover:bg-surface-2">
                <DateTile date={person.date} />
                <span className="min-w-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-base font-semibold text-ink">{person.name}</span>
                    <ChapelTag chapel={person.chapel} className="shrink" />
                  </span>
                  <span className="block text-[15px] text-muted">
                    Faz {person.age} anos {relativeDay(person.date)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <ConfirmDialog
        open={confirm.open}
        onOpenChange={confirm.setOpen}
        title="Dar parabéns no grupo"
        description={
          <>
            Esta mensagem vai para {status.data?.groupName ?? 'o grupo'}:
            <WhatsappText text={data.text ?? ''} className="mt-3" />
          </>
        }
        confirmLabel="Enviar ao grupo"
        pending={send.isPending}
        onConfirm={() => send.mutateAsync(undefined).catch(() => undefined)}
      />
    </Card>
  )
}
