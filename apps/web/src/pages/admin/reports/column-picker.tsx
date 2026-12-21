import { Check, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ReportColumn } from './catalog'

/** Escolha das colunas. Sempre sobra ao menos uma; lista vazia significa todas. */
export function ColumnPicker({ columns, chosen, onChange }: { columns: ReportColumn[]; chosen: string[]; onChange: (keys: string[]) => void }) {
  function toggle(key: string) {
    if (!chosen.includes(key)) return onChange(columns.map((column) => column.key).filter((item) => item === key || chosen.includes(item)))
    if (chosen.length > 1) onChange(chosen.filter((item) => item !== key))
  }
  return (
    <div role="group" aria-labelledby="report-columns">
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p id="report-columns" className="text-[15px] font-semibold text-ink">
          Colunas do relatório
          {columns.length ? (
            <span className="tabular ml-2 font-normal text-muted">
              {chosen.length} de {columns.length}
            </span>
          ) : null}
        </p>
        {columns.length && chosen.length < columns.length ? (
          <button type="button" onClick={() => onChange([])} className="text-[15px] font-semibold text-link underline-offset-2 hover:underline">
            Marcar todas
          </button>
        ) : null}
      </div>
      {columns.length ? (
        <div className="flex flex-wrap gap-2">
          {columns.map((column) => {
            const on = chosen.includes(column.key)
            const last = on && chosen.length === 1
            return (
              <button
                key={column.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(column.key)}
                title={last ? 'O relatório precisa de pelo menos uma coluna.' : undefined}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-mark border px-3 text-[15px] font-medium transition-colors active:scale-[0.97]',
                  on ? 'border-transparent bg-brand-soft text-link' : 'border-line-strong text-muted hover:border-link/50 hover:text-ink',
                  last && 'cursor-not-allowed',
                )}
              >
                {on ? <Check className="size-4" strokeWidth={2.5} /> : <Plus className="size-4" />}
                {column.label}
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-[15px] text-muted">Carregando colunas…</p>
      )}
    </div>
  )
}
