import type { KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { columns, type Column } from './row'

function focusCell(row: number, column: Column) {
  document.querySelector<HTMLInputElement>(`[data-cell="${row}:${column}"]`)?.focus()
}

function onCellKey(event: KeyboardEvent<HTMLInputElement>, row: number, column: Column) {
  const index = columns.indexOf(column)
  const input = event.currentTarget
  const atEnd = input.type === 'date' || input.selectionStart === input.value.length
  const atStart = input.type === 'date' || input.selectionStart === 0
  if (event.key === 'Enter' || (event.key === 'ArrowDown' && input.type !== 'date')) {
    event.preventDefault()
    focusCell(row + (event.shiftKey ? -1 : 1), column)
  } else if (event.key === 'ArrowUp' && input.type !== 'date') {
    event.preventDefault()
    focusCell(row - 1, column)
  } else if (event.key === 'ArrowRight' && atEnd && index < columns.length - 1 && input.type !== 'date') {
    event.preventDefault()
    focusCell(row, columns[index + 1]!)
  } else if (event.key === 'ArrowLeft' && atStart && index > 0 && input.type !== 'date') {
    event.preventDefault()
    focusCell(row, columns[index - 1]!)
  }
}

export const cell =
  'h-8 w-full rounded-mark border border-transparent bg-transparent px-2 text-sm text-ink outline-none transition placeholder:text-muted hover:border-line-strong focus:border-ring focus:bg-surface focus:ring-2 focus:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-60'

export function Cell({
  row,
  column,
  value,
  onChange,
  error,
  changed,
  disabled,
  className,
  type = 'text',
  placeholder,
  inputMode,
}: {
  row: number
  column: Column
  value: string
  onChange: (value: string) => void
  error?: string
  changed?: boolean
  disabled?: boolean
  className?: string
  type?: 'text' | 'date'
  placeholder?: string
  inputMode?: 'decimal' | 'text'
}) {
  return (
    <input
      data-cell={`${row}:${column}`}
      type={type}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      inputMode={inputMode}
      title={error}
      aria-invalid={error ? true : undefined}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => onCellKey(event, row, column)}
      className={cn(cell, changed && 'bg-brand-soft', error && 'border-danger bg-danger-soft/50 text-danger', className)}
    />
  )
}
