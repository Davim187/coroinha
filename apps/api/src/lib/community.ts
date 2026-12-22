import { MATRIZ } from '@coroinha/contracts'
import type { Prisma, PrismaClient } from '@prisma/client'
import { invalid } from './errors.js'

/** O que coroinhas e celebrações trazem da capela nas respostas. */
export const chapelSelect = { select: { id: true, name: true } } as const

/** Filtro de comunidade: "matriz" pede quem não tem capela; um id pede aquela capela; vazio traz todos. */
export function communityWhere(community: string | undefined): { chapelId?: string | null } {
  if (!community) return {}
  return { chapelId: community === MATRIZ ? null : community }
}

/** Confere a capela escolhida num formulário. Devolve null para a Matriz e undefined quando o campo não veio. */
export async function checkedChapel(prisma: PrismaClient | Prisma.TransactionClient, chapelId: string | null | undefined) {
  if (chapelId === undefined || chapelId === null) return chapelId
  const found = await prisma.chapel.findUnique({ where: { id: chapelId }, select: { id: true } })
  if (!found) throw invalid('A capela escolhida não existe mais. Escolha outra comunidade.')
  return found.id
}
