import { MATRIZ, MATRIZ_LABEL, type ChapelRef, type ChapelView } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { Church } from 'lucide-react'
import { useEffect } from 'react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Select } from './ui/input'

export const chapelsKey = ['chapels'] as const

/** Capelas cadastradas, em ordem alfabética. Lista vazia quer dizer que todos são da Matriz. */
export function useChapels() {
  return useQuery({
    queryKey: chapelsKey,
    queryFn: () => api<{ items: ChapelView[] }>('/api/chapels'),
    select: (data) => data.items,
    staleTime: 5 * 60_000,
  })
}

/**
 * Etiqueta de comunidade. Só as capelas ganham etiqueta, porque quase todos são da Matriz;
 * `matriz` mostra também a etiqueta da Matriz, para quando ela é a exceção na tela.
 */
export function ChapelTag({ chapel, matriz, className }: { chapel: ChapelRef | null | undefined; matriz?: boolean; className?: string }) {
  if (!chapel && !matriz) return null
  return (
    <span
      className={cn(
        'inline-flex h-6 max-w-full min-w-0 items-center gap-1 rounded-mark px-2 text-[13px] font-semibold whitespace-nowrap',
        chapel ? 'bg-brand-soft text-link' : 'bg-surface-2 text-ink-2',
        className,
      )}
    >
      <Church className="size-3.5 shrink-0" aria-hidden strokeWidth={2} />
      <span className="truncate">{chapel?.name ?? MATRIZ_LABEL}</span>
    </span>
  )
}

/** Escolha de comunidade num filtro: todas, só a Matriz ou uma capela. Sem capelas, não aparece. */
export function CommunityFilter({ value, onChange, className }: { value: string; onChange: (value: string) => void; className?: string }) {
  const chapels = useChapels()
  const items = chapels.data ?? []
  const known = !value || value === MATRIZ || items.some((chapel) => chapel.id === value)

  // Uma capela excluída pode ter ficado no endereço da página: volta para todas.
  useEffect(() => {
    if (chapels.isSuccess && !known) onChange('')
  }, [chapels.isSuccess, known, onChange])

  if (!items.length) return null
  return (
    <Select aria-label="Comunidade" value={known ? value : ''} onChange={(event) => onChange(event.target.value)} className={cn('sm:w-60', className)}>
      <option value="">Todas as comunidades</option>
      <option value={MATRIZ}>{MATRIZ_LABEL}</option>
      {items.map((chapel) => (
        <option key={chapel.id} value={chapel.id}>
          {chapel.name}
        </option>
      ))}
    </Select>
  )
}

/** Opções de um campo de comunidade em formulário. O valor vazio é a Matriz. */
export function CommunityOptions({ chapels }: { chapels: ChapelView[] }) {
  return (
    <>
      <option value="">{MATRIZ_LABEL}</option>
      {chapels.map((chapel) => (
        <option key={chapel.id} value={chapel.id}>
          {chapel.name}
        </option>
      ))}
    </>
  )
}
