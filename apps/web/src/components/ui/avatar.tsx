import { cn } from '@/lib/utils'

const palettes = [
  'bg-[#e7ecf5] text-[#0e2546] dark:bg-[#1d2a42] dark:text-[#c9d6ee]',
  'bg-[#f6efdf] text-[#7a5d22] dark:bg-[#2a2618] dark:text-[#e2c587]',
  'bg-[#e3f0ec] text-[#1f5e48] dark:bg-[#132c26] dark:text-[#8fd3b6]',
  'bg-[#f2e6ea] text-[#7a2f45] dark:bg-[#2e1a21] dark:text-[#e6a7b8]',
  'bg-[#e9e7f4] text-[#3d3478] dark:bg-[#211e38] dark:text-[#b9b2ec]',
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
      className={cn('inline-grid size-9 shrink-0 place-items-center rounded-[10px] text-[13px] font-semibold', palettes[hash(name) % palettes.length], className)}
    >
      {initials(name)}
    </span>
  )
}
