import { X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { onTarcisioReaction, setTarcisioHidden, setTarcisioPosition, useTarcisioPrefs } from '@/lib/tarcisio'
import { cn } from '@/lib/utils'
import sheetUrl from './tarcisio-sprites.png'

type Mode = 'idle' | 'wave' | 'happy' | 'worried'

/** Quadros da folha `tarcisio-sprites.png`, na ordem em que aparecem (54 × 90 px cada). */
const FRAMES = ['idle', 'blink', 'wave', 'happy', 'worried'] as const
type FrameName = (typeof FRAMES)[number]
const SPRITE_WIDTH = 54
const SPRITE_HEIGHT = 90
/** Largura do menu lateral no computador e altura do rodapé dele, em px (veja shell.tsx). */
const RAIL_WIDTH = 248
const RAIL_FOOTER = 76

const sayings = [
  'Olá! Eu sou São Tarcísio, padroeiro dos coroinhas.',
  'Fui um jovem acólito em Roma, no século III.',
  'Dei a vida para proteger a Eucaristia que levava aos cristãos presos.',
  'Minha festa é celebrada em 15 de agosto.',
  'Servir ao altar é servir a Jesus com alegria.',
  'Dica: aperte Ctrl K para encontrar qualquer coisa no sistema.',
  'Dica: você pode me arrastar para outro canto da tela.',
  'Já conferiu se as próximas missas têm todas as funções preenchidas?',
]

const cheers = ['Muito bem!', 'Deus lhe pague!', 'Que alegria! Tudo certo.', 'Salvo com sucesso!']
const worries = ['Ops… algo não deu certo.', 'Não consegui concluir. Vamos tentar de novo?']

const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)] ?? list[0]!

/** Tamanho de cada pixel do desenho, em px de CSS: 1 no celular e 1,5 no computador. */
function useScale() {
  const read = () => (window.innerWidth < 640 ? 1 : 1.5)
  const [scale, setScale] = useState(read)
  useEffect(() => {
    const update = () => setScale(read())
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return scale
}

/** Um quadro da folha de sprites; a folha inteira já vem carregada, então trocar de quadro não pisca. */
function Sprite({ frame, pixel }: { frame: FrameName; pixel: number }) {
  const index = FRAMES.indexOf(frame)
  return (
    <span
      aria-hidden
      className="block [image-rendering:pixelated]"
      style={{
        width: SPRITE_WIDTH * pixel,
        height: SPRITE_HEIGHT * pixel,
        backgroundImage: `url(${sheetUrl})`,
        backgroundRepeat: 'no-repeat',
        backgroundSize: `${SPRITE_WIDTH * FRAMES.length * pixel}px ${SPRITE_HEIGHT * pixel}px`,
        backgroundPosition: `${-index * SPRITE_WIDTH * pixel}px 0`,
      }}
    />
  )
}

/**
 * São Tarcísio em pixel art: fica num canto da tela, respira e pisca, conversa ao ser tocado,
 * comemora quando algo é salvo, se preocupa com erros e pode ser arrastado ou escondido.
 */
export function TarcisioCompanion() {
  const prefs = useTarcisioPrefs()
  const pixel = useScale()
  const width = SPRITE_WIDTH * pixel
  const height = SPRITE_HEIGHT * pixel

  const clamp = useCallback(
    (x: number, y: number) => ({
      x: Math.min(Math.max(8, x), window.innerWidth - width - 8),
      y: Math.min(Math.max(8, y), window.innerHeight - height - 8),
    }),
    [width, height],
  )
  // Lugar de partida: em pé sobre o rodapé do menu, onde não cobre nada. Se a janela é baixa ou
  // estreita demais para isso, vai para o canto inferior direito.
  const fallback = useCallback(() => {
    const fitsRail = window.innerWidth >= 1024 && window.innerHeight >= 920
    return fitsRail ? clamp(RAIL_WIDTH - width - 14, window.innerHeight - RAIL_FOOTER - height) : clamp(window.innerWidth, window.innerHeight)
  }, [clamp, width, height])

  const [position, setPosition] = useState(() => (prefs.x !== null && prefs.y !== null ? clamp(prefs.x, prefs.y) : fallback()))
  const positionRef = useRef(position)
  positionRef.current = position
  const [mode, setMode] = useState<Mode>('idle')
  const [blink, setBlink] = useState(false)
  const [waveFrame, setWaveFrame] = useState(0)
  const [bubble, setBubble] = useState<{ text: string; id: number; fromTap: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  const sayingIndex = useRef(Math.floor(Math.random() * sayings.length))
  const drag = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const modeTimer = useRef<number | undefined>(undefined)

  // Mantém dentro da tela quando a janela muda de tamanho.
  const moved = prefs.x !== null
  useEffect(() => {
    const keep = () => setPosition((current) => (moved ? clamp(current.x, current.y) : fallback()))
    keep()
    window.addEventListener('resize', keep)
    return () => window.removeEventListener('resize', keep)
  }, [clamp, fallback, moved])

  // Piscar de vez em quando.
  useEffect(() => {
    if (mode !== 'idle') return
    let timeout: number
    const schedule = () => {
      timeout = window.setTimeout(() => {
        setBlink(true)
        window.setTimeout(() => setBlink(false), 140)
        schedule()
      }, 2600 + Math.random() * 3200)
    }
    schedule()
    return () => window.clearTimeout(timeout)
  }, [mode])

  // Aceno: o corpo sobe e desce um pixel no ritmo da mão.
  useEffect(() => {
    if (mode !== 'wave') return
    const interval = window.setInterval(() => setWaveFrame((frame) => 1 - frame), 220)
    return () => window.clearInterval(interval)
  }, [mode])

  // Balão some sozinho.
  useEffect(() => {
    if (!bubble) return
    const timeout = window.setTimeout(() => setBubble(null), bubble.fromTap ? 6500 : 3200)
    return () => window.clearTimeout(timeout)
  }, [bubble])

  const play = useCallback((next: Mode, duration: number) => {
    window.clearTimeout(modeTimer.current)
    setMode(next)
    modeTimer.current = window.setTimeout(() => setMode('idle'), duration)
  }, [])

  useEffect(() => () => window.clearTimeout(modeTimer.current), [])

  // Reações às ações do sistema.
  useEffect(
    () =>
      onTarcisioReaction((reaction) => {
        if (reaction === 'celebrate') {
          play('happy', 1800)
          setBubble({ text: pick(cheers), id: Date.now(), fromTap: false })
        } else {
          play('worried', 2600)
          setBubble({ text: pick(worries), id: Date.now(), fromTap: false })
        }
      }),
    [play],
  )

  const talk = () => {
    const text = sayings[sayingIndex.current % sayings.length]!
    sayingIndex.current += 1
    play('wave', 1500)
    setBubble({ text, id: Date.now(), fromTap: true })
  }

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, originX: position.x, originY: position.y, moved: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const state = drag.current
    if (!state) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.moved && Math.hypot(dx, dy) < 6) return
    if (!state.moved) {
      state.moved = true
      setDragging(true)
      setBubble(null)
    }
    setPosition(clamp(state.originX + dx, state.originY + dy))
  }
  const onPointerUp = () => {
    const state = drag.current
    drag.current = null
    if (state?.moved) {
      suppressClick.current = true
      setDragging(false)
      setTarcisioPosition(positionRef.current.x, positionRef.current.y)
    }
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 48 : 16
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const next = clamp(position.x + move[0], position.y + move[1])
    setPosition(next)
    setTarcisioPosition(next.x, next.y)
  }

  if (prefs.hidden) return null

  const frame: FrameName = mode === 'idle' ? (blink ? 'blink' : 'idle') : mode
  const onRight = position.x + width / 2 > window.innerWidth / 2
  const bubbleBelow = position.y < 140
  // Embaixo, na área do conteúdo, ele sobe quando aparece uma barra de salvar (index.css).
  const overBar = position.y + height > window.innerHeight - 76 && (window.innerWidth < 1024 || position.x > RAIL_WIDTH)

  return (
    <div data-over-bar={overBar && !dragging ? '' : undefined} className="no-print fixed z-30 transition-transform duration-200 ease-out select-none lg:z-40" style={{ left: position.x, top: position.y, width, height }}>
      {bubble ? (
        <div
          key={bubble.id}
          role="status"
          className={cn(
            'absolute w-max max-w-[min(260px,calc(100vw-24px))] animate-bubble rounded-tile border border-line-strong bg-surface px-4 py-3 text-[15px] leading-snug text-ink shadow-float',
            onRight ? 'right-0 origin-bottom-right' : 'left-0 origin-bottom-left',
            bubbleBelow ? 'top-full mt-2' : 'bottom-full mb-2',
          )}
        >
          <p className="pr-5">{bubble.text}</p>
          <button
            onClick={() => setBubble(null)}
            className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-mark text-muted hover:bg-surface-2 hover:text-ink"
            aria-label="Fechar mensagem"
          >
            <X className="size-3.5" />
          </button>
          {bubble.fromTap ? (
            <button onClick={() => setTarcisioHidden(true)} className="mt-2 text-sm font-semibold text-link underline-offset-2 hover:underline">
              Esconder São Tarcísio
            </button>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false
            return
          }
          talk()
        }}
        aria-label="São Tarcísio. Toque para ouvir uma mensagem; use as setas para mudar de lugar."
        className={cn(
          'relative block touch-none rounded-xl outline-offset-4 [-webkit-touch-callout:none]',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <span
          className={cn('block drop-shadow-[0_6px_6px_rgb(60_30_10/0.25)]', mode === 'happy' ? 'animate-hop' : mode === 'idle' && !dragging ? 'animate-breathe' : '')}
          style={{
            ['--pixel' as string]: `${pixel}px`,
            transform: mode === 'wave' && waveFrame ? `translateY(${-2 * pixel}px)` : undefined,
          }}
        >
          <Sprite frame={frame} pixel={pixel} />
        </span>
        {mode === 'happy' ? (
          <span aria-hidden className="pointer-events-none absolute inset-0">
            {[
              [-10, 18, 0],
              [width + 2, 26, 120],
              [-4, height * 0.55, 220],
              [width - 4, height * 0.5, 320],
            ].map(([left, top, delay]) => (
              <span
                key={`${left}-${top}`}
                className="absolute size-[7px] animate-sparkle bg-accent"
                style={{ left, top, animationDelay: `${delay}ms` }}
              />
            ))}
          </span>
        ) : null}
      </button>
    </div>
  )
}
