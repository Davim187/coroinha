import type { FormField } from './views'

/** Perguntas de um formulário que preenchem o cadastro de coroinha. Cada valor é o id da pergunta. */
export type CoroinhaFormMap = {
  fullName: string
  birthDate: string | null
  phone: string | null
  guardianName: string | null
  guardianPhone: string | null
  community: string | null
}

/** Texto sem acentos, em minúsculas e só com letras e números, para comparar rótulos e nomes. */
export function plainText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const GUARDIAN = /\b(responsavel|responsaveis|mae|pai|padrinho|madrinha|tutor|tutora|familia)\b/
const PHONE = /\b(telefone|celular|whatsapp|fone)\b/

/**
 * Reconhece um formulário de inscrição de coroinha pelos rótulos das perguntas.
 * Precisa de uma pergunta de nome que fale em "coroinha", ou de um nome e uma data de nascimento.
 * Devolve null quando o formulário não é desse tipo.
 */
export function coroinhaFormMap(fields: readonly FormField[]): CoroinhaFormMap | null {
  const items = fields.map((field) => ({ field, label: plainText(field.label) }))
  type Item = (typeof items)[number]
  const isGuardian = (item: Item) => GUARDIAN.test(item.label)
  const isName = (item: Item) => item.field.type === 'SHORT_TEXT' && /\bnome\b/.test(item.label)
  const isPhone = (item: Item) => item.field.type === 'PHONE' || (item.field.type === 'SHORT_TEXT' && PHONE.test(item.label) && !/\bnome\b/.test(item.label))
  const first = (test: (item: Item) => boolean) => items.find(test)?.field.id ?? null

  const names = items.filter((item) => isName(item) && !isGuardian(item))
  const birthDate = first((item) => item.field.type === 'DATE' && /\bnascimento\b/.test(item.label) && !isGuardian(item))
  const fullName = names.find((item) => /\bcoroinha\b/.test(item.label))?.field.id ?? (birthDate ? names[0]?.field.id : undefined)
  if (!fullName) return null
  return {
    fullName,
    birthDate,
    phone: first((item) => isPhone(item) && !isGuardian(item)),
    guardianName: first((item) => isName(item) && isGuardian(item)),
    guardianPhone: first((item) => isPhone(item) && isGuardian(item)),
    community: first((item) => (item.field.type === 'SELECT' || item.field.type === 'SHORT_TEXT') && /\b(comunidade|capela)\b/.test(item.label)),
  }
}
