import type { Paginated, CoroinhaSummary } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronsUpDown, Search, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { api, withQuery } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Avatar } from './ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'

export type PickedCoroinha = { id: string; name: string }

/**
 * Escolhe um coroinha ativo pelo nome. Abre uma lista com busca, navegável pelo teclado.
 */
export function CoroinhaPicker({
  value,
  onChange,
  placeholder = 'Escolher coroinha',
  exclude = [],
  disabled,
  className,
  invalid,
  id,
}: {
  value: PickedCoroinha | null
  onChange: (value: PickedCoroinha | null) => void
  placeholder?: string
  exclude?: string[]
  disabled?: boolean
  className?: string
  invalid?: boolean
  id?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const query = useQuery({
    queryKey: ['coroinhas', 'picker', q],
    queryFn: () => api<Paginated<CoroinhaSummary>>(withQuery('/api/coroinhas', { q, status: 'ACTIVE', pageSize: 30 })),
    enabled: open,
    staleTime: 30_000,
  })
  const items = (query.data?.items ?? []).filter((person) => !exclude.includes(person.id) || person.id === value?.id)

  useEffect(() => setActive(0), [q, open])

  function pick(person: PickedCoroinha | null) {
    onChange(person)
    setOpen(false)
    setQ('')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className={cn('relative', className)}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className={cn(
            'flex h-11 w-full items-center gap-2.5 rounded-field border border-line-strong bg-surface pr-10 pl-1.5 text-left text-base outline-none transition-[border-color,box-shadow] hover:border-link/50 focus-visible:border-link focus-visible:ring-3 focus-visible:ring-link/20 disabled:cursor-not-allowed disabled:bg-surface-2 aria-invalid:border-danger',
            !value && 'pl-3.5 text-muted',
          )}
        >
          {value ? (
            <>
              <Avatar name={value.name} className="size-8 text-[13px]" />
              <span className="truncate text-ink">{value.name}</span>
            </>
          ) : (
            placeholder
          )}
        </PopoverTrigger>
        {value && !disabled ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-mark text-muted hover:bg-surface-2 hover:text-ink"
            aria-label={`Remover ${value.name}`}
          >
            <X className="size-3.5" />
          </button>
        ) : (
          <ChevronsUpDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
        )}
      </div>
      <PopoverContent className="p-0">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="size-4 text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Buscar pelo nome"
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={items[active] ? `${listId}-${items[active].id}` : undefined}
            className="h-11 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActive((current) => Math.min(current + 1, items.length - 1))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((current) => Math.max(current - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const person = items[active]
                if (person) pick({ id: person.id, name: person.fullName })
              }
            }}
          />
        </div>
        <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto p-1">
          {items.map((person, index) => (
            <li
              key={person.id}
              id={`${listId}-${person.id}`}
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick({ id: person.id, name: person.fullName })}
              className={cn('flex cursor-pointer items-center gap-2.5 rounded-mark px-2 py-1.5 text-base', index === active && 'bg-surface-2')}
            >
              <Avatar name={person.fullName} className="size-8 text-[13px]" />
              <span className="flex-1 truncate text-ink">{person.fullName}</span>
              {value?.id === person.id ? <Check className="size-4 text-link" /> : null}
            </li>
          ))}
          {items.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted">
              {query.isLoading ? 'Buscando…' : q ? 'Nenhum coroinha ativo com esse nome.' : 'Nenhum coroinha ativo disponível.'}
            </li>
          ) : null}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
