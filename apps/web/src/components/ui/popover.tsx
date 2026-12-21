import * as PopoverPrimitive from '@radix-ui/react-popover'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger
export const PopoverAnchor = PopoverPrimitive.Anchor

export function PopoverContent({ children, className, align = 'start', onOpenAutoFocus }: { children: ReactNode; className?: string; align?: 'start' | 'center' | 'end'; onOpenAutoFocus?: (event: Event) => void }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={6}
        onOpenAutoFocus={onOpenAutoFocus}
        className={cn('z-50 w-(--radix-popover-trigger-width) min-w-64 origin-(--radix-popover-content-transform-origin) animate-menu rounded-tile border border-line bg-surface p-1.5 shadow-float', className)}
      >
        {children}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  )
}
