import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const DropdownMenu = Menu.Root
export const DropdownTrigger = Menu.Trigger

export function DropdownContent({ children, align = 'end', side, className }: { children: ReactNode; align?: 'start' | 'end' | 'center'; side?: 'top' | 'bottom'; className?: string }) {
  return (
    <Menu.Portal>
      <Menu.Content
        align={align}
        side={side}
        sideOffset={6}
        className={cn('z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) animate-menu rounded-tile border border-line bg-surface p-1.5 shadow-float', className)}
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
        'flex h-10 cursor-pointer items-center gap-2.5 rounded-mark px-3 text-[15px] outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-surface-2 [&_svg]:size-4 [&_svg]:text-muted',
        danger ? 'text-danger data-highlighted:bg-danger-soft [&_svg]:text-danger' : 'text-ink',
      )}
    >
      {asChild ? children : <span className="flex items-center gap-2.5">{icon}{children}</span>}
    </Menu.Item>
  )
}

export function DropdownLabel({ children }: { children: ReactNode }) {
  return <Menu.Label className="px-3 pt-2 pb-1 text-[13px] font-semibold text-muted">{children}</Menu.Label>
}

export function DropdownSeparator() {
  return <Menu.Separator className="my-1 h-px bg-line" />
}
