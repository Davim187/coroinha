import type { LiturgicalRole } from '@coroinha/contracts'
import type { SVGProps } from 'react'

/**
 * Objetos litúrgicos em traço único, numa grade de 24. As mesmas linhas desenham
 * os ícones das funções e a estampa de azulejo.
 */
export const OBJECT_PATHS = {
  calice: 'M7 3.5h10c.2 5-1.5 8-5 8s-5.2-3-5-8zM12 11.5v6.5M10.3 14.2h3.4M7.5 20.8c.4-1.9 1.9-2.8 4.5-2.8s4.1.9 4.5 2.8z',
  ambula: 'M12 1.8v3.2M10.6 3h2.8M7.3 9.3C7.6 6.6 9.3 5 12 5s4.4 1.6 4.7 4.3zM7.3 9.3c0 3.2 1.7 5 4.7 5s4.7-1.8 4.7-5M12 14.3v3.9M8 21c.4-1.9 1.7-2.8 4-2.8s3.6.9 4 2.8z',
  cruz: 'M12 1.8v11M7.5 5.8h9M10.9 1.8h2.2M7.5 4.7v2.2M16.5 4.7v2.2M10.6 14.2a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 0 0-2.8 0zM12 15.6v6.6',
  castical: 'M12 1.6c1.3 1.4 1.8 2.3 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-.9.5-1.8 1.8-3.2zM10.3 8.6h3.4v5.2h-3.4zM7 13.8h10c-.3 1.9-2 2.8-5 2.8s-4.7-.9-5-2.8zM12 16.6v2M8 21.5c.4-1.9 1.7-2.9 4-2.9s3.6 1 4 2.9z',
  turibulo: 'M10.9 2.7a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 0 0-2.2 0zM12 3.8v5M11.2 3.5 6.9 13M12.8 3.5 17.1 13M8.9 13c.2-2.5 1.3-4.2 3.1-4.2s2.9 1.7 3.1 4.2M6.5 13h11c0 3.6-2 5.7-5.5 5.7S6.5 16.6 6.5 13zM12 18.7v2.6M9.3 21.5h5.4',
  naveta: 'M2.5 9.5c2.1.8 5.3 1.2 9.5 1.2s7.4-.4 9.5-1.2c-.4 5-3.8 7.7-9.5 7.7S2.9 14.5 2.5 9.5zM12.5 10.7c.5-2.3 2.7-3.7 6.3-3.7M9.2 10.6 6.3 4.4M5.3 4.8l2-.9M12 17.2v2M8.7 21.5c.4-1.5 1.5-2.3 3.3-2.3s2.9.8 3.3 2.3z',
  missal: 'M5.5 19V4.8A1.8 1.8 0 0 1 7.3 3h11.2v14.3H7.3a1.8 1.8 0 0 0 0 3.7h11.2v-3.7M12 6.2v7M9.7 8.6h4.6',
  galhetas: 'M6.2 4h3.2M6.9 4v3.7c0 1.6-2.2 2.5-2.2 5.5 0 2.5 1.2 4.1 3.1 4.1s3.1-1.6 3.1-4.1c0-3-2.2-3.9-2.2-5.5V4M6.9 5.6C4.3 5.3 2.9 7.3 3.5 9.7M14.6 4h3.2M17.1 4v3.7c0 1.6 2.2 2.5 2.2 5.5 0 2.5-1.2 4.1-3.1 4.1s-3.1-1.6-3.1-4.1c0-3 2.2-3.9 2.2-5.5V4M17.1 5.6c2.6-.3 4 1.7 3.4 4.1M3 20.5h18',
  sino: 'M10.6 3.2a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 0 0-2.8 0zM12 4.6v1.6M12 6.2c-3.3 0-4.9 2.2-5.1 5.3-.2 2.7-.9 4.3-2.6 5.9h15.4c-1.7-1.6-2.4-3.2-2.6-5.9-.2-3.1-1.8-5.3-5.1-5.3zM9.8 17.4a2.2 2.2 0 0 0 4.4 0',
  ostensorio: 'M8.9 8.4a3.1 3.1 0 1 0 6.2 0 3.1 3.1 0 0 0-6.2 0zM16.9 8.4L18.7 8.4M16.24 10.85L17.8 11.75M14.45 12.64L15.35 14.2M9.55 12.64L8.65 14.2M7.76 10.85L6.2 11.75M7.1 8.4L5.3 8.4M7.76 5.95L6.2 5.05M9.55 4.16L8.65 2.6M12 3.5L12 1.7M14.45 4.16L15.35 2.6M16.24 5.95L17.8 5.05M12 13.3v5.3M10.6 16.2h2.8M7.8 21.5c.4-1.9 1.8-2.9 4.2-2.9s3.8 1 4.2 2.9z',
  estola: 'M8.8 2.5C7 2.9 6.2 4.2 6 6L4.6 21.5h4.8l1-11.3c.15-1.7.6-2.7 1.6-2.7s1.45 1 1.6 2.7l1 11.3h4.8L18 6c-.2-1.8-1-3.1-2.8-3.5M8.8 2.5c.4 1.7 1.5 2.6 3.2 2.6s2.8-.9 3.2-2.6M7.3 15.2l-.3 3.2M5.9 16.6l2.5.2M16.7 15.2l.3 3.2M18.1 16.6l-2.5.2',
  caldeirinha: 'M4 10.5h12.5l-1.2 8.1c-.2 1.5-1.2 2.4-2.7 2.4H7.9c-1.5 0-2.5-.9-2.7-2.4zM4.8 10.5c0-3.6 2-5.8 5.45-5.8 2.2 0 3.8.9 4.7 2.5M13.3 10.5l4.8-5.2M17.7 3.7a1.7 1.7 0 1 0 3.4 0 1.7 1.7 0 0 0-3.4 0z',
} as const

export type LiturgicalObject = keyof typeof OBJECT_PATHS

type IconProps = Omit<SVGProps<SVGSVGElement>, 'name'> & { strokeWidth?: number }

export function ObjectIcon({ name, strokeWidth = 1.75, ...props }: IconProps & { name: LiturgicalObject }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <path d={OBJECT_PATHS[name]} />
    </svg>
  )
}

/** Cálice com a mesma assinatura dos ícones da biblioteca, para menu, listas vazias e botões. */
export function ChaliceIcon(props: IconProps) {
  return <ObjectIcon name="calice" {...props} />
}

/** O objeto que cada função carrega ou cuida na celebração. */
export const ROLE_OBJECTS: Record<LiturgicalRole, LiturgicalObject> = {
  CRUCIFERARIO: 'cruz',
  LIBRIFERO: 'missal',
  CREDENCIA: 'galhetas',
  OBJETOS: 'sino',
  CEROFERARIO_1: 'castical',
  CEROFERARIO_2: 'castical',
  TURIFERARIO: 'turibulo',
  NAVETEIRO: 'naveta',
}

export function RoleIcon({ role, ...props }: IconProps & { role: LiturgicalRole }) {
  return <ObjectIcon name={ROLE_OBJECTS[role]} {...props} />
}
