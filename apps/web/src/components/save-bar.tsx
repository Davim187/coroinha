import type { ReactNode } from 'react'

/** Barra fixa no pé da tela com o que falta salvar. No computador começa depois do menu. */
export function SaveBar({ message, children }: { message: ReactNode; children: ReactNode }) {
  return (
    <div data-save-bar className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-surface shadow-float lg:left-(--rail-width)">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <p className="text-[15px] text-ink-2">{message}</p>
        <div className="flex shrink-0 gap-2">{children}</div>
      </div>
    </div>
  )
}
