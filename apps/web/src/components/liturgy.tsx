import { liturgicalDay, liturgicalYear, liturgyOf, LITURGICAL_COLOR_LABELS, type LiturgicalColor } from '@coroinha/contracts'
import { dayParts, formatDateShort, plural } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Cor cheia, para faixas e marcadores. O branco leva um friso dourado, como nos paramentos, para não sumir no fundo. */
export const liturgicalSwatch: Record<LiturgicalColor, string> = {
  VERDE: 'bg-lit-verde',
  ROXO: 'bg-lit-roxo',
  BRANCO: 'bg-white shadow-[inset_0_0_0_1.5px_var(--lit-branco)]',
  VERMELHO: 'bg-lit-vermelho',
  ROSA: 'bg-lit-rosa',
}

const tinted: Record<LiturgicalColor, string> = {
  VERDE: 'bg-lit-verde-soft text-lit-verde-ink',
  ROXO: 'bg-lit-roxo-soft text-lit-roxo-ink',
  BRANCO: 'bg-lit-branco-soft text-lit-branco-ink shadow-[inset_0_0_0_1.5px_var(--lit-branco)]',
  VERMELHO: 'bg-lit-vermelho-soft text-lit-vermelho-ink',
  ROSA: 'bg-lit-rosa-soft text-lit-rosa-ink',
}

/** Para usar no meio de uma frase: "cor roxa". */
export const liturgicalColorPhrase: Record<LiturgicalColor, string> = {
  VERDE: 'cor verde',
  ROXO: 'cor roxa',
  BRANCO: 'cor branca',
  VERMELHO: 'cor vermelha',
  ROSA: 'cor rosa',
}

/** Data em azulejo: a faixa de cima e o fundo têm a cor litúrgica da celebração. */
export function CelebrationDate({ date, time, className }: { date: string; time: string; className?: string }) {
  const parts = dayParts(date)
  const { color } = liturgyOf(date, time)
  return (
    <span className={cn('relative grid h-14 w-[52px] shrink-0 content-center justify-items-center overflow-hidden rounded-tile pt-1 leading-none', tinted[color], className)}>
      <span aria-hidden className={cn('absolute inset-x-0 top-0 h-[5px]', color === 'BRANCO' ? 'bg-lit-branco' : liturgicalSwatch[color])} />
      <span className="text-[13px] font-semibold">{parts.month}</span>
      <span className="mt-0.5 font-figure text-[21px]">{parts.day}</span>
      <span className="sr-only">, {liturgicalColorPhrase[color]}</span>
    </span>
  )
}

/** Cor e nome do dia, por escrito: ninguém depende só da cor para saber o paramento. */
export function LiturgyTag({ date, time, className }: { date: string; time: string; className?: string }) {
  const day = liturgyOf(date, time)
  return (
    <span className={cn('inline-flex min-h-7 items-center gap-2 rounded-mark px-2.5 py-0.5 text-[15px]', tinted[day.color], className)}>
      <span aria-hidden className={cn('size-3 shrink-0 rounded-[3px]', liturgicalSwatch[day.color])} />
      <span>
        <span className="font-semibold">{LITURGICAL_COLOR_LABELS[day.color]}</span>
        <span>, {day.title}</span>
      </span>
    </span>
  )
}

/**
 * O ano litúrgico numa régua, do Advento a Cristo Rei, com cada tempo na sua cor e na sua
 * proporção. O texto ao lado diz o mesmo para quem não enxerga a régua.
 */
export function YearRibbon({ date, className }: { date: string; className?: string }) {
  const day = liturgicalDay(date)
  const { segments, index, next } = liturgicalYear(date)
  const length = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1
  return (
    <div className={className}>
      <p className="text-base text-ink-2">
        <span className="font-semibold text-ink">{day.title}</span>, {liturgicalColorPhrase[day.color]}.
        {next ? ` ${next.inDays === 1 ? 'Amanhã' : `Em ${plural(next.inDays, 'dia', 'dias')}`} começa ${next.season === 'LENT' ? 'a' : 'o'} ${next.label}, ${liturgicalColorPhrase[next.color]}.` : null}
      </p>
      <ol className="mt-2.5 flex items-end gap-[3px]" aria-hidden>
        {segments.map((segment, position) => {
          const days = length(segment.start, segment.end)
          const current = position === index
          return (
            <li
              key={segment.start}
              title={`${segment.label}, de ${formatDateShort(segment.start)} a ${formatDateShort(segment.end)}`}
              className={cn('relative min-w-2.5 rounded-[3px]', liturgicalSwatch[segment.color], current ? 'h-4' : 'h-3')}
              style={{ flexGrow: days, flexBasis: 0 }}
            >
              {current ? (
                <span
                  className="absolute -inset-y-1 w-[3px] rounded-[2px] bg-ink ring-2 ring-bg"
                  style={{ left: `calc(${((length(segment.start, date) - 0.5) / days) * 100}% - 1.5px)` }}
                />
              ) : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
