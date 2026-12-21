import { cn } from '@/lib/utils'

/** Grupo de botões exclusivos para filtros curtos: trilho azul-claro, opção escolhida em cobalto. */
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
    <div role="radiogroup" aria-label={label} className={cn('inline-flex h-11 max-w-full shrink-0 items-center gap-0.5 overflow-x-auto rounded-field bg-surface-3/70 p-1 [scrollbar-width:none]', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 shrink-0 rounded-mark px-3 text-[15px] font-semibold whitespace-nowrap transition-colors duration-150 sm:px-3.5',
            value === option.value ? 'bg-brand text-brand-ink' : 'text-ink-2 hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
