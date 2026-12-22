import { ROLE_LABELS, type LiturgicalRole, type ScaleProposal } from '@coroinha/contracts'
import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { RoleIcon } from '@/components/liturgical-icons'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Select } from '@/components/ui/input'
import { plural } from '@/lib/format'
import { repeatedPeople } from './slots'

type Choice = { coroinhaId: string; coroinhaName: string; recentCount: number; conflict: boolean }

function optionLabel(choice: Choice) {
  const history = choice.recentCount ? `serviu ${plural(choice.recentCount, 'vez', 'vezes')}` : 'ainda não serviu'
  return `${choice.coroinhaName} (${history}${choice.conflict ? ', já tem outra missa no horário' : ''})`
}

/** Mostra a sugestão função por função. Cada nome pode ser trocado ou deixado como vaga. */
function Review({ proposals, onApply, onClose }: { proposals: ScaleProposal[]; onApply: (names: Map<LiturgicalRole, Choice>) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<Record<string, string>>(() => Object.fromEntries(proposals.map((item) => [item.role, item.conflict ? '' : item.coroinhaId])))
  const repeated = repeatedPeople(Object.values(chosen).filter(Boolean))
  const picked = new Map<LiturgicalRole, Choice>()
  for (const item of proposals) {
    const choice = [item, ...item.alternatives].find((option) => option.coroinhaId === chosen[item.role])
    if (choice) picked.set(item.role, choice)
  }

  return (
    <>
      <ul className="-mx-1 mb-5 space-y-3.5 px-1">
        {proposals.map((item) => {
          const value = chosen[item.role] ?? ''
          const warnings = value === item.coroinhaId ? item.warnings : []
          return (
            <li key={item.role} className="grid grid-cols-[36px_1fr] items-center gap-x-3 gap-y-1">
              <span className="grid size-9 place-items-center rounded-field bg-brand-soft text-link">
                <RoleIcon role={item.role} className="size-6" strokeWidth={1.6} />
              </span>
              <label className="grid gap-1 sm:grid-cols-[124px_1fr] sm:items-center">
                <span className="text-[15px] font-semibold text-ink">{ROLE_LABELS[item.role]}</span>
                <Select value={value} onChange={(event) => setChosen((current) => ({ ...current, [item.role]: event.target.value }))} aria-invalid={repeated.has(value) || undefined}>
                  {[item, ...item.alternatives].map((option) => (
                    <option key={option.coroinhaId} value={option.coroinhaId}>
                      {optionLabel(option)}
                    </option>
                  ))}
                  <option value="">Deixar vaga</option>
                </Select>
              </label>
              {repeated.has(value) ? (
                <p className="col-start-2 text-[15px] text-danger">Este nome está em duas funções.</p>
              ) : (
                warnings.map((warning) => (
                  <p key={warning} className="col-start-2 flex gap-1.5 text-[15px] text-warning">
                    <TriangleAlert className="mt-[3px] size-4 shrink-0" />
                    {warning}
                  </p>
                ))
              )}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Agora não
        </Button>
        <Button disabled={picked.size === 0 || repeated.size > 0} onClick={() => onApply(picked)}>
          Colocar {plural(picked.size, 'nome', 'nomes')} na escala
        </Button>
      </div>
    </>
  )
}

export function SuggestionDialog({
  proposals,
  community,
  onApply,
  onClose,
}: {
  proposals: ScaleProposal[] | null
  /** Nome da comunidade da celebração, quando há capelas cadastradas. */
  community?: string
  onApply: (names: Map<LiturgicalRole, Choice>) => void
  onClose: () => void
}) {
  return (
    <Dialog open={proposals !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="w-[min(620px,calc(100%-2rem))]"
        title="Sugestão para as vagas"
        description={`${community ? `Só entram coroinhas desta comunidade (${community}). ` : ''}Primeiro quem serviu menos, depois quem menos fez cada função. A escala só muda quando você salvar.`}
      >
        {proposals?.length ? (
          <Review proposals={proposals} onApply={onApply} onClose={onClose} />
        ) : (
          <>
            <p className="mb-5 text-base text-muted">
              {community
                ? `Não sobrou coroinha ativo desta comunidade (${community}) para as vagas. Para chamar alguém de outra comunidade, escolha o nome direto na função.`
                : 'Não sobrou coroinha ativo disponível para as vagas. Cadastre mais coroinhas ou libere alguém de outra função.'}
            </p>
            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                Fechar
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
