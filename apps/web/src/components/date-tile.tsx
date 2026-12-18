import { dayParts } from '@/lib/format'

export function DateTile({ date, muted }: { date: string; muted?: boolean }) {
  const parts = dayParts(date)
  return (
    <span className={`grid w-[52px] shrink-0 place-items-center rounded-2xl py-2 leading-none ${muted ? 'bg-surface-2 text-ink-2 [&>span:first-child]:text-muted' : 'bg-accent-soft text-ink [&>span:first-child]:text-accent-strong'}`}>
      <span className="text-[10.5px] font-bold tracking-[0.1em] uppercase">{parts.month}</span>
      <span className="tabular mt-1 font-figure text-[22px]">{parts.day}</span>
    </span>
  )
}
