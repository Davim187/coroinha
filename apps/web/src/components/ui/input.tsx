import { ChevronDown } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

const control =
  'w-full rounded-lg border border-line-strong bg-surface text-sm text-ink shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted/80 hover:border-ink/25 focus:border-ring focus:ring-3 focus:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:ring-danger/15'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input {...props} className={cn(control, 'h-9 px-3', className)} />
}

export function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea {...props} className={cn(control, 'min-h-24 px-3 py-2 leading-relaxed', className)} />
}

export function Select({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select {...props} className={cn(control, 'h-9 appearance-none pr-8 pl-3')}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Checkbox({ className, label, description, ...props }: React.ComponentProps<'input'> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-60', className)}>
      <input type="checkbox" {...props} className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-line-strong accent-[var(--brand)]" />
      <span>
        <span className="text-ink">{label}</span>
        {description ? <span className="block text-xs text-muted">{description}</span> : null}
      </span>
    </label>
  )
}
