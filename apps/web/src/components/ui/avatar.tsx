import { cn } from '@/lib/utils'

/* Os cinco tons litúrgicos, os mesmos que marcam os dias nas escalas. */
const palettes = [
  'bg-brand-soft text-link',
  'bg-accent-soft text-accent-strong',
  'bg-lit-verde-soft text-lit-verde-ink',
  'bg-lit-roxo-soft text-lit-roxo-ink',
  'bg-lit-rosa-soft text-lit-rosa-ink',
]

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

function hash(value: string) {
  let total = 0
  for (const char of value) total = (total * 31 + char.charCodeAt(0)) >>> 0
  return total
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-grid size-9 shrink-0 place-items-center rounded-field text-[13px] font-bold', palettes[hash(name) % palettes.length], className)}
    >
      {initials(name)}
    </span>
  )
}
