import { dayParts } from '@/lib/format'

export function DateTile({ date, muted }: { date: string; muted?: boolean }) {
  const parts = dayParts(date)
  return (
    <span className={`grid w-12 shrink-0 place-items-center rounded-lg py-1.5 leading-none ${muted ? 'bg-surface-2 text-ink-2' : 'bg-brand-soft text-ink'}`}>
      <span className="text-[10.5px] font-semibold tracking-wide text-muted uppercase">{parts.month}</span>
      <span className="tabular mt-1 font-display text-[22px]">{parts.day}</span>
    </span>
  )
}
