import type { MessageStatus } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from './api'

export const messageStatusKey = ['messages', 'status'] as const

/** Diz se o sistema consegue mandar direto para o grupo ou se resta copiar e abrir o WhatsApp. */
export function useMessageStatus() {
  return useQuery({ queryKey: messageStatusKey, queryFn: () => api<MessageStatus>('/api/messages/status'), staleTime: 60_000 })
}

/** Abre o WhatsApp com o texto pronto; a pessoa escolhe a conversa. */
export function whatsappLink(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Texto copiado.')
  } catch {
    toast.error('O navegador não deixou copiar. Selecione o texto e copie à mão.')
  }
}
