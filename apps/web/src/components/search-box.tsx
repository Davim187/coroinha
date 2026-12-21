import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** Busca com espera curta antes de aplicar, para não consultar a cada tecla. */
export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (value: string) => void; placeholder: string; className?: string }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  useEffect(() => {
    if (draft === value) return
    const timer = setTimeout(() => onChange(draft), 250)
    return () => clearTimeout(timer)
  }, [draft, value, onChange])
  return (
    <div className={cn('relative min-w-0 flex-1 sm:max-w-sm', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-field border border-line-strong bg-surface pr-10 pl-10 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted hover:border-link/50 focus:border-link focus:ring-3 focus:ring-link/20 sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
      />
      {draft ? (
        <button type="button" onClick={() => { setDraft(''); onChange('') }} className="absolute top-1/2 right-2.5 grid size-7 -translate-y-1/2 place-items-center rounded-mark text-muted hover:bg-surface-2 hover:text-ink" aria-label="Limpar busca">
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
