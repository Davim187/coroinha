import { useSyncExternalStore } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'

const KEY = 'coroinha-theme'
const listeners = new Set<() => void>()
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null

function read(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(preference = read()) {
  const dark = preference === 'dark' || (preference === 'system' && Boolean(media?.matches))
  document.documentElement.classList.toggle('dark', dark)
}

export function setTheme(preference: ThemePreference) {
  try {
    if (preference === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, preference)
  } catch {
    // Sem armazenamento: o tema vale só para esta sessão.
  }
  applyTheme(preference)
  listeners.forEach((listener) => listener())
}

media?.addEventListener('change', () => applyTheme())

export function useTheme() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => 'system' as ThemePreference,
  )
}
