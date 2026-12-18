import { loginSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate } from 'react-router-dom'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ParishMark } from '@/components/parish-mark'
import { useAuth } from '@/features/auth'
import { useBrand } from '@/lib/brand'
import { errorMessage } from '@/lib/mutation'

export function LoginPage() {
  const { user, login } = useAuth()
  const brand = useBrand()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm<{ email: string; password: string }>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  if (user) return <Navigate to="/" replace />

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative flex flex-col items-center overflow-hidden border-rail-line bg-rail px-6 max-lg:border-b lg:border-r pt-10 pb-12 text-center text-rail-ink lg:justify-between lg:px-14 lg:py-14">
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-28 -bottom-28 hidden size-[560px] text-rail-gold/[0.12] lg:block" fill="none" stroke="currentColor">
          {Array.from({ length: 24 }, (_, index) => {
            const angle = (index / 24) * Math.PI * 2
            return <path key={index} d={`M${200 + Math.cos(angle) * 70} ${200 + Math.sin(angle) * 70}L${200 + Math.cos(angle) * 190} ${200 + Math.sin(angle) * 190}`} strokeWidth={index % 2 ? 1.5 : 3} />
          })}
          <circle cx="200" cy="200" r="56" strokeWidth="3" />
        </svg>
        <div className="relative flex flex-col items-center">
          <ParishMark logo={brand.data?.parishLogo} name={brand.data?.parishName} size={104} className="shadow-[0_14px_30px_-14px_rgb(60_30_10/0.55)] max-lg:size-[84px]!" />
          <p className="mt-5 max-w-sm font-display text-[18px] leading-snug lg:text-[21px]">{brand.data?.parishName ?? 'Coroinhas'}</p>
        </div>
        <div className="relative hidden max-w-xl lg:block">
          <div className="mx-auto mb-7 flex w-56 items-center gap-3 text-rail-gold" aria-hidden>
            <span className="h-px flex-1 bg-current/70" />
            <svg viewBox="0 0 16 22" className="h-5 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M8 1v20M2 7h12" />
            </svg>
            <span className="h-px flex-1 bg-current/70" />
          </div>
          <h1 className="font-display text-[38px] leading-[1.15] xl:text-[44px]">Quem serve no altar, quando e como — tudo num lugar só.</h1>
          <p className="mx-auto mt-6 max-w-md text-[16px] leading-relaxed text-rail-muted">
            Escalas das celebrações, presença, rifas, arrecadações e reuniões da coordenação da pastoral.
          </p>
        </div>
        <p className="relative hidden text-[13px] text-rail-muted lg:block">Uso interno da coordenação da pastoral.</p>
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-accent/80" />
      </section>

      <section className="flex justify-center px-5 py-10 lg:items-center lg:px-6 lg:py-16">
        <form
          className="w-full max-w-[400px] rounded-card bg-surface p-7 shadow-md ring-1 ring-line/70 sm:p-9 dark:ring-line"
          noValidate
          onSubmit={form.handleSubmit(async (values) => {
            setFailure(null)
            try {
              await login(values.email, values.password)
            } catch (error) {
              setFailure(errorMessage(error, 'Não foi possível entrar.'))
            }
          })}
        >
          <h2 className="font-display text-[30px] leading-tight text-ink">Entrar</h2>
          <p className="mt-1.5 mb-7 text-[15px] text-muted">Use o e-mail e a senha cadastrados pelo administrador.</p>
          {failure ? (
            <div role="alert" className="mb-5 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
              {failure}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4">
            <Field label="E-mail" error={form.formState.errors.email?.message}>
              <Input type="email" autoComplete="username" autoFocus {...form.register('email')} />
            </Field>
            <Field label="Senha" error={form.formState.errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...form.register('password')} />
            </Field>
            <Button type="submit" size="lg" className="mt-3 w-full" loading={form.formState.isSubmitting}>
              Entrar
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
