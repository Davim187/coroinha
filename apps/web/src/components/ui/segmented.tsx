import { cn } from '@/lib/utils'

/** Grupo de botões exclusivos para filtros curtos: trilho marfim, opção escolhida em bordô. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  label,
}: {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  className?: string
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex h-11 max-w-full shrink-0 items-center gap-1 overflow-x-auto rounded-full bg-surface-2 p-1 [scrollbar-width:none]', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 shrink-0 rounded-full px-3 text-[11.5px] sm:px-4 font-bold tracking-[0.07em] whitespace-nowrap uppercase transition-[background-color,color,box-shadow] duration-200',
            value === option.value ? 'bg-brand text-brand-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
