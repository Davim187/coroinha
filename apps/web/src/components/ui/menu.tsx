import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const DropdownMenu = Menu.Root
export const DropdownTrigger = Menu.Trigger

export function DropdownContent({ children, align = 'end', className }: { children: ReactNode; align?: 'start' | 'end' | 'center'; className?: string }) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={align}
        sideOffset={6}
        className={cn('z-50 min-w-52 animate-fade rounded-xl border border-line bg-surface p-1 shadow-md', className)}
      >
        {children}
      </Menu.Content>
    </Menu.Portal>
  )
}

export function DropdownItem({
  children,
  icon,
  onSelect,
  danger,
  disabled,
  asChild,
}: {
  children: ReactNode
  icon?: ReactNode
  onSelect?: (event: Event) => void
  danger?: boolean
  disabled?: boolean
  asChild?: boolean
}) {
  return (
    <Menu.Item
      asChild={asChild}
      disabled={disabled}
      onSelect={onSelect}
      className={cn(
        'flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted',
        danger ? 'text-danger data-highlighted:bg-danger-soft [&_svg]:text-danger' : 'text-ink',
      )}
    >
      {asChild ? children : <span className="flex items-center gap-2.5">{icon}{children}</span>}
    </Menu.Item>
  )
}

export function DropdownLabel({ children }: { children: ReactNode }) {
  return <Menu.Label className="px-2.5 pt-2 pb-1 eyebrow">{children}</Menu.Label>
}

export function DropdownSeparator() {
  return <Menu.Separator className="my-1 h-px bg-line" />
}
