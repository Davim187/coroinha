import { loginSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate } from 'react-router-dom'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LiturgicalPattern } from '@/components/liturgical-pattern'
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
    <div className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr]">
      <section className="relative overflow-hidden bg-field text-field-ink">
        <LiturgicalPattern className="absolute inset-0 max-lg:hidden" size={88} />
        <LiturgicalPattern className="h-28 lg:hidden" size={56} />
        <div className="relative bg-rail px-6 pt-6 pb-8 max-lg:-mt-1 lg:absolute lg:inset-x-0 lg:bottom-0 lg:px-14 lg:pt-10 lg:pb-14">
          <ParishMark logo={brand.data?.parishLogo} name={brand.data?.parishName} size={84} className="-mt-14 lg:-mt-20" />
          <h1 className="mt-5 max-w-[20ch] font-display text-[28px] leading-[1.12] sm:text-[34px] lg:text-[42px]">{brand.data?.parishName ?? 'Coroinhas'}</h1>
          <p className="mt-3 max-w-[46ch] text-base text-field-muted lg:text-[17px]">
            Escalas, presença, rifas, arrecadações e reuniões da pastoral dos coroinhas.
          </p>
        </div>
      </section>

      <section className="flex justify-center px-5 py-10 lg:items-center lg:px-10">
        <form
          className="w-full max-w-[380px]"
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
          <h2 className="font-display text-[32px] leading-tight text-ink">Entrar</h2>
          <p className="mt-1.5 mb-7 text-base text-muted">Use o e-mail e a senha cadastrados pelo administrador.</p>
          {failure ? (
            <div role="alert" className="mb-5 rounded-field bg-danger-soft px-4 py-3 text-[15px] text-danger">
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
