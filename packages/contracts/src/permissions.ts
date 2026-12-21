import type { UserRole } from './enums'

export const PERMISSIONS = [
  'coroinhas.read',
  'coroinhas.write',
  'scales.read',
  'scales.write',
  'scales.override',
  'attendance.write',
  'raffles.read',
  'raffles.write',
  'fundraising.read',
  'fundraising.write',
  'meetings.read',
  'meetings.write',
  'forms.read',
  'forms.write',
  'reports.read',
  'users.manage',
  'settings.manage',
] as const
export type Permission = (typeof PERMISSIONS)[number]

export const PERMISSION_LABELS: Record<Permission, string> = {
  'coroinhas.read': 'Consultar coroinhas',
  'coroinhas.write': 'Cadastrar e editar coroinhas',
  'scales.read': 'Consultar escalas',
  'scales.write': 'Montar e publicar escalas',
  'scales.override': 'Permitir o mesmo coroinha em duas funções, com justificativa',
  'attendance.write': 'Registrar presenças',
  'raffles.read': 'Consultar rifas',
  'raffles.write': 'Gerenciar rifas e blocos',
  'fundraising.read': 'Consultar arrecadações',
  'fundraising.write': 'Registrar arrecadações e lançamentos',
  'meetings.read': 'Consultar a agenda',
  'meetings.write': 'Organizar reuniões',
  'forms.read': 'Consultar formulários e respostas',
  'forms.write': 'Criar formulários e gerenciar respostas',
  'reports.read': 'Consultar e exportar relatórios',
  'users.manage': 'Gerenciar usuários e permissões',
  'settings.manage': 'Alterar configurações gerais',
}

export const DEFAULT_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: [...PERMISSIONS],
  COORDINATOR: PERMISSIONS.filter(
    (permission) => permission !== 'users.manage' && permission !== 'settings.manage',
  ),
  SECRETARY: [
    'coroinhas.read',
    'coroinhas.write',
    'scales.read',
    'scales.write',
    'attendance.write',
    'meetings.read',
    'meetings.write',
    'forms.read',
    'forms.write',
    'reports.read',
  ],
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value)
}

export function hasPermission(
  role: UserRole,
  permissions: readonly string[],
  permission: Permission,
): boolean {
  if (role === 'ADMIN') return true
  return permissions.includes(permission)
}

export function effectivePermissions(role: UserRole, permissions: readonly string[]): Permission[] {
  if (role === 'ADMIN') return [...PERMISSIONS]
  return permissions.filter(isPermission)
}
