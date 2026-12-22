import type { ChapelView } from '@coroinha/contracts'
import { chapelBodySchema } from '@coroinha/validators'
import { Church, Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { chapelsKey, useChapels } from '@/components/community'
import { ConfirmDialog } from '@/components/confirm'
import { FormSection } from '@/components/form'
import { DetailSkeleton, QueryBoundary } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { plural } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

/** Tudo que muda quando uma capela entra, muda de nome ou sai. */
const affected = [[...chapelsKey], ['coroinhas'], ['coroinha'], ['celebrations'], ['celebration'], ['dashboard'], ['birthdays']]

function nameError(name: string) {
  const parsed = chapelBodySchema.safeParse({ name })
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? 'Nome inválido.')
}

function usage(chapel: ChapelView) {
  const parts = [
    chapel.coroinhas ? plural(chapel.coroinhas, 'coroinha', 'coroinhas') : null,
    chapel.celebrations ? plural(chapel.celebrations, 'celebração', 'celebrações') : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' e ') : 'Ninguém cadastrado ainda'
}

function ChapelRow({ chapel, onRemove }: { chapel: ChapelView; onRemove: (chapel: ChapelView) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(chapel.name)
  const [error, setError] = useState<string | null>(null)
  const rename = useAction((value: string) => api(`/api/chapels/${chapel.id}`, json('PATCH', { name: value })), {
    success: 'Nome da capela atualizado.',
    invalidate: affected,
    onSuccess: () => setEditing(false),
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const problem = nameError(name)
    setError(problem)
    if (!problem) rename.mutate(name.trim())
  }

  if (editing) {
    return (
      <li className="border-t border-line px-4 py-3 first:border-0 sm:px-5">
        <form noValidate onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <Input
              autoFocus
              aria-label={`Novo nome de ${chapel.name}`}
              aria-invalid={error ? true : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setEditing(false)
                  setName(chapel.name)
                  setError(null)
                }
              }}
            />
            {error ? <p className="mt-1.5 text-sm text-danger">{error}</p> : null}
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={rename.isPending}>
              Salvar nome
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(false)
                setName(chapel.name)
                setError(null)
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li className="flex items-center gap-3.5 border-t border-line px-4 py-3 first:border-0 sm:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-tile bg-brand-soft text-link">
        <Church className="size-5" strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-base leading-snug font-semibold break-words text-ink">{chapel.name}</p>
        <p className="text-[15px] text-muted">
          {chapel.coroinhas ? (
            <Link to={`/coroinhas?community=${chapel.id}`} className="text-link underline-offset-4 hover:underline">
              {usage(chapel)}
            </Link>
          ) : (
            usage(chapel)
          )}
        </p>
      </div>
      <Button variant="ghost" size="icon" aria-label={`Renomear ${chapel.name}`} onClick={() => setEditing(true)}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`Excluir ${chapel.name}`} onClick={() => onRemove(chapel)}>
        <Trash2 />
      </Button>
    </li>
  )
}

/** Capelas da paróquia. Quem não é de nenhuma capela é da Matriz. */
export function ChapelSettings() {
  const navigate = useNavigate()
  const chapels = useChapels()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<ChapelView | null>(null)
  const create = useAction((value: string) => api<ChapelView>('/api/chapels', json('POST', { name: value })), {
    success: (chapel) => `${chapel.name} cadastrada.`,
    invalidate: affected,
    onSuccess: () => setName(''),
  })
  const remove = useAction((chapel: ChapelView) => api(`/api/chapels/${chapel.id}`, json('DELETE')), {
    success: 'Capela excluída.',
    invalidate: affected,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    const problem = nameError(name)
    setError(problem)
    if (!problem) create.mutate(name.trim())
  }

  const items = chapels.data ?? []
  const inUse = removing ? removing.coroinhas + removing.celebrations > 0 : false

  return (
    <QueryBoundary query={chapels} skeleton={<DetailSkeleton />}>
      <FormSection
        title="Capelas"
        description="Coroinhas e celebrações de uma capela ganham a etiqueta dela e ficam separados nos filtros. Quem não tem capela é da Matriz."
      >
        <form noValidate onSubmit={submit} className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <label htmlFor="new-chapel" className="mb-1.5 block text-[15px] font-semibold text-ink">
              Nova capela
            </label>
            <Input
              id="new-chapel"
              placeholder="Capela São José"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'new-chapel-error' : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            {error ? (
              <p id="new-chapel-error" className="mt-1.5 text-sm text-danger">
                {error}
              </p>
            ) : null}
          </div>
          <Button type="submit" variant="outline" className="sm:mt-[31px]" loading={create.isPending}>
            Cadastrar capela
          </Button>
        </form>
        {items.length ? (
          <ul className="panel sm:col-span-2">
            {items.map((chapel) => (
              <ChapelRow key={chapel.id} chapel={chapel} onRemove={setRemoving} />
            ))}
          </ul>
        ) : (
          <p className="text-base text-muted sm:col-span-2">
            Nenhuma capela cadastrada. Enquanto for assim, todos os coroinhas e celebrações são da Matriz e os filtros de comunidade ficam escondidos.
          </p>
        )}
      </FormSection>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={removing ? `Excluir ${removing.name}?` : ''}
        description={
          inUse && removing
            ? `${removing.name} ainda tem ${usage(removing).toLowerCase()}. Mude a comunidade deles antes de excluir.`
            : 'A capela sai da lista e dos filtros.'
        }
        confirmLabel={inUse && removing ? (removing.coroinhas ? 'Ver os coroinhas' : 'Ver as celebrações') : 'Excluir'}
        danger={!inUse}
        pending={remove.isPending}
        onConfirm={() => {
          if (!removing) return undefined
          if (!inUse) return remove.mutateAsync(removing).catch(() => undefined)
          return navigate(removing.coroinhas ? `/coroinhas?community=${removing.id}` : `/escalas?when=all&community=${removing.id}`)
        }}
      />
    </QueryBoundary>
  )
}
