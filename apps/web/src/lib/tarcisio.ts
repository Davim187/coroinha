import { useSyncExternalStore } from 'react'

/** Reações do São Tarcísio a algo que aconteceu no sistema. */
export type TarcisioReaction = 'celebrate' | 'worry'

type Prefs = { hidden: boolean; x: number | null; y: number | null }

const KEY = 'coroinha-tarcisio'
const prefsListeners = new Set<() => void>()
const reactionListeners = new Set<(reaction: TarcisioReaction) => void>()

function load(): Prefs {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Prefs> | null
    return { hidden: Boolean(value?.hidden), x: typeof value?.x === 'number' ? value.x : null, y: typeof value?.y === 'number' ? value.y : null }
  } catch {
    return { hidden: false, x: null, y: null }
  }
}

let prefs = load()

function save(next: Partial<Prefs>) {
  prefs = { ...prefs, ...next }
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // Sem armazenamento: vale só para esta sessão.
  }
  prefsListeners.forEach((listener) => listener())
}

export function useTarcisioPrefs() {
  return useSyncExternalStore(
    (listener) => {
      prefsListeners.add(listener)
      return () => prefsListeners.delete(listener)
    },
    () => prefs,
  )
}

export function setTarcisioHidden(hidden: boolean) {
  save({ hidden })
}

export function setTarcisioPosition(x: number, y: number) {
  save({ x: Math.round(x), y: Math.round(y) })
}

/** Avisa o São Tarcísio para comemorar ou se preocupar (chamado pelos toasts de ação). */
export function tarcisioReact(reaction: TarcisioReaction) {
  reactionListeners.forEach((listener) => listener(reaction))
}

export function onTarcisioReaction(listener: (reaction: TarcisioReaction) => void) {
  reactionListeners.add(listener)
  return () => {
    reactionListeners.delete(listener)
  }
}
