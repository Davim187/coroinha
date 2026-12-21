import { cn } from '@/lib/utils'

export function Progress({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'accent' | 'brand' | 'success' }) {
  const width = Math.max(0, Math.min(100, value))
  const fill = { accent: 'bg-accent', brand: 'bg-brand', success: 'bg-success' }[tone]
  return (
    <div className={cn('h-2 overflow-hidden rounded-[3px] bg-surface-3', className)} role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full w-full origin-left transition-transform duration-300 ease-out', fill)} style={{ transform: `scaleX(${width / 100})` }} />
    </div>
  )
}
