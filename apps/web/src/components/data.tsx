import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

const tones = { warning: 'text-warning', success: 'text-success', danger: 'text-danger' }

export type Figure = { label: string; value: ReactNode; hint?: ReactNode; to?: string; tone?: keyof typeof tones }

/** Faixa de totais: um cartão só, dividido por fios. No celular vira uma lista de duas colunas. */
export function Figures({ items, className }: { items: Figure[]; className?: string }) {
  return (
    <dl className={cn('panel grid grid-cols-2 gap-px overflow-hidden bg-line lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none', className)}>
      {items.map((item) => {
        const body = (
          <>
            <dt className="text-sm text-muted">{item.label}</dt>
            <dd className={cn('mt-1.5 truncate font-figure text-[22px] leading-none sm:text-[26px]', item.tone ? tones[item.tone] : 'text-ink')}>{item.value}</dd>
            {item.hint ? <dd className="mt-2 text-sm text-muted">{item.hint}</dd> : null}
          </>
        )
        const base = 'min-w-0 bg-surface px-4 py-4 sm:px-5 max-lg:last:odd:col-span-2'
        return item.to ? (
          <div key={item.label} className={cn(base, 'relative transition-colors hover:bg-surface-2')}>
            {body}
            <Link to={item.to} className="absolute inset-0 outline-offset-[-3px]" aria-label={`Ver ${item.label.toLowerCase()}`} />
          </div>
        ) : (
          <div key={item.label} className={base}>
            {body}
          </div>
        )
      })}
    </dl>
  )
}

export function DescriptionList({ items, className }: { items: { label: string; value: ReactNode; wide?: boolean }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4 sm:grid-cols-2', className)}>
      {items.map((item) => (
        <div key={item.label} className={item.wide ? 'sm:col-span-2' : undefined}>
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd className="mt-0.5 text-base break-words whitespace-pre-wrap text-ink">{item.value ?? '—'}</dd>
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
        <div className="truncate text-base font-semibold text-ink">{title}</div>
        {subtitle ? <div className="mt-0.5 truncate text-sm text-muted">{subtitle}</div> : null}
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
  return <ul className={cn('panel overflow-hidden', className)}>{children}</ul>
}

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('panel overflow-x-auto', className)}>
      <table className="w-full text-left text-[15px]">{children}</table>
    </div>
  )
}

export function Th({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' }) {
  return (
    <th className={cn('border-b border-line bg-surface-2 px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-ink-2', align === 'right' && 'text-right', className)}>
      {children}
    </th>
  )
}

export function Td({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' }) {
  return <td className={cn('border-b border-line px-5 py-3.5 align-middle text-ink [tr:last-child>&]:border-0', align === 'right' && 'tabular text-right', className)}>{children}</td>
}

export function MetaItem({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[15px] text-muted">
      <Icon className="size-4" strokeWidth={1.75} />
      {children}
    </span>
  )
}
