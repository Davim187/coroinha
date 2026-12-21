import { USER_ROLE_LABELS, PERMISSION_LABELS, type AuthUser } from '@coroinha/contracts'
import { changePasswordSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import type { Resolver } from 'react-hook-form'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Field } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/auth'
import { api, setAccessToken } from '@/lib/api'
import { errorMessage } from '@/lib/mutation'

type Form = { currentPassword: string; newPassword: string }

export function AccountPage() {
  const { user, setUser } = useAuth()
  const form = useForm<Form>({
    resolver: zodResolver(changePasswordSchema) as Resolver<Form>,
    defaultValues: { currentPassword: '', newPassword: '' },
  })
  if (!user) return null
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Minha conta" description="Seu perfil de acesso é definido por um administrador. Aqui você troca a sua senha." />
      <div className="grid grid-cols-1 gap-5">
        <Card className="flex items-center gap-4 p-5">
          <Avatar name={user.name} className="size-14 rounded-tile text-lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-ink">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
            <p className="mt-1 text-sm text-ink-2">{USER_ROLE_LABELS[user.role]}</p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Trocar senha" description="Depois de trocar, as outras sessões abertas são encerradas." />
          <form
            className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                const result = await api<{ accessToken: string; user: AuthUser }>('/api/auth/password', {
                  method: 'POST',
                  body: JSON.stringify(values),
                })
                setAccessToken(result.accessToken)
                setUser(result.user)
                form.reset()
                toast.success('Senha atualizada.')
              } catch (error) {
                toast.error(errorMessage(error, 'Não foi possível atualizar a senha.'))
              }
            })}
          >
            <Field label="Senha atual" error={form.formState.errors.currentPassword?.message}>
              <Input type="password" autoComplete="current-password" {...form.register('currentPassword')} />
            </Field>
            <Field label="Nova senha" hint="Ao menos 10 caracteres, com letras e números." error={form.formState.errors.newPassword?.message}>
              <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
            </Field>
            <div className="sm:col-span-2">
              <Button type="submit" loading={form.formState.isSubmitting}>
                Salvar nova senha
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="O que você pode fazer" description="Permissões liberadas para a sua conta." />
          <ul className="grid grid-cols-1 gap-x-6 gap-y-2 px-5 pb-5 text-sm text-ink-2 sm:grid-cols-2">
            {user.permissions.map((permission) => (
              <li key={permission} className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-link" strokeWidth={2.25} />
                {PERMISSION_LABELS[permission]}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
