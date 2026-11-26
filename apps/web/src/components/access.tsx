import { hasPermission, type Permission } from '@coroinha/contracts'
import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useAuth } from '@/features/auth'
import { EmptyState } from './states'

export function useCan() {
  const { user } = useAuth()
  return (permission: Permission | 'admin') => {
    if (!user) return false
    if (permission === 'admin') return user.role === 'ADMIN'
    return hasPermission(user.role, user.permissions, permission)
  }
}

export function Can({ permission, children, fallback = null }: { permission: Permission | 'admin'; children: ReactNode; fallback?: ReactNode }) {
  return useCan()(permission) ? <>{children}</> : <>{fallback}</>
}

export function Forbidden() {
  return <EmptyState icon={ShieldAlert} title="Acesso restrito" description="Sua conta não tem permissão para esta área. Fale com um administrador." />
}

export function RequirePermission({ permission, children }: { permission: Permission | 'admin'; children: ReactNode }) {
  return <Can permission={permission} fallback={<Forbidden />}>{children}</Can>
}
