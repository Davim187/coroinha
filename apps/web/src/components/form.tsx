import { Children, cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Rótulo, controle, dica e erro. Liga o rótulo e a mensagem ao controle filho. */
export function Field({
  label,
  error,
  hint,
  children,
  className,
  optional,
}: {
  label: ReactNode
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  optional?: boolean
}) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  const child = Children.only(children)
  const control = isValidElement(child)
    ? cloneElement(child as ReactElement<Record<string, unknown>>, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })
    : child
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 pl-1 text-[13.5px] font-semibold text-ink-2">
        {label}
        {optional ? <span className="text-xs font-normal text-muted">opcional</span> : null}
      </label>
      {control}
      {error ? (
        <p id={`${id}-error`} className="pl-1 text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="pl-1 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** Bloco de formulário com título à esquerda e campos à direita em telas largas. */
export function FormSection({ title, description, children, className }: { title: string; description?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('grid gap-5 border-b border-line py-7 first:pt-0 last:border-0 lg:grid-cols-[240px_1fr] lg:gap-10', className)}>
      <div>
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-3 z-10 mt-4 flex justify-end gap-2 rounded-full border border-line/80 bg-surface/95 p-1.5 shadow-md backdrop-blur-md">
      {children}
    </div>
  )
}
