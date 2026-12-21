import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

function Header({ title, description }: { title: ReactNode; description?: ReactNode }) {
  return (
    <div className="min-w-0">
      <DialogPrimitive.Title className="font-display text-[22px] leading-tight text-ink">{title}</DialogPrimitive.Title>
      {description ? (
        <DialogPrimitive.Description className="mt-1 text-sm text-muted">{description}</DialogPrimitive.Description>
      ) : (
        <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
      )}
    </div>
  )
}

const closeButton = (
  <DialogPrimitive.Close className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-field text-muted transition-colors hover:bg-surface-2 hover:text-ink" aria-label="Fechar">
    <X className="size-4" />
  </DialogPrimitive.Close>
)

const overlay = <DialogPrimitive.Overlay className="fixed inset-0 z-40 animate-fade bg-overlay" />

/** Modal centralizado, para confirmações e decisões curtas. */
export function DialogContent({
  className,
  children,
  title,
  description,
}: {
  className?: string
  children: ReactNode
  title: ReactNode
  description?: ReactNode
}) {
  return (
    <DialogPrimitive.Portal>
      {overlay}
      <DialogPrimitive.Content
        className={cn(
          'fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(520px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 animate-pop overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-dialog sm:p-6',
          className,
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <Header title={title} description={description} />
          {closeButton}
        </div>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

/** Painel lateral, para formulários e edições sem sair da página. */
export function SheetContent({
  className,
  children,
  title,
  description,
  footer,
}: {
  className?: string
  children: ReactNode
  title: ReactNode
  description?: ReactNode
  footer?: ReactNode
}) {
  return (
    <DialogPrimitive.Portal>
      {overlay}
      <DialogPrimitive.Content
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full max-w-[500px] animate-sheet flex-col bg-surface shadow-dialog sm:inset-y-3 sm:right-3 sm:rounded-card sm:border sm:border-line',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <Header title={title} description={description} />
          {closeButton}
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div> : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
