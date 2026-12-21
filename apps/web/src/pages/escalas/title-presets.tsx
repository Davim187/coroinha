import { cn } from '@/lib/utils'

const presets = ['Missa dominical', 'Missa de sábado', 'Missa das crianças', 'Solenidade', 'Adoração']

/** Atalhos com os nomes mais usados de celebração. */
export function TitlePresets({ value, onPick, className }: { value: string; onPick: (title: string) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {presets.map((preset) => (
        <button
          key={preset}
          type="button"
          aria-pressed={value === preset}
          onClick={() => onPick(preset)}
          className={cn(
            'h-9 rounded-mark border px-3 text-[15px] font-medium transition-colors active:scale-[0.97]',
            value === preset ? 'border-link bg-brand-soft text-link' : 'border-line-strong bg-surface text-ink-2 hover:border-link/50',
          )}
        >
          {preset}
        </button>
      ))}
    </div>
  )
}
