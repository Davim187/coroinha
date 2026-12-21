import { scaleMessage, type CelebrationDetail } from '@coroinha/contracts'
import { Copy, MessageCircle, Send, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useBrand } from '@/lib/brand'
import { copyText, useMessageStatus, whatsappLink } from '@/lib/messages'
import { json, useAction } from '@/lib/mutation'

function Message({ celebration, onClose }: { celebration: CelebrationDetail; onClose: () => void }) {
  const brand = useBrand()
  const status = useMessageStatus()
  const [text, setText] = useState(() => scaleMessage(celebration, brand.data?.parishName ?? ''))
  const send = useAction(() => api<{ groupName: string | null }>('/api/messages/scale', json('POST', { celebrationId: celebration.id, text })), {
    success: (result) => `Escala enviada para ${result.groupName ?? 'o grupo'}.`,
    onSuccess: onClose,
  })
  const missing = celebration.requiredRoles - celebration.filledRoles
  const notice =
    celebration.status === 'DRAFT' ? 'A escala ainda está em preparação. Publique antes de avisar, para os nomes não mudarem depois.' : missing > 0 ? `Ainda há ${missing === 1 ? 'uma vaga' : `${missing} vagas`} nesta escala.` : null

  return (
    <div className="grid gap-4">
      {notice ? (
        <p className="flex gap-2 rounded-field bg-warning-soft px-3.5 py-2.5 text-[15px] text-warning">
          <TriangleAlert className="mt-[3px] size-4 shrink-0" />
          {notice}
        </p>
      ) : null}
      <Field label="Mensagem" hint="O que está entre *asteriscos* aparece em negrito no WhatsApp.">
        <Textarea rows={13} value={text} onChange={(event) => setText(event.target.value)} />
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => void copyText(text)}>
          <Copy />
          Copiar
        </Button>
        <Button variant={status.data?.ready ? 'outline' : 'default'} asChild>
          <a href={whatsappLink(text)} target="_blank" rel="noreferrer">
            <MessageCircle />
            Escolher a conversa
          </a>
        </Button>
        {status.data?.ready ? (
          <Button onClick={() => send.mutate()} loading={send.isPending} disabled={!text.trim()}>
            {send.isPending ? null : <Send />}
            Enviar para {status.data.groupName ?? 'o grupo'}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export function ShareDialog({ celebration, open, onOpenChange }: { celebration: CelebrationDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Escala no WhatsApp" description="Confira o texto e ajuste o que quiser antes de enviar.">
        <Message celebration={celebration} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
