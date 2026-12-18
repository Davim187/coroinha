import { ATTENDANCE_LABELS, ATTENDANCE_STATUSES, type AttendanceStatus } from '@coroinha/contracts'
import { MessageSquarePlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Input } from './ui/input'

export type AttendanceRow = {
  id: string
  name: string
  detail?: string
  status: AttendanceStatus | null
  notes: string | null
}

const activeTone: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-success text-white dark:text-brand-ink',
  LATE: 'bg-warning text-white dark:text-brand-ink',
  JUSTIFIED: 'bg-accent text-white dark:text-brand-ink',
  ABSENT: 'bg-danger text-white dark:text-brand-ink',
}

const shortLabel: Record<AttendanceStatus, string> = {
  PRESENT: 'Presente',
  LATE: 'Atrasado',
  JUSTIFIED: 'Justificou',
  ABSENT: 'Faltou',
}

const order: AttendanceStatus[] = ['PRESENT', 'LATE', 'JUSTIFIED', 'ABSENT']

/**
 * Lista para marcar a presença de cada pessoa. Todos precisam de uma situação antes de salvar.
 */
export function AttendanceSheet({
  rows,
  onSave,
  saving,
  readOnly,
  saveLabel = 'Salvar presença',
}: {
  rows: AttendanceRow[]
  onSave: (rows: AttendanceRow[]) => void
  saving?: boolean
  readOnly?: boolean
  saveLabel?: string
}) {
  const [items, setItems] = useState(rows)
  const [notesOpen, setNotesOpen] = useState<Set<string>>(() => new Set(rows.filter((row) => row.notes).map((row) => row.id)))
  useEffect(() => setItems(rows), [rows])

  const counts = Object.fromEntries(ATTENDANCE_STATUSES.map((status) => [status, items.filter((item) => item.status === status).length])) as Record<AttendanceStatus, number>
  const missing = items.filter((item) => !item.status).length
  const update = (id: string, patch: Partial<AttendanceRow>) => setItems((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))

  return (
    <div className="pb-20">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          {order.map((status) => (
            <span key={status} className="tabular">
              <span className="font-semibold text-ink">{counts[status]}</span> {ATTENDANCE_LABELS[status].toLowerCase()}
            </span>
          ))}
          {missing ? (
            <span className="tabular text-warning">
              <span className="font-semibold">{missing}</span> sem marcação
            </span>
          ) : null}
        </div>
        {!readOnly ? (
          <Button variant="outline" size="sm" onClick={() => setItems((current) => current.map((row) => ({ ...row, status: row.status ?? 'PRESENT' })))} disabled={!missing}>
            Marcar os restantes como presentes
          </Button>
        ) : null}
      </div>

      <ul className="overflow-hidden rounded-card border border-line/70 bg-surface shadow-sm dark:border-line">
        {items.map((item) => (
          <li key={item.id} className={cn('border-b border-line px-4 py-3 last:border-0', !item.status && 'bg-warning-soft/30')}>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={item.name} className="size-8 text-xs" />
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-medium text-ink">{item.name}</p>
                  {item.detail ? <p className="truncate text-[13px] text-muted">{item.detail}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div role="radiogroup" aria-label={`Presença de ${item.name}`} className="grid flex-1 grid-cols-4 gap-1 rounded-full bg-surface-2 p-1 md:flex-none">
                  {order.map((status) => {
                    const checked = item.status === status
                    return (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        disabled={readOnly}
                        onClick={() => update(item.id, { status })}
                        className={cn(
                          'h-10 rounded-full px-3 text-[13px] font-semibold transition-colors disabled:cursor-default md:h-9',
                          checked ? activeTone[status] : 'text-muted hover:bg-surface hover:text-ink',
                        )}
                      >
                        {shortLabel[status]}
                      </button>
                    )
                  })}
                </div>
                {!readOnly ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Adicionar observação"
                    aria-pressed={notesOpen.has(item.id)}
                    className={cn(item.notes && 'text-accent')}
                    onClick={() =>
                      setNotesOpen((current) => {
                        const next = new Set(current)
                        if (next.has(item.id)) next.delete(item.id)
                        else next.add(item.id)
                        return next
                      })
                    }
                  >
                    <MessageSquarePlus />
                  </Button>
                ) : null}
              </div>
            </div>
            {notesOpen.has(item.id) || (readOnly && item.notes) ? (
              <Input
                className="mt-2.5 md:ml-11 md:w-[calc(100%-2.75rem)]"
                placeholder="Observação (ex.: avisou que viajaria)"
                value={item.notes ?? ''}
                readOnly={readOnly}
                onChange={(event) => update(item.id, { notes: event.target.value || null })}
              />
            ) : null}
          </li>
        ))}
      </ul>

      {!readOnly ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:left-[256px]">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 lg:px-10">
            <p className="text-sm text-ink-2">{missing ? `Falta marcar ${missing}` : 'Todos marcados'}</p>
            <Button disabled={missing > 0} loading={saving} onClick={() => onSave(items)}>
              {saveLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
