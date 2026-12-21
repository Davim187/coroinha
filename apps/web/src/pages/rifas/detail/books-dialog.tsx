import { parseBookNumbers, type RaffleDetail } from '@coroinha/contracts'
import { useEffect, useState } from 'react'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { plural } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

export function BooksDialog({ campaign, open, onOpenChange, onSaved }: { campaign: RaffleDetail; open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => Promise<void> }) {
  const [text, setText] = useState('')
  useEffect(() => {
    if (open) setText('')
  }, [open])
  const parsed = parseBookNumbers(text)
  const existing = new Set(campaign.books.map((book) => book.number))
  const fresh = parsed.numbers.filter((number) => !existing.has(number))
  const add = useAction(() => api(`/api/raffles/${campaign.id}/books`, json('POST', { numbers: fresh })), {
    success: 'Blocos cadastrados.',
    onSuccess: async () => {
      onOpenChange(false)
      await onSaved()
    },
  })
  const first = fresh[0]
  const last = fresh.at(-1)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Cadastrar blocos" description={`Números dos blocos que vocês pegaram. Cada bloco tem ${campaign.blockSize} cartelas.`}>
        <div className="grid grid-cols-1 gap-4">
          <Field label="Blocos" error={text ? parsed.error ?? undefined : undefined} hint="Ex.: 37-43, 63-65">
            <Input autoFocus value={text} onChange={(event) => setText(event.target.value)} placeholder="37-43, 63-65" />
          </Field>
          {fresh.length && first && last ? (
            <p className="rounded-tile bg-surface-2 px-4 py-3 text-sm text-ink-2">
              {plural(fresh.length, 'bloco novo', 'blocos novos')}: {fresh.join(', ')}. Cartelas de{' '}
              {String((first - 1) * campaign.blockSize + 1).padStart(4, '0')} a {String(last * campaign.blockSize).padStart(4, '0')} (nos blocos listados).
              {parsed.numbers.length > fresh.length ? ' Os que já existem foram ignorados.' : ''}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button disabled={!fresh.length} loading={add.isPending} onClick={() => add.mutate()}>
              Cadastrar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
