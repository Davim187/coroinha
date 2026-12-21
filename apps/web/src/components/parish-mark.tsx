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
 * Logo da paróquia num azulejo branco com aro ocre. Sem logo, mostra a cruz.
 * `size` controla o lado em px.
 */
export function ParishMark({ logo, name, size = 72, className }: { logo?: string | null; name?: string; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center overflow-hidden bg-white', className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.2), boxShadow: `0 0 0 ${size > 48 ? 3 : 2}px #f6b92f` }}
    >
      {logo ? <img src={logo} alt={name ? `Logo de ${name}` : 'Logo da paróquia'} className="size-full object-contain p-[8%]" /> : <Cross className="size-[58%] text-[#1f479f]" />}
    </span>
  )
}
