import { cn } from '@/lib/utils'

export function Progress({ value, className, tone = 'accent' }: { value: number; className?: string; tone?: 'accent' | 'brand' | 'success' }) {
  const width = Math.max(0, Math.min(100, value))
  const fill = { accent: 'bg-accent', brand: 'bg-brand', success: 'bg-success' }[tone]
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full bg-surface-3', className)} role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', fill)} style={{ width: `${width}%` }} />
    </div>
  )
}
