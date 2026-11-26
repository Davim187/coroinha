import { loginSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate } from 'react-router-dom'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/auth'
import { errorMessage } from '@/lib/mutation'

export function LoginPage() {
  const { user, login } = useAuth()
  const [failure, setFailure] = useState<string | null>(null)
  const form = useForm<{ email: string; password: string }>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  if (user) return <Navigate to="/" replace />

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section
        className="relative hidden overflow-hidden bg-[#0b1a33] p-14 text-white lg:flex lg:flex-col lg:justify-between"
        style={{
          backgroundImage:
            'radial-gradient(90% 70% at 10% 0%, rgb(201 169 95 / 0.16), transparent 60%), radial-gradient(70% 60% at 100% 100%, rgb(64 104 170 / 0.22), transparent 60%)',
        }}
      >
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-24 -bottom-24 size-[520px] text-white/[0.035]" fill="none" stroke="currentColor" strokeWidth="1">
          {Array.from({ length: 9 }, (_, index) => (
            <circle key={index} cx="200" cy="200" r={40 + index * 20} />
          ))}
          <path d="M200 40v320M120 140h160" strokeWidth="6" />
        </svg>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#c9a95f] text-[#0b1a33]">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 3v18M7 8h10" />
            </svg>
          </span>
          <span className="font-display text-2xl">Coroinhas</span>
        </div>
        <div className="relative max-w-lg">
          <h1 className="font-display text-[46px] leading-[1.08]">Quem serve no altar, quando e como — tudo num lugar só.</h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/65">
            Escalas das celebrações, presença, rifas, arrecadações e reuniões da coordenação da pastoral.
          </p>
        </div>
        <p className="text-xs text-white/40">Uso interno da coordenação da pastoral.</p>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <form
          className="w-full max-w-[360px]"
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
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid size-9 place-items-center rounded-[10px] bg-[#c9a95f] text-[#0b1a33]">
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M12 3v18M7 8h10" />
              </svg>
            </span>
            <span className="font-display text-xl text-ink">Coroinhas</span>
          </div>
          <h2 className="font-display text-[34px] leading-tight text-ink">Entrar</h2>
          <p className="mt-1.5 mb-8 text-sm text-muted">Use o e-mail e a senha cadastrados pelo administrador.</p>
          {failure ? (
            <div role="alert" className="mb-5 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
              {failure}
            </div>
          ) : null}
          <div className="grid gap-4">
            <Field label="E-mail" error={form.formState.errors.email?.message}>
              <Input type="email" autoComplete="username" autoFocus {...form.register('email')} className="h-10" />
            </Field>
            <Field label="Senha" error={form.formState.errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...form.register('password')} className="h-10" />
            </Field>
            <Button type="submit" size="lg" className="mt-2" loading={form.formState.isSubmitting}>
              Entrar
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
