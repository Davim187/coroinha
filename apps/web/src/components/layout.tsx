import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  actions,
  back,
  eyebrow,
  meta,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
  /** Contexto curto do título (por exemplo, a data). Aparece logo abaixo do título. */
  eyebrow?: ReactNode
  meta?: ReactNode
}) {
  return (
    <header className="mb-8">
      {back ? (
        <Link
          to={back.to}
          className="group mb-4 inline-flex h-8 items-center gap-1.5 rounded-full bg-surface/70 pr-3.5 pl-2.5 text-[13px] font-semibold text-ink-2 ring-1 ring-line transition hover:bg-surface hover:text-ink"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] leading-[1.15] text-ink sm:text-[32px]">{title}</h1>
          {eyebrow ? <div className="mt-1.5 text-[15px] font-semibold text-accent-strong">{eyebrow}</div> : null}
          {description ? <p className="mt-2 max-w-[64ch] text-[15.5px] text-muted">{description}</p> : null}
          {meta ? <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  )
}

export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mb-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center', className)}>{children}</div>
}

export function SectionTitle({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[19px] leading-tight font-bold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 max-w-[62ch] text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}
