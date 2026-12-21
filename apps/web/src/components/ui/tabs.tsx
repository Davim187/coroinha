import * as TabsPrimitive from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const Tabs = TabsPrimitive.Root
export const TabsContent = ({ value, children, className }: { value: string; children: ReactNode; className?: string }) => (
  <TabsPrimitive.Content value={value} className={cn('animate-fade outline-none', className)}>
    {children}
  </TabsPrimitive.Content>
)

export function TabsList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <TabsPrimitive.List
      className={cn('flex max-w-full gap-3 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]', className)}
    >
      {children}
    </TabsPrimitive.List>
  )
}

export function TabsTrigger({ value, children, count }: { value: string; children: ReactNode; count?: number }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className="group relative flex h-11 shrink-0 items-center gap-2 rounded-mark px-1.5 first:pl-0 text-[15px] font-semibold text-muted transition-colors duration-150 after:absolute after:inset-x-1.5 after:bottom-0 first:after:left-0 after:h-[3px] after:rounded-t-[3px] hover:text-ink data-[state=active]:text-link data-[state=active]:after:bg-link focus-visible:bg-brand-soft focus-visible:outline-offset-[-2px]"
    >
      {children}
      {count !== undefined ? (
        <span className="tabular rounded-mark bg-surface-3 px-1.5 py-px text-[13px] font-bold text-ink-2 group-data-[state=active]:bg-brand group-data-[state=active]:text-brand-ink">
          {count}
        </span>
      ) : null}
    </TabsPrimitive.Trigger>
  )
}
