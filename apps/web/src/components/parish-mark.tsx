import { cn } from '@/lib/utils'

/** Cruz desenhada, usada quando a paróquia ainda não enviou a logo. */
function Cross({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M16 5v22M9.5 11.5h13" />
    </svg>
  )
}

/**
 * Logo da paróquia num medalhão com aro dourado. Sem logo, mostra a cruz.
 * `size` controla o diâmetro em px.
 */
export function ParishMark({ logo, name, size = 72, className }: { logo?: string | null; name?: string; size?: number; className?: string }) {
  return (
    <span
      className={cn('relative inline-grid shrink-0 place-items-center rounded-full p-[3px]', className)}
      style={{ width: size, height: size, background: 'conic-gradient(from 210deg, #d4ab5f, #f3dca6, #d4ab5f, #a67a2c, #d4ab5f)' }}
    >
      <span className="grid size-full place-items-center overflow-hidden rounded-full bg-[#fffaf1] ring-2 ring-[#a67a2c]/20">
        {logo ? (
          <img src={logo} alt={name ? `Logo de ${name}` : 'Logo da paróquia'} className="size-full object-contain p-[9%]" />
        ) : (
          <Cross className="size-[52%] text-[#7b1626]" />
        )}
      </span>
    </span>
  )
}
