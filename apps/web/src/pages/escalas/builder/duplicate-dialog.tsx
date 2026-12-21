import type { CelebrationDetail } from '@coroinha/contracts'
import { duplicateScaleSchema } from '@coroinha/validators'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Field } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Checkbox, Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'

type Values = { title: string; date: string; time: string; copyAssignments: boolean }

export function DuplicateDialog({ celebration, open, onOpenChange }: { celebration: CelebrationDetail; open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  const form = useForm<Values>({
    resolver: zodResolver(duplicateScaleSchema) as Resolver<Values>,
    defaultValues: { title: celebration.title, date: todayInput(), time: celebration.time, copyAssignments: false },
  })
  const duplicate = useAction(
    (values: Values) => api<{ celebration: CelebrationDetail; skipped: string[] }>(`/api/celebrations/${celebration.id}/duplicate`, json('POST', values)),
    {
      success: 'Cópia criada.',
      invalidate: [['celebrations']],
      onSuccess: (result) => {
        if (result.skipped.length) toast.message(`Não foram copiados (inativos ou arquivados): ${result.skipped.join(', ')}`)
        onOpenChange(false)
        navigate(`/escalas/${result.celebration.id}`)
      },
    },
  )
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Duplicar escala" description="A cópia nasce em preparação, com as mesmas funções disponíveis.">
        <form className="grid grid-cols-1 gap-4" onSubmit={form.handleSubmit((values) => duplicate.mutate(values))}>
          <Field label="Nome" error={form.formState.errors.title?.message}>
            <Input {...form.register('title')} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nova data" error={form.formState.errors.date?.message}>
              <Input type="date" {...form.register('date')} />
            </Field>
            <Field label="Horário" error={form.formState.errors.time?.message}>
              <Input type="time" {...form.register('time')} />
            </Field>
          </div>
          <Checkbox label="Copiar também os coroinhas escalados" {...form.register('copyAssignments')} />
          <div className="mt-1 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" loading={duplicate.isPending}>
              Criar cópia
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
