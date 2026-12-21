import { cn } from '@/lib/utils'
import { OBJECT_PATHS, type LiturgicalObject } from './liturgical-icons'

const TILE = 64
/** Ordem dos azulejos no painel, em fileiras de quatro. Vizinhos têm silhuetas bem diferentes. */
const ROWS: LiturgicalObject[][] = [
  ['calice', 'missal', 'turibulo', 'cruz'],
  ['castical', 'ostensorio', 'galhetas', 'estola'],
  ['naveta', 'ambula', 'sino', 'caldeirinha'],
]

function tile(name: LiturgicalObject, column: number, row: number) {
  const x = column * TILE
  const y = row * TILE
  const shade = (column + row) % 2 ? `<rect x="${x}" y="${y}" width="${TILE}" height="${TILE}" fill="#0b2263" fill-opacity=".34"/>` : ''
  // Cantos em arco: juntos, quatro azulejos fecham uma roseta em volta do ponto ocre.
  const corner = `M${x} ${y + 13}a13 13 0 0 0 13-13M${x + TILE - 13} ${y}a13 13 0 0 0 13 13M${x + TILE} ${y + TILE - 13}a13 13 0 0 0-13 13M${x + 13} ${y + TILE}a13 13 0 0 0-13-13`
  return `${shade}<path d="${corner}" stroke-opacity=".5" stroke-width="1.3"/><g transform="translate(${x + 14} ${y + 14}) scale(1.5)" stroke-width="1.15"><path d="${OBJECT_PATHS[name]}"/></g>`
}

function patternImage() {
  const width = TILE * 4
  const height = TILE * ROWS.length
  const tiles = ROWS.flatMap((row, rowIndex) => row.map((name, column) => tile(name, column, rowIndex))).join('')
  const grout = [
    ...Array.from({ length: 5 }, (_, index) => `M${index * TILE} 0v${height}`),
    ...Array.from({ length: ROWS.length + 1 }, (_, index) => `M0 ${index * TILE}h${width}`),
  ].join('')
  const dots = Array.from({ length: (ROWS.length + 1) * 5 }, (_, index) => {
    const x = (index % 5) * TILE
    const y = Math.floor(index / 5) * TILE
    return `<circle cx="${x}" cy="${y}" r="3.4"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${tiles}<path d="${grout}" stroke-opacity=".22"/><g fill="#f6b92f" stroke="none">${dots}</g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

const image = patternImage()

/**
 * Painel de azulejos com objetos litúrgicos no lugar das flores. É decoração: fica
 * escondido dos leitores de tela. `size` é o lado de cada azulejo em px.
 */
export function LiturgicalPattern({ className, size = TILE }: { className?: string; size?: number }) {
  return (
    <div
      aria-hidden
      className={cn('bg-field', className)}
      style={{ backgroundImage: image, backgroundSize: `${size * 4}px ${size * ROWS.length}px` }}
    />
  )
}
