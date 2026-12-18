import type { BrandView } from '@coroinha/contracts'
import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export const brandKey = ['brand'] as const

/** Nome e logo da paróquia. A rota é pública: funciona também no login. */
export function useBrand() {
  return useQuery({ queryKey: brandKey, queryFn: () => api<BrandView>('/api/public/brand'), staleTime: 300_000 })
}

/**
 * Reduz a imagem escolhida para no máximo `size` px no maior lado e devolve um data URL.
 * PNG preserva transparência (logos costumam ter fundo transparente); fotos viram JPEG.
 */
export async function shrinkImage(file: File, size = 320): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Envie uma imagem PNG, JPEG ou WebP.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível ler a imagem.')
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'
  return canvas.toDataURL(type, 0.88)
}
