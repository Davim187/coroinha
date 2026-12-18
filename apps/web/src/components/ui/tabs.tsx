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
      className={cn('flex w-fit max-w-full gap-1 overflow-x-auto overflow-y-hidden rounded-full bg-surface-2 p-1 [scrollbar-width:none]', className)}
    >
      {children}
    </TabsPrimitive.List>
  )
}

export function TabsTrigger({ value, children, count }: { value: string; children: ReactNode; count?: number }) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className="group flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-muted transition-[background-color,color,box-shadow] duration-200 hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-sm"
    >
      {children}
      {count !== undefined ? (
        <span className="tabular rounded-full bg-surface-3 px-2 py-px text-[11px] font-bold text-ink-2 group-data-[state=active]:bg-brand group-data-[state=active]:text-brand-ink">
          {count}
        </span>
      ) : null}
    </TabsPrimitive.Trigger>
  )
}
