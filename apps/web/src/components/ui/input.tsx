import { ChevronDown } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

/* Fio visível em repouso, para o campo se distinguir do cartão branco; o foco acende o azul. */
const control =
  'w-full border border-line-strong bg-surface text-base text-ink outline-none transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-muted hover:border-link/50 focus:border-link focus:ring-3 focus:ring-link/20 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted aria-invalid:border-danger aria-invalid:ring-danger/15 sm:text-[15px]'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input {...props} className={cn(control, 'h-11 rounded-field px-3.5', className)} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea {...props} className={cn(control, 'min-h-28 rounded-field px-3.5 py-3 leading-relaxed', className)} />
}

export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select {...props} className={cn(control, 'h-11 cursor-pointer appearance-none rounded-field pr-10 pl-3.5')}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Checkbox({ className, label, description, ...props }: React.ComponentProps<'input'> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-[15px] has-disabled:cursor-not-allowed has-disabled:opacity-60', className)}>
      <input type="checkbox" {...props} className="mt-0.5 size-[18px] shrink-0 cursor-pointer accent-[var(--brand)]" />
      <span>
        <span className="text-ink">{label}</span>
        {description ? <span className="block text-sm text-muted">{description}</span> : null}
      </span>
    </label>
  )
}
