import { LITURGICAL_ROLES, type CelebrationDetail, type LiturgicalRole } from '@coroinha/contracts'

export type Slot = { coroinhaId: string; name: string; overrideReason: string } | null
export type Slots = Record<LiturgicalRole, Slot>

export function slotsFrom(celebration: CelebrationDetail): Slots {
  return Object.fromEntries(
    LITURGICAL_ROLES.map((role) => {
      const found = celebration.assignments.find((item) => item.role === role)
      return [role, found ? { coroinhaId: found.coroinhaId, name: found.coroinhaName, overrideReason: found.overrideReason ?? '' } : null]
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
