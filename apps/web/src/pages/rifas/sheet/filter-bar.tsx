import type { RaffleDetail } from '@coroinha/contracts'
import { Plus } from 'lucide-react'
import { useMemo } from 'react'
import { SearchBox } from '@/components/search-box'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { formatDate } from '@/lib/format'
import { isFiltered, noFilters, type Filter, type Filters, type Payment, type Sort } from './filters'
import type { Row } from './row'

export function FilterBar({
  campaign,
  rows,
  counts,
  filters,
  onChange,
  onAdd,
}: {
  campaign: RaffleDetail
  rows: Row[]
  counts: Record<Filter, number>
  filters: Filters
  onChange: (filters: Filters) => void
  onAdd?: () => void
}) {
  const dueDates = useMemo(() => [...new Set(rows.map((row) => row.dueDate).filter(Boolean))].sort(), [rows])
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  return (
    <>
      <div className="mb-3 flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <Segmented
          label="Situação"
          value={filters.situation}
          onChange={(situation) => set({ situation })}
          options={[
            { value: 'all', label: `Todos ${counts.all}` },
            { value: 'pending', label: `Falta prestar ${counts.pending}` },
            { value: 'notReceived', label: `Não receberam ${counts.notReceived}` },
            { value: 'settled', label: `Prestaram ${counts.settled}` },
            { value: 'lost', label: `Perderam ${counts.lost}` },
          ]}
        />
        <SearchBox value={filters.q} onChange={(q) => set({ q })} placeholder="Nome, observação ou nº da cartela" />
        {onAdd ? (
          <Button variant="outline" className="lg:ml-auto" onClick={onAdd}>
            <Plus />
            Adicionar linha
          </Button>
        ) : null}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
        <Select className="sm:w-52" value={filters.payment} onChange={(event) => set({ payment: event.target.value as Payment })} aria-label="Forma de pagamento">
          <option value="all">Pagamento</option>
          <option value="pix">Pagou com Pix</option>
          <option value="cash">Pagou em espécie</option>
          <option value="both">Pix e espécie</option>
          <option value="onlyPix">Só Pix</option>
          <option value="onlyCash">Só espécie</option>
          <option value="none">Sem valor lançado</option>
        </Select>
        <Select className="sm:w-44" value={filters.book} onChange={(event) => set({ book: event.target.value })} aria-label="Bloco">
          <option value="">Blocos</option>
          {campaign.books.map((item) => (
            <option key={item.id} value={item.number}>
              Bloco {item.number}
            </option>
          ))}
        </Select>
        <Select className="sm:w-48" value={filters.due} onChange={(event) => set({ due: event.target.value })} aria-label="Prazo">
          <option value="">Prazo</option>
          {dueDates.map((date) => (
            <option key={date} value={date}>
              Prazo {formatDate(date)}
            </option>
          ))}
        </Select>
        <Select className="sm:w-48" value={filters.sort} onChange={(event) => set({ sort: event.target.value as Sort })} aria-label="Ordenar">
          <option value="order">Ordem original</option>
          <option value="name">Nome (A–Z)</option>
          <option value="ticket">Número da cartela</option>
          <option value="total">Maior valor</option>
          <option value="due">Prazo</option>
        </Select>
        {isFiltered(filters) ? (
          <Button variant="ghost" onClick={() => onChange({ ...noFilters, sort: filters.sort })}>
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </>
  )
}
