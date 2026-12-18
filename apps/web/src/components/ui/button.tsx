import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { LoaderCircle } from 'lucide-react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

/*
 * Botões em pílula. A ação principal de cada tela é dourada; o bordô marca decisões
 * de peso (publicar, confirmar). Rótulos dos botões cheios em caixa alta espaçada.
 */
export const buttonVariants = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-accent text-accent-ink uppercase tracking-[0.07em] shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_6px_14px_-8px_hsl(var(--shadow-color)/0.55)] hover:bg-accent-hover',
        accent:
          'bg-brand text-brand-ink uppercase tracking-[0.07em] shadow-[0_6px_14px_-8px_hsl(var(--shadow-color)/0.6)] hover:bg-brand-hover',
        outline: 'border border-line-strong bg-surface text-ink uppercase tracking-[0.07em] hover:border-brand/40 hover:bg-surface-2',
        ghost: 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        soft: 'bg-surface-2 text-ink uppercase tracking-[0.07em] hover:bg-surface-3',
        danger: 'bg-danger text-white uppercase tracking-[0.07em] hover:brightness-110 dark:text-[#2a0a10]',
        'danger-ghost': 'text-danger hover:bg-danger-soft',
        link: 'h-auto rounded-none px-0 text-brand underline-offset-4 hover:underline dark:text-accent-strong',
      },
      size: {
        default: 'h-10 px-5 text-[12.5px] [&:not(.uppercase)]:text-sm',
        sm: 'h-8 px-3.5 text-[11.5px] [&:not(.uppercase)]:text-[13px]',
        lg: 'h-12 px-7 text-[13.5px] [&:not(.uppercase)]:text-[15px]',
        icon: 'size-10',
        'icon-sm': 'size-8',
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
