import { cn } from '@/lib/utils'

/* Tons tirados dos paramentos: bordô, dourado, verde litúrgico, roxo do advento e marfim. */
const palettes = [
  'bg-[#f6e3df] text-[#7b1626] dark:bg-[#3b1920] dark:text-[#f0b9b5]',
  'bg-[#f6e9d0] text-[#7a5718] dark:bg-[#3a2a17] dark:text-[#e8c787]',
  'bg-[#e4efe2] text-[#2f6b40] dark:bg-[#16291c] dark:text-[#9fd6ae]',
  'bg-[#ece3f0] text-[#5b2a6e] dark:bg-[#2a1932] dark:text-[#d2b3e0]',
  'bg-[#efe3d1] text-[#5c3036] dark:bg-[#3a2229] dark:text-[#dcc8b6]',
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
      className={cn('inline-grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-bold', palettes[hash(name) % palettes.length], className)}
    >
      {initials(name)}
    </span>
  )
}
