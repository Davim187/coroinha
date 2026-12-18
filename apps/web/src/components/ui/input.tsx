import { ChevronDown } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

/* Campos em pílula, preenchidos com marfim; a borda só aparece no foco ou no erro. */
const control =
  'w-full border border-transparent bg-surface-2 text-[15px] text-ink outline-none transition-[border-color,box-shadow,background-color] placeholder:text-muted hover:bg-surface-3/70 focus:border-brand/45 focus:bg-surface focus:ring-4 focus:ring-brand/10 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-danger/15 dark:focus:border-accent/60 dark:focus:ring-accent/15'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input {...props} className={cn(control, 'h-11 rounded-full px-4', className)} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea {...props} className={cn(control, 'min-h-28 rounded-field px-4 py-3 leading-relaxed', className)} />
}

export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select {...props} className={cn(control, 'h-11 cursor-pointer appearance-none rounded-full pr-10 pl-4')}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Checkbox({ className, label, description, ...props }: React.ComponentProps<'input'> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-[15px] has-disabled:cursor-not-allowed has-disabled:opacity-60', className)}>
      <input type="checkbox" {...props} className="mt-0.5 size-[18px] shrink-0 cursor-pointer rounded-[5px] accent-[var(--brand)] dark:accent-[var(--accent)]" />
      <span>
        <span className="text-ink">{label}</span>
        {description ? <span className="block text-[13px] text-muted">{description}</span> : null}
      </span>
    </label>
  )
}
