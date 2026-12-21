import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  actions,
  back,
  date,
  meta,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
  /** Data do que está na tela, por extenso, logo abaixo do título. */
  date?: ReactNode
  meta?: ReactNode
}) {
  return (
    <header className="mb-7">
      {back ? (
        <Link
          to={back.to}
          className="group mb-3 inline-flex min-h-9 items-center gap-1.5 text-[15px] font-semibold text-link underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] leading-[1.12] text-ink sm:text-[34px]">{title}</h1>
          {date ? <div className="mt-1.5 text-base text-ink-2 first-letter:uppercase">{date}</div> : null}
          {description ? <p className="mt-2 max-w-[64ch] text-base text-muted">{description}</p> : null}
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
