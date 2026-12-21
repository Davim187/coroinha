import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

/*
 * A ação principal de cada tela é azul-cobalto. O ocre (`accent`) só aparece sobre um
 * painel de azulejo, onde o azul não teria contraste.
 */
export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-field font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-brand text-brand-ink hover:bg-brand-hover',
        accent: 'bg-accent text-accent-ink hover:bg-accent-hover',
        outline: 'border border-line-strong bg-surface text-ink hover:border-link/50 hover:bg-surface-2',
        ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        soft: 'bg-surface-2 text-ink hover:bg-surface-3',
        danger: 'bg-danger text-white hover:brightness-110 dark:text-[#3a0a16]',
        'danger-ghost': 'text-danger hover:bg-danger-soft',
        link: 'h-auto rounded-none px-0 text-link underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 text-[15px]',
        sm: 'h-9 px-3 text-sm',
        lg: 'h-12 px-6 text-base',
        icon: 'size-10',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }

export function Button({ className, variant, size, asChild = false, loading, disabled, children, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      type={asChild ? undefined : (props.type ?? 'button')}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <LoaderCircle className="animate-spin" /> : null}
          {children}
        </>
      )}
    </Comp>
  )
}
