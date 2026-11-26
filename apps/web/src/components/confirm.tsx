import { useState, type ReactNode } from 'react'
import { Button } from './ui/button'
import { Dialog, DialogContent } from './ui/dialog'

/** Pede confirmação antes de uma ação. Controle por `open`, ou por `trigger`. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  danger,
  pending,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  onConfirm: () => unknown
  danger?: boolean
  pending?: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Voltar
          </Button>
          <Button
            variant={danger ? 'danger' : 'default'}
            loading={pending}
            onClick={async () => {
              await onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function useConfirm() {
  const [open, setOpen] = useState(false)
  return { open, setOpen, ask: () => setOpen(true) }
}
