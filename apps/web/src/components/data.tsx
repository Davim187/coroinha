import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function Stat({
  label,
  value,
  hint,
  to,
  icon: Icon,
  tone,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  to?: string
  icon?: LucideIcon
  tone?: 'warning' | 'success' | 'danger'
}) {
  const body = (
    <>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <span className="min-w-0 text-[11px] font-bold tracking-[0.08em] text-muted uppercase sm:text-[11.5px]">{label}</span>
        {Icon ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong max-sm:hidden"><Icon className="size-[18px]" strokeWidth={1.75} /></span> : null}
      </div>
      <div
        className={cn(
          'tabular mt-2 truncate font-figure text-[26px] leading-none sm:mt-1 sm:text-[32px]',
          tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-ink',
        )}
      >
        {value}
      </div>
      {hint ? <div className="mt-2 text-[13px] text-muted">{hint}</div> : null}
    </>
  )
  const className = 'block min-w-0 rounded-card border border-line/70 bg-surface shadow-sm dark:border-line px-4 py-4 sm:px-5 sm:py-5'
  if (to) {
    return (
      <Link to={to} className={cn(className, 'transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md')}>
        {body}
      </Link>
    )
  }
  return <div className={className}>{body}</div>
}

export function DescriptionList({ items, className }: { items: { label: string; value: ReactNode; wide?: boolean }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4 sm:grid-cols-2', className)}>
      {items.map((item) => (
        <div key={item.label} className={item.wide ? 'sm:col-span-2' : undefined}>
          <dt className="text-[11.5px] font-bold tracking-[0.08em] text-muted uppercase">{item.label}</dt>
          <dd className="mt-0.5 text-[15px] break-words whitespace-pre-wrap text-ink">{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Linha clicável de lista, com área principal e coluna lateral. */
export function ListRow({ to, leading, title, subtitle, trailing, className }: { to?: string; leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; className?: string }) {
  const content = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold text-ink">{title}</div>
        {subtitle ? <div className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</div> : null}
      </div>
      {trailing ? <div className="flex shrink-0 items-center gap-3">{trailing}</div> : null}
    </>
  )
  const base = cn('flex items-center gap-3.5 px-5 py-3.5', className)
  return (
    <li className="border-b border-line last:border-0">
      {to ? (
        <Link to={to} className={cn(base, 'transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2')}>
          {content}
        </Link>
      ) : (
        <div className={base}>{content}</div>
      )}
    </li>
  )
}

export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('overflow-hidden rounded-card border border-line/70 bg-surface shadow-sm dark:border-line', className)}>{children}</ul>
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('overflow-x-auto rounded-card border border-line/70 bg-surface shadow-sm dark:border-line', className)}>
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  )
}

export function Th({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' }) {
  return (
    <th className={cn('border-b border-line px-5 py-3.5 text-[11px] font-bold tracking-[0.08em] whitespace-nowrap text-muted uppercase', align === 'right' && 'text-right', className)}>
      {children}
    </th>
  )
}

export function Td({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' }) {
  return <td className={cn('border-b border-line px-5 py-3.5 align-middle text-ink [tr:last-child>&]:border-0', align === 'right' && 'tabular text-right', className)}>{children}</td>
}

export function MetaItem({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <Icon className="size-4 text-muted/80" strokeWidth={1.75} />
      {children}
    </span>
  )
}
