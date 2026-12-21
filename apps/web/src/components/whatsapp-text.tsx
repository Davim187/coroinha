import { cn } from '@/lib/utils'

/** Prévia de como o texto chega no WhatsApp: o que está entre *asteriscos* sai em negrito. */
export function WhatsappText({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('block max-w-[46ch] rounded-tile bg-success-soft px-4 py-3 text-base whitespace-pre-wrap text-ink', className)}>
      {text.split(/(\*[^*\n]+\*)/).map((part, index) => (/^\*[^*]+\*$/.test(part) ? <strong key={index}>{part.slice(1, -1)}</strong> : part))}
    </span>
  )
}
