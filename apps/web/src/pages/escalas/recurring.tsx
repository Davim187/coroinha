import { MAX_RECURRING, MONTH_WEEK_LABELS, MONTH_WEEKS, recurringDates, shiftDate, WEEKDAY_LABELS, type MonthWeek, type RecurringResult } from '@coroinha/contracts'
import { recurringCelebrationSchema } from '@coroinha/validators'
import { Check } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RequirePermission } from '@/components/access'
import { CommunityOptions, useChapels } from '@/components/community'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { CelebrationDate } from '@/components/liturgy'
import { Button } from '@/components/ui/button'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { plural, todayInput } from '@/lib/format'
import { json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'
import { TitlePresets } from './title-presets'

export function RecurringPage() {
  return (
    <RequirePermission permission="scales.write">
      <RecurringForm />
    </RequirePermission>
  )
}

function resultText(result: RecurringResult) {
  return [
    `${plural(result.created, 'missa criada', 'missas criadas')}.`,
    result.filled ? `${plural(result.filled, 'função já tem nome', 'funções já têm nome')}.` : '',
    result.skipped.length ? `${plural(result.skipped.length, 'data já existia e ficou como estava', 'datas já existiam e ficaram como estavam')}.` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (value: number[]) => void }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1.5 text-[15px] font-semibold text-ink">Dias da semana</legend>
      <div className="flex flex-wrap gap-2">
        {WEEKDAY_LABELS.map((label, weekday) => {
          const on = value.includes(weekday)
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((item) => item !== weekday) : [...value, weekday])}
              className={cn(
                'h-11 rounded-field border px-3.5 text-[15px] font-semibold transition-colors active:scale-[0.97]',
                on ? 'border-brand bg-brand text-brand-ink' : 'border-line-strong bg-surface text-ink-2 hover:border-link/50',
              )}
            >
              {label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Datas encontradas, cada uma com a cor litúrgica. Tocar tira ou devolve a data. */
function DatePreview({ dates, time, skipped, onToggle }: { dates: string[]; time: string; skipped: Set<string>; onToggle: (date: string) => void }) {
  if (!dates.length) return <p className="text-base text-muted sm:col-span-2">Escolha o dia da semana e o período para ver as datas.</p>
  return (
    <ul className="flex flex-wrap gap-2 sm:col-span-2">
      {dates.map((date) => {
        const on = !skipped.has(date)
        return (
          <li key={date}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(date)}
              className={cn('relative block rounded-tile transition-[opacity,transform] duration-150 active:scale-[0.96]', !on && 'opacity-40 grayscale')}
            >
              <CelebrationDate date={date} time={time || '08:00'} />
              {on ? (
                <span aria-hidden className="absolute -right-2 -bottom-2 grid size-5 place-items-center rounded-mark bg-brand text-brand-ink ring-2 ring-bg">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function RecurringForm() {
  const navigate = useNavigate()
  const today = todayInput()
  const [values, setValues] = useState({ title: '', time: '08:00', chapelId: '', location: '', notes: '', from: today, to: shiftDate(today, 60), week: 'ALL' as MonthWeek, fill: true })
  const [weekdays, setWeekdays] = useState<number[]>([0])
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const dates = useMemo(() => recurringDates({ from: values.from, to: values.to, weekdays, week: values.week }), [values.from, values.to, values.week, weekdays])
  const chosen = dates.filter((date) => !skipped.has(date))
  const chapels = useChapels()
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((current) => ({ ...current, [key]: value }))

  const create = useAction((body: object) => api<RecurringResult>('/api/celebrations/recurring', json('POST', body)), {
    success: resultText,
    invalidate: [['celebrations'], ['dashboard']],
    onSuccess: () => navigate('/escalas', { replace: true }),
  })

  function submit() {
    const { title, time, chapelId, location, notes, fill } = values
    const parsed = recurringCelebrationSchema.safeParse({ title, time, chapelId, location, notes, fill, dates: chosen })
    if (parsed.success) {
      setErrors({})
      return create.mutate(parsed.data)
    }
    setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]).reverse()))
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={{ to: '/escalas', label: 'Escalas' }} title="Repetir missas" description="Cadastre de uma vez as missas que acontecem toda semana. Cada data ganha a própria escala, que você pode mudar depois." />
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <FormSection title="A missa">
          <Field label="Nome ou tipo" error={errors.title} className="sm:col-span-2">
            <Input autoFocus placeholder="Missa dominical" value={values.title} onChange={(event) => set('title', event.target.value)} />
          </Field>
          <TitlePresets className="-mt-1 sm:col-span-2" value={values.title} onPick={(title) => set('title', title)} />
          <Field label="Horário" error={errors.time}>
            <Input type="time" value={values.time} onChange={(event) => set('time', event.target.value)} />
          </Field>
          {chapels.data?.length ? (
            <Field label="Comunidade" hint="A sugestão de nomes usa quem é desta comunidade." error={errors.chapelId}>
              <Select value={values.chapelId} onChange={(event) => set('chapelId', event.target.value)}>
                <CommunityOptions chapels={chapels.data} />
              </Select>
            </Field>
          ) : null}
          <Field label="Local" optional error={errors.location} className={chapels.data?.length ? 'sm:col-span-2' : undefined}>
            <Input placeholder="Salão paroquial, endereço…" value={values.location} onChange={(event) => set('location', event.target.value)} />
          </Field>
          <Field label="Observações" optional error={errors.notes} className="sm:col-span-2">
            <Textarea rows={2} className="min-h-20" placeholder="Aparecem em todas as escalas criadas." value={values.notes} onChange={(event) => set('notes', event.target.value)} />
          </Field>
        </FormSection>

        <FormSection title="Quando" description="A cor de cada data segue o calendário litúrgico.">
          <WeekdayPicker value={weekdays} onChange={setWeekdays} />
          <Field label="Repetição" className="sm:col-span-2">
            <Select value={values.week} onChange={(event) => set('week', event.target.value as MonthWeek)}>
              {MONTH_WEEKS.map((week) => (
                <option key={week} value={week}>
                  {MONTH_WEEK_LABELS[week]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="De">
            <Input type="date" value={values.from} onChange={(event) => set('from', event.target.value)} />
          </Field>
          <Field label="Até" hint={dates.length === MAX_RECURRING ? `Mostrando as primeiras ${MAX_RECURRING} datas, o máximo por vez.` : undefined}>
            <Input type="date" value={values.to} onChange={(event) => set('to', event.target.value)} />
          </Field>
          <DatePreview
            dates={dates}
            time={values.time}
            skipped={skipped}
            onToggle={(date) =>
              setSkipped((current) => {
                const next = new Set(current)
                if (!next.delete(date)) next.add(date)
                return next
              })
            }
          />
          {dates.length ? <p className="text-[15px] text-muted sm:col-span-2">Toque numa data para tirar da lista.</p> : null}
          {errors.dates ? <p className="text-[15px] text-danger sm:col-span-2">{errors.dates}</p> : null}
        </FormSection>

        <FormSection title="Coroinhas">
          <Checkbox
            className="sm:col-span-2"
            label="Já sugerir os nomes de cada escala"
            description="Divide as funções entre os coroinhas ativos, começando por quem serviu menos. As escalas ficam em preparação até você publicar."
            checked={values.fill}
            onChange={(event) => set('fill', event.target.checked)}
          />
        </FormSection>

        <FormActions>
          <Button variant="ghost" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" loading={create.isPending} disabled={chosen.length === 0}>
            Criar {plural(chosen.length, 'missa', 'missas')}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}
