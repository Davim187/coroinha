import { ROLE_LABELS, sameCommunity, type ChapelRef, type LiturgicalRole, type ScaleAssignmentView } from '@coroinha/contracts'
import { TriangleAlert } from 'lucide-react'
import { ChapelTag } from '@/components/community'
import { CoroinhaPicker } from '@/components/coroinha-picker'
import { RoleIcon } from '@/components/liturgical-icons'
import { StatusBadge } from '@/components/status'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { Slot } from './slots'

/** Uma função da escala: o objeto que ela carrega, quem a assume e o que pede atenção. */
export function RoleCard({
  role,
  slot,
  assignment,
  repeated,
  canOverride,
  disabled,
  community,
  onChange,
}: {
  role: LiturgicalRole
  slot: Slot
  assignment?: ScaleAssignmentView
  repeated: boolean
  canOverride: boolean
  disabled: boolean
  /** Comunidade da celebração, quando há capelas cadastradas. */
  community?: ChapelRef | null
  onChange: (slot: Slot) => void
}) {
  const unchanged = slot?.coroinhaId === assignment?.coroinhaId
  const warnings = unchanged ? (assignment?.warnings ?? []) : []
  // Alguém chamado de outra comunidade leva a etiqueta da comunidade dele.
  const outsider = community !== undefined && slot?.chapel !== undefined && !sameCommunity(slot.chapel, community)
  return (
    <li className="grid grid-cols-[44px_1fr] gap-x-3.5 border-t border-line px-4 py-3.5 first:border-0 sm:px-5">
      <span className={cn('grid size-11 place-items-center self-end rounded-tile transition-colors duration-150', slot ? 'bg-brand text-brand-ink' : 'bg-surface-2 text-muted')}>
        <RoleIcon role={role} className="size-7" strokeWidth={1.5} />
      </span>
      <div className="min-w-0">
        <div className="mb-1 flex min-h-6 items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-ink">
            {ROLE_LABELS[role]}
            {outsider && slot ? <ChapelTag chapel={slot.chapel} matriz className="shrink" /> : null}
          </p>
          {assignment?.attendance && unchanged ? <StatusBadge kind="attendance" value={assignment.attendance} /> : !slot ? <span className="text-[15px] font-semibold text-warning">Vaga</span> : null}
        </div>
        <CoroinhaPicker
          value={slot ? { id: slot.coroinhaId, name: slot.name, chapel: slot.chapel } : null}
          disabled={disabled}
          invalid={repeated && !canOverride}
          community={community}
          onChange={(value) => onChange(value ? { coroinhaId: value.id, name: value.name, overrideReason: slot?.overrideReason ?? '', chapel: value.chapel } : null)}
        />
        {repeated && slot ? (
          canOverride ? (
            <Input
              className="mt-2"
              aria-label="Motivo para o mesmo coroinha em duas funções"
              placeholder="Por que em duas funções? (mín. 10 letras)"
              value={slot.overrideReason}
              onChange={(event) => onChange({ ...slot, overrideReason: event.target.value })}
            />
          ) : (
            <p className="mt-1.5 text-[15px] text-danger">Este coroinha já está em outra função.</p>
          )
        ) : null}
        {warnings.map((warning) => (
          <p key={warning} className="mt-1.5 flex gap-1.5 text-[15px] text-warning">
            <TriangleAlert className="mt-[3px] size-4 shrink-0" />
            {warning}
          </p>
        ))}
      </div>
    </li>
  )
}
