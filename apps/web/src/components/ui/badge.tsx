import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const tones = {
  neutral: 'bg-surface-2 text-ink-2 ring-line-strong/60',
  brand: 'bg-brand-soft text-brand ring-brand/15 dark:text-ink',
  accent: 'bg-accent-soft text-accent-strong ring-accent/30',
  success: 'bg-success-soft text-success ring-success/20',
  warning: 'bg-warning-soft text-warning ring-warning/25',
  danger: 'bg-danger-soft text-danger ring-danger/20',
}

export type Tone = keyof typeof tones

export function Badge({ children, tone = 'neutral', dot, className }: { children: ReactNode; tone?: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset', tones[tone], className)}>
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}
