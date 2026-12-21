import { shiftDate, type FillResult } from '@coroinha/contracts'
import { fillScalesSchema, type FillScalesBody } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { plural, todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

function summary(result: FillResult) {
  if (!result.scales) return 'Nenhuma escala em preparação tinha vaga nesse período.'
  const left = result.remaining ? ` ${plural(result.remaining, 'vaga continua', 'vagas continuam')} sem nome.` : ''
  return `${plural(result.filled, 'vaga preenchida', 'vagas preenchidas')} em ${plural(result.scales, 'escala', 'escalas')}.${left}`
}

/** Preenche de uma vez as vagas de todas as escalas em preparação de um período. */
export function FillDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const today = todayInput()
  const form = useForm<FillScalesBody>({ resolver: zodResolver(fillScalesSchema), defaultValues: { from: today, to: shiftDate(today, 30) } })
  const fill = useAction((values: FillScalesBody) => api<FillResult>('/api/celebrations/fill', json('POST', values)), {
    success: summary,
    invalidate: [['celebrations'], ['celebration'], ['dashboard']],
    onSuccess: () => onOpenChange(false),
  })
  const errors = form.formState.errors
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Preencher vagas do período"
        description="O sistema divide as funções entre os coroinhas ativos, começando por quem serviu menos. Só mexe nas vagas das escalas em preparação, e elas continuam em preparação para você conferir."
      >
        <form className="grid gap-5" onSubmit={form.handleSubmit((values) => fill.mutate(values))}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="De" error={errors.from?.message}>
              <Input type="date" {...form.register('from')} />
            </Field>
            <Field label="Até" error={errors.to?.message}>
              <Input type="date" {...form.register('to')} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={fill.isPending}>
              Preencher vagas
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
