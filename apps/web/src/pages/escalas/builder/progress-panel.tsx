import { ROLE_LABELS, type CelebrationDetail, type LiturgicalRole, type ScaleStatus } from '@coroinha/contracts'
import { Check, SlidersHorizontal, WandSparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import type { Slots } from './slots'

const steps: { status: ScaleStatus; label: string; hint: string }[] = [
  { status: 'DRAFT', label: 'Em preparação', hint: 'Preencha as funções' },
  { status: 'PUBLISHED', label: 'Publicada', hint: 'Avise os coroinhas' },
  { status: 'COMPLETED', label: 'Concluída', hint: 'Presença registrada' },
]

function Stepper({ status }: { status: ScaleStatus }) {
  const current = steps.findIndex((step) => step.status === status)
  return (
    <ol className="flex items-stretch gap-1.5" aria-label="Etapas da escala">
      {steps.map((step, index) => {
        const done = index < current
        const active = index === current
        return (
          <li key={step.status} className="flex-1" aria-current={active ? 'step' : undefined}>
            <div className={cn('h-1.5 rounded-[3px]', done || active ? 'bg-brand' : 'bg-surface-3')} />
            <div className="mt-2 flex items-center gap-1.5">
              {done ? <Check className="size-4 text-link" /> : null}
              <span className={cn('text-[15px]', active ? 'font-bold text-ink' : done ? 'font-medium text-ink-2' : 'text-muted')}>{step.label}</span>
            </div>
            <p className="hidden text-sm text-muted sm:block">{step.hint}</p>
          </li>
        )
      })}
    </ol>
  )
}

function RolesPopover({ celebration, saved, pending, onToggle }: { celebration: CelebrationDetail; saved: Slots; pending: boolean; onToggle: (role: LiturgicalRole) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal />
          Funções
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <p className="px-2 pt-1 pb-2 text-[15px] text-muted">Desmarque as funções que não serão usadas nesta celebração.</p>
        {celebration.roles.map((role) => {
          const assigned = role.enabled && Boolean(saved[role.role])
          return (
            <Checkbox
              key={role.role}
              className="rounded-mark px-2 py-2 hover:bg-surface-2"
              checked={role.enabled}
              disabled={pending || assigned}
              onChange={() => onToggle(role.role)}
              label={ROLE_LABELS[role.role]}
              description={assigned ? 'Tire o coroinha antes de desativar.' : undefined}
            />
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

/** Etapa da escala, quantas funções têm nome e os atalhos para preencher. */
export function ProgressPanel({
  celebration,
  saved,
  filled,
  total,
  editable,
  suggesting,
  onSuggest,
  togglingRole,
  onToggleRole,
}: {
  celebration: CelebrationDetail
  saved: Slots
  filled: number
  total: number
  editable: boolean
  suggesting: boolean
  onSuggest: () => void
  togglingRole: boolean
  onToggleRole: (role: LiturgicalRole) => void
}) {
  return (
    <div className="panel mb-6 grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1fr_auto] lg:items-center lg:gap-8">
      <Stepper status={celebration.status} />
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4 lg:border-0 lg:pt-0">
        <p className="tabular text-base text-ink-2">
          <span className="font-figure text-2xl text-ink">{filled}</span> de {total} funções
        </p>
        {editable ? (
          <div className="flex flex-wrap gap-2">
            {filled < total ? (
              <Button variant="soft" onClick={onSuggest} loading={suggesting}>
                {suggesting ? null : <WandSparkles />}
                Sugerir nomes
              </Button>
            ) : null}
            <RolesPopover celebration={celebration} saved={saved} pending={togglingRole} onToggle={onToggleRole} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
