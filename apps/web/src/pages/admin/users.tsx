import {
  DEFAULT_PERMISSIONS,
  PERMISSION_LABELS,
  USER_ROLE_LABELS,
  USER_ROLES,
  type Paginated,
  type Permission,
  type UserRole,
  type UserView,
} from '@coroinha/contracts'
import { passwordSchema } from '@coroinha/validators'
import { useQuery } from '@tanstack/react-query'
import { KeyRound, Plus, UserCog } from 'lucide-react'
import { useEffect, useState } from 'react'
import { RequirePermission } from '@/components/access'
import { Table, Td, Th } from '@/components/data'
import { Field } from '@/components/form'
import { PageHeader, Toolbar } from '@/components/layout'
import { SearchBox } from '@/components/search-box'
import { EmptyState, QueryBoundary } from '@/components/states'
import { StatusBadge } from '@/components/status'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Dialog, SheetContent } from '@/components/ui/dialog'
import { Checkbox, Input, Select } from '@/components/ui/input'
import { useAuth } from '@/features/auth'
import { api, withQuery } from '@/lib/api'
import { json, useAction } from '@/lib/mutation'

const groups: { title: string; permissions: Permission[] }[] = [
  { title: 'Coroinhas', permissions: ['coroinhas.read', 'coroinhas.write'] },
  { title: 'Escalas e presença', permissions: ['scales.read', 'scales.write', 'scales.override', 'attendance.write'] },
  { title: 'Rifas', permissions: ['raffles.read', 'raffles.write'] },
  { title: 'Arrecadações', permissions: ['fundraising.read', 'fundraising.write'] },
  { title: 'Agenda', permissions: ['meetings.read', 'meetings.write'] },
  { title: 'Gestão', permissions: ['reports.read', 'users.manage', 'settings.manage'] },
]

export function UsersPage() {
  return (
    <RequirePermission permission="admin">
      <Users />
    </RequirePermission>
  )
}

function Users() {
  const [q, setQ] = useState('')
  const [sheet, setSheet] = useState<{ editing: UserView | null } | null>(null)
  const query = useQuery({ queryKey: ['users', q], queryFn: () => api<Paginated<UserView>>(withQuery('/api/users', { q, pageSize: 100 })) })
  return (
    <div>
      <PageHeader
        title="Usuários"
        description="Quem acessa o sistema e o que cada um pode fazer. Só administradores mexem aqui."
        actions={
          <Button onClick={() => setSheet({ editing: null })}>
            <Plus />
            Novo usuário
          </Button>
        }
      />
      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome ou e-mail" />
      </Toolbar>
      <QueryBoundary query={query} isEmpty={query.data?.items.length === 0} empty={<EmptyState icon={UserCog} title="Nenhum usuário encontrado" />}>
        <Table>
          <thead>
            <tr>
              <Th>Nome</Th>
              <Th className="hidden md:table-cell">Perfil</Th>
              <Th className="hidden lg:table-cell">Permissões</Th>
              <Th>Situação</Th>
              <Th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {query.data?.items.map((user) => (
              <tr key={user.id}>
                <Td>
                  <span className="flex items-center gap-3">
                    <Avatar name={user.name} className="size-8 text-sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{user.name}</span>
                      <span className="block truncate text-sm text-muted">{user.email}</span>
                    </span>
                  </span>
                </Td>
                <Td className="hidden text-ink-2 md:table-cell">{USER_ROLE_LABELS[user.role]}</Td>
                <Td className="tabular hidden text-ink-2 lg:table-cell">{user.role === 'ADMIN' ? 'Todas' : `${user.permissions.length} de ${Object.keys(PERMISSION_LABELS).length}`}</Td>
                <Td>
                  <StatusBadge kind="account" value={user.status} />
                </Td>
                <Td className="py-2 text-right">
                  <Button variant="ghost" size="sm" onClick={() => setSheet({ editing: user })}>
                    Editar
                  </Button>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </QueryBoundary>
      <UserSheet state={sheet} onClose={() => setSheet(null)} />
    </div>
  )
}

function UserSheet({ state, onClose }: { state: { editing: UserView | null } | null; onClose: () => void }) {
  const { user: me } = useAuth()
  const editing = state?.editing ?? null
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<UserRole>('COORDINATOR')
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE')
  const [permissions, setPermissions] = useState<Permission[]>(DEFAULT_PERMISSIONS.COORDINATOR)
  const [newPassword, setNewPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!state) return
    setName(editing?.name ?? '')
    setEmail(editing?.email ?? '')
    setPassword('')
    setNewPassword('')
    setRole(editing?.role ?? 'COORDINATOR')
    setStatus(editing?.status ?? 'ACTIVE')
    setPermissions(editing?.permissions ?? DEFAULT_PERMISSIONS.COORDINATOR)
    setErrors({})
  }, [state, editing])

  const save = useAction(
    () =>
      api(
        editing ? `/api/users/${editing.id}` : '/api/users',
        json(editing ? 'PATCH' : 'POST', { name, email, role, status, permissions, password: editing ? undefined : password }),
      ),
    { success: editing ? 'Usuário atualizado.' : 'Usuário criado.', invalidate: [['users']], onSuccess: onClose },
  )
  const reset = useAction(() => api(`/api/users/${editing?.id}/password`, json('POST', { password: newPassword })), {
    success: 'Senha redefinida. As sessões abertas dessa pessoa foram encerradas.',
    onSuccess: () => setNewPassword(''),
  })

  function submit() {
    const next: Record<string, string> = {}
    if (name.trim().length < 3) next.name = 'Informe o nome.'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Informe um e-mail válido.'
    if (!editing) {
      const check = passwordSchema.safeParse(password)
      if (!check.success) next.password = check.error.issues[0]?.message ?? 'Senha inválida.'
    }
    setErrors(next)
    if (!Object.keys(next).length) save.mutate()
  }

  const isAdmin = role === 'ADMIN'
  const self = editing?.id === me?.id

  return (
    <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="max-w-[560px]"
        title={editing ? editing.name : 'Novo usuário'}
        description={editing ? editing.email : 'A pessoa entra com o e-mail e a senha inicial que você definir.'}
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={submit} loading={save.isPending}>
              {editing ? 'Salvar' : 'Criar usuário'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-4">
          <Field label="Nome" error={errors.name}>
            <Input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="E-mail" error={errors.email}>
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          {!editing ? (
            <Field label="Senha inicial" hint="Ao menos 10 caracteres, com letras e números." error={errors.password}>
              <Input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </Field>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Perfil">
              <Select
                value={role}
                onChange={(event) => {
                  const next = event.target.value as UserRole
                  setRole(next)
                  setPermissions(DEFAULT_PERMISSIONS[next])
                }}
              >
                {USER_ROLES.map((item) => (
                  <option key={item} value={item}>
                    {USER_ROLE_LABELS[item]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Situação" hint={self ? 'Você não pode desativar a própria conta.' : undefined}>
              <Select value={status} disabled={self} onChange={(event) => setStatus(event.target.value as 'ACTIVE' | 'INACTIVE')}>
                <option value="ACTIVE">Ativa</option>
                <option value="INACTIVE">Inativa — não entra</option>
              </Select>
            </Field>
          </div>

          <div className="mt-2">
            <p className="text-base font-semibold text-ink-2">Permissões</p>
            <p className="mb-3 text-sm text-muted">{isAdmin ? 'O administrador tem acesso total.' : 'O perfil preenche um padrão; ajuste o que precisar.'}</p>
            <div className="grid grid-cols-1 gap-3">
              {groups.map((group) => (
                <fieldset key={group.title} className="rounded-tile border border-line px-4 pt-2 pb-4">
                  <legend className="px-1 text-sm font-semibold text-ink-2">{group.title}</legend>
                  <div className="grid grid-cols-1 gap-2">
                    {group.permissions.map((permission) => (
                      <Checkbox
                        key={permission}
                        label={PERMISSION_LABELS[permission]}
                        disabled={isAdmin || ((permission === 'users.manage' || permission === 'settings.manage') && !isAdmin)}
                        checked={isAdmin || permissions.includes(permission)}
                        onChange={(event) =>
                          setPermissions((current) => (event.target.checked ? [...current, permission] : current.filter((item) => item !== permission)))
                        }
                      />
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>

          {editing ? (
            <div className="mt-2 rounded-tile bg-surface-2 p-4">
              <p className="flex items-center gap-2 text-base font-semibold text-ink-2">
                <KeyRound className="size-4 text-muted" />
                Redefinir senha
              </p>
              <div className="mt-2 flex gap-2">
                <Input type="password" autoComplete="new-password" placeholder="Nova senha" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
                <Button variant="outline" disabled={!passwordSchema.safeParse(newPassword).success} loading={reset.isPending} onClick={() => reset.mutate()}>
                  Redefinir
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Dialog>
  )
}
