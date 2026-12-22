import { LITURGICAL_ROLES, type CelebrationDetail, type ChapelRef, type LiturgicalRole } from '@coroinha/contracts'

/** Quem ocupa uma função. `chapel` é a comunidade do coroinha; undefined quando não se sabe. */
export type Slot = { coroinhaId: string; name: string; overrideReason: string; chapel?: ChapelRef | null } | null
export type Slots = Record<LiturgicalRole, Slot>

export function slotsFrom(celebration: CelebrationDetail): Slots {
  return Object.fromEntries(
    LITURGICAL_ROLES.map((role) => {
      const found = celebration.assignments.find((item) => item.role === role)
      return [
        role,
        found ? { coroinhaId: found.coroinhaId, name: found.coroinhaName, overrideReason: found.overrideReason ?? '', chapel: found.coroinhaChapel } : null,
      ]
    }),
  ) as Slots
}

export function sameSlots(left: Slots, right: Slots) {
  return LITURGICAL_ROLES.every(
    (role) => (left[role]?.coroinhaId ?? '') === (right[role]?.coroinhaId ?? '') && (left[role]?.overrideReason ?? '') === (right[role]?.overrideReason ?? ''),
  )
}

/** Quem aparece em mais de uma função. */
export function repeatedPeople(ids: string[]) {
  return new Set(ids.filter((value, index) => ids.indexOf(value) !== index))
}
