import { formatRanges, type RaffleDetail } from '@coroinha/contracts'
import { cn } from '@/lib/utils'

/** De quem é cada cartela, bloco por bloco. */
export function TicketsByBook({ campaign }: { campaign: RaffleDetail }) {
  const owners = campaign.participants.flatMap((person) => person.ranges.map((range) => ({ ...range, person })))
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {campaign.books.map((book) => {
        const inside = owners
          .filter((item) => item.start <= book.lastNumber && book.firstNumber <= item.end)
          .sort((left, right) => left.start - right.start)
        return (
          <section key={book.id} className="panel">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <p className="font-semibold text-ink">Bloco {book.number}</p>
              <span className="tabular text-sm text-muted">{formatRanges([{ start: book.firstNumber, end: book.lastNumber }])}</span>
            </header>
            <ul className="px-1 py-1">
              {inside.map((item) => {
                const start = Math.max(item.start, book.firstNumber)
                const end = Math.min(item.end, book.lastNumber)
                const state = item.person.lost ? 'text-danger' : item.person.settled ? 'text-success' : 'text-warning'
                return (
                  <li key={`${item.person.id}-${item.start}`} className="flex items-center gap-3 rounded-field px-3 py-1.5 text-sm">
                    <span className="tabular w-24 shrink-0 text-ink-2">{formatRanges([{ start, end }])}</span>
                    <span className="min-w-0 flex-1 truncate text-ink">{item.person.name}</span>
                    <span className={cn('shrink-0 text-sm', state)}>{item.person.lost ? 'Perdeu' : item.person.settled ? 'Prestou' : 'Falta'}</span>
                  </li>
                )
              })}
              {inside.length === 0 ? <li className="px-3 py-3 text-sm text-muted">Nenhuma cartela entregue.</li> : null}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
