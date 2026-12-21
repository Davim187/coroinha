import type { WhatsappGroup } from '@coroinha/contracts'
import { env } from '../config.js'
import { ApiError } from './errors.js'

/** O servidor pode ter recebido o pedido: repetir correria o risco de mandar a mensagem duas vezes. */
export class UncertainDelivery extends ApiError {
  constructor() {
    super(504, 'WHATSAPP_TIMEOUT', 'O WhatsApp demorou a responder. Confira no grupo se a mensagem chegou antes de enviar de novo.')
  }
}

export function whatsappConfigured() {
  return Boolean(env.evolutionUrl && env.evolutionApiKey && env.evolutionInstance)
}

async function call(path: string, options: { body?: object; timeout?: number } = {}): Promise<unknown> {
  if (!whatsappConfigured()) {
    throw new ApiError(503, 'WHATSAPP_OFF', 'O envio pelo WhatsApp ainda não foi configurado no servidor.')
  }
  let response: Response
  try {
    response = await fetch(`${env.evolutionUrl}${path}/${encodeURIComponent(env.evolutionInstance)}${options.body ? '' : '?getParticipants=false'}`, {
      method: options.body ? 'POST' : 'GET',
      headers: { apikey: env.evolutionApiKey, ...(options.body ? { 'content-type': 'application/json' } : {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: AbortSignal.timeout(options.timeout ?? 10_000),
    })
  } catch (error) {
    if (options.body && error instanceof Error && error.name === 'TimeoutError') throw new UncertainDelivery()
    throw new ApiError(502, 'WHATSAPP_DOWN', 'O servidor do WhatsApp não respondeu. Tente de novo em alguns minutos.')
  }
  if (response.status === 401 || response.status === 403) {
    throw new ApiError(502, 'WHATSAPP_KEY', 'O servidor do WhatsApp recusou a chave de acesso.')
  }
  if (!response.ok) {
    throw new ApiError(502, 'WHATSAPP_REFUSED', 'O WhatsApp não aceitou o pedido. Confira se o número está conectado e participa do grupo.')
  }
  return response.json().catch(() => null)
}

export async function whatsappConnected() {
  const data = (await call('/instance/connectionState')) as { instance?: { state?: string } } | null
  return data?.instance?.state === 'open'
}

export async function whatsappGroups(): Promise<WhatsappGroup[]> {
  // Listar os grupos de um número antigo pode levar dezenas de segundos.
  const data = await call('/group/fetchAllGroups', { timeout: 45_000 })
  if (!Array.isArray(data)) return []
  return (data as { id?: unknown; subject?: unknown; size?: unknown }[])
    .filter((group) => typeof group.id === 'string' && group.id.endsWith('@g.us'))
    .map((group) => ({
      id: String(group.id),
      name: typeof group.subject === 'string' && group.subject.trim() ? group.subject.trim() : 'Grupo sem nome',
      size: typeof group.size === 'number' ? group.size : null,
    }))
    .sort((left, right) => left.name.localeCompare(right.name, 'pt-BR'))
}

export async function sendToGroup(groupId: string, text: string) {
  await call('/message/sendText', { body: { number: groupId, text }, timeout: 30_000 })
}
