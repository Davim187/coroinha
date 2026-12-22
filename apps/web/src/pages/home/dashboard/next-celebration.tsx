import type { CelebrationSummary } from '@coroinha/contracts'
import { Link } from 'react-router-dom'
import { useCan } from '@/components/access'
import { LiturgicalPattern } from '@/components/liturgical-pattern'
import { Button } from '@/components/ui/button'
import { formatDateLong, relativeDay } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Um azulejo por função: cheio quando já tem nome, só o contorno quando é vaga. */
function RoleTiles({ filled, required }: { filled: number; required: number }) {
  return (
    <span className="flex gap-1.5" aria-hidden>
      {Array.from({ length: required }, (_, index) => (
        <span key={index} className={cn('size-4 rounded-[3px] border-[1.5px]', index < filled ? 'border-accent bg-accent' : 'border-field-muted/70')} />
      ))}
    </span>
  )
}

export function NextCelebration({ item }: { item: CelebrationSummary }) {
  const can = useCan()
  const missing = item.requiredRoles - item.filledRoles
  return (
    <section className="grid overflow-hidden rounded-card bg-field text-field-ink sm:grid-cols-[1fr_minmax(128px,30%)]">
      <LiturgicalPattern className="h-16 sm:order-2 sm:h-auto" />
      <div className="px-5 py-6 sm:px-7 sm:py-7">
        <h2 className="font-display text-[24px] leading-[1.15] sm:text-[28px]">{item.title}</h2>
        <p className="mt-2 max-w-[52ch] text-base text-field-muted">
          A próxima celebração é {relativeDay(item.date)}: {formatDateLong(item.date).replace(/ de \d{4}$/, '')}, às {item.time}
          {item.chapel ? `, ${item.chapel.name}` : ''}
          {item.location ? `, ${item.location}` : ''}.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <RoleTiles filled={item.filledRoles} required={item.requiredRoles} />
          <span className="text-base">
            {missing > 0 ? `Faltam ${missing} de ${item.requiredRoles} funções` : `As ${item.requiredRoles} funções têm nome`}
          </span>
        </div>
        <Button variant="accent" size="lg" className="mt-6" asChild>
          <Link to={`/escalas/${item.id}`}>{missing > 0 && can('scales.write') ? 'Montar escala' : 'Ver escala'}</Link>
        </Button>
      </div>
    </section>
  )
}
