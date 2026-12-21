import { dayParts } from '@/lib/format'

/** Data de reunião ou compromisso. Para celebrações, use `CelebrationDate`, que traz a cor do dia. */
export function DateTile({ date }: { date: string }) {
  const parts = dayParts(date)
  return (
    <span className="grid h-14 w-[52px] shrink-0 content-center justify-items-center rounded-tile bg-surface-2 leading-none text-ink">
      <span className="text-[13px] font-semibold text-muted">{parts.month}</span>
      <span className="mt-0.5 font-figure text-[21px]">{parts.day}</span>
    </span>
  )
}
