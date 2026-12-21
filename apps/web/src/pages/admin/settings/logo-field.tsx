import { ImageUp, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { ParishMark } from '@/components/parish-mark'
import { Button } from '@/components/ui/button'
import { shrinkImage } from '@/lib/brand'

/** Envio da logo: a imagem é reduzida no navegador antes de ir para o servidor. */
export function LogoField({ value, name, error, changed, onChange }: { value: string | null; name?: string; error?: string; changed: boolean; onChange: (value: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:col-span-2">
      <span className="text-base font-semibold text-ink-2">Logo</span>
      <div className="flex flex-wrap items-center gap-5 rounded-field bg-surface-2 p-4">
        <ParishMark logo={value} name={name} size={80} />
        <div className="grid grid-cols-1 gap-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" loading={reading} onClick={() => input.current?.click()}>
              <ImageUp />
              {value ? 'Trocar logo' : 'Enviar logo'}
            </Button>
            {value ? (
              <Button variant="danger-ghost" size="sm" onClick={() => onChange(null)}>
                <Trash2 />
                Remover
              </Button>
            ) : null}
          </div>
          <p className="text-sm text-muted">PNG, JPEG ou WebP. Prefira uma imagem quadrada com fundo transparente.</p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            setProblem(null)
            setReading(true)
            try {
              onChange(await shrinkImage(file))
            } catch (reason) {
              setProblem(reason instanceof Error ? reason.message : 'Não foi possível ler a imagem.')
            } finally {
              setReading(false)
            }
          }}
        />
      </div>
      {problem || error ? <p className="text-sm text-danger">{problem ?? error}</p> : null}
      {changed ? <p className="text-[15px] font-semibold text-link">A alteração da logo vale depois de salvar.</p> : null}
    </div>
  )
}
