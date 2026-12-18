import { CornerDownLeft, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { useCan } from './access'
import { navigation, quickActions, type NavItem } from './navigation'
import { Dialog } from './ui/dialog'
import * as DialogPrimitive from '@radix-ui/react-dialog'

function normalize(text: string) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Busca rápida (Ctrl+K) para ir a qualquer área ou iniciar um cadastro. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const can = useCan()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
    }
  }, [open])

  const groups = useMemo(() => {
    const allowed = (item: NavItem) => !item.permission || can(item.permission)
    const match = (item: NavItem) => normalize(`${item.label} ${item.keywords ?? ''}`).includes(normalize(q.trim()))
    return [
      { label: 'Ir para', items: navigation.flatMap((group) => group.items).filter(allowed).filter(match) },
      { label: 'Ações', items: quickActions.filter(allowed).filter(match) },
    ].filter((group) => group.items.length)
  }, [can, q])
  const flat = groups.flatMap((group) => group.items)

  function go(item: NavItem | undefined) {
    if (!item) return
    onOpenChange(false)
    navigate(item.to)
  }

  let index = -1
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 animate-fade bg-[#1f060c]/45" />
        <DialogPrimitive.Content className="fixed top-[14vh] left-1/2 z-50 w-[min(560px,calc(100%-2rem))] -translate-x-1/2 animate-menu overflow-hidden rounded-card border border-line bg-surface shadow-lg">
          <DialogPrimitive.Title className="sr-only">Busca rápida</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Digite para encontrar uma área ou ação.</DialogPrimitive.Description>
          <div className="flex items-center gap-3 border-b border-line px-5">
            <Search className="size-[18px] text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(event) => {
                setQ(event.target.value)
                setActive(0)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  setActive((current) => Math.min(current + 1, flat.length - 1))
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  setActive((current) => Math.max(current - 1, 0))
                } else if (event.key === 'Enter') {
                  event.preventDefault()
                  go(flat[active])
                }
              }}
              placeholder="Ir para… ou criar…"
              className="h-14 w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
            />
            <kbd className="rounded-full bg-surface-2 px-2.5 py-1 font-sans text-[11px] font-semibold text-muted">Esc</kbd>
          </div>
          <div className="max-h-[50vh] overflow-y-auto p-2">
            {groups.length === 0 ? <p className="px-3 py-8 text-center text-sm text-muted">Nada encontrado.</p> : null}
            {groups.map((group) => (
              <div key={group.label} className="mb-1">
                <p className="px-3 pt-2 pb-1 eyebrow">{group.label}</p>
                {group.items.map((item) => {
                  index += 1
                  const current = index
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onMouseEnter={() => setActive(current)}
                      onClick={() => go(item)}
                      className={cn('flex h-11 w-full items-center gap-3 rounded-full px-4 text-left text-[15px] text-ink', current === active && 'bg-brand-soft text-brand dark:text-ink')}
                    >
                      <item.icon className="size-[18px] text-accent-strong" strokeWidth={1.75} />
                      <span className="flex-1">{item.label}</span>
                      {current === active ? <CornerDownLeft className="size-3.5 text-muted" /> : null}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  )
}
