import type { FormAnswer, FormField } from '@coroinha/contracts'
import { Field } from '@/components/form'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/** Controle de resposta para uma pergunta, conforme o tipo. */
export function AnswerInput({
  field,
  value,
  onChange,
  error,
  disabled,
}: {
  field: FormField
  value: FormAnswer | undefined
  onChange: (value: FormAnswer) => void
  error?: string
  disabled?: boolean
}) {
  const label = (
    <span>
      {field.label || 'Pergunta sem título'}
      {field.required ? <span className="ml-0.5 text-danger" aria-hidden>*</span> : null}
    </span>
  )
  const text = typeof value === 'string' ? value : ''

  if (field.type === 'MULTI' || field.type === 'YES_NO') {
    const options = field.type === 'YES_NO' ? ['Sim', 'Não'] : field.options
    const picked = Array.isArray(value) ? value : []
    return (
      <fieldset className="grid grid-cols-1 content-start gap-2" aria-invalid={error ? true : undefined}>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">{label}</legend>
        {field.help ? <p className="-mt-1 text-xs text-muted">{field.help}</p> : null}
        <div className={cn('grid gap-2', field.type === 'YES_NO' && 'flex gap-5')}>
          {options.map((option) =>
            field.type === 'MULTI' ? (
              <Checkbox
                key={option}
                label={option}
                disabled={disabled}
                checked={picked.includes(option)}
                onChange={(event) => onChange(event.target.checked ? [...picked, option] : picked.filter((item) => item !== option))}
              />
            ) : (
              <label key={option} className="flex cursor-pointer items-center gap-2 text-sm text-ink">
                <input
                  type="radio"
                  name={field.id}
                  disabled={disabled}
                  checked={text === option}
                  onChange={() => onChange(option)}
                  className="size-4 cursor-pointer accent-[var(--brand)]"
                />
                {option}
              </label>
            ),
          )}
        </div>
        {error ? <p className="text-xs text-danger">{error}</p> : null}
      </fieldset>
    )
  }

  const common = { disabled, value: text }
  let control
  switch (field.type) {
    case 'LONG_TEXT':
      control = <Textarea rows={4} maxLength={5000} {...common} onChange={(event) => onChange(event.target.value)} />
      break
    case 'SELECT':
      control = (
        <Select {...common} onChange={(event) => onChange(event.target.value)}>
          <option value="">Selecione…</option>
          {field.options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </Select>
      )
      break
    case 'DATE':
      control = <Input type="date" {...common} onChange={(event) => onChange(event.target.value)} />
      break
    case 'NUMBER':
      control = <Input inputMode="decimal" {...common} onChange={(event) => onChange(event.target.value)} />
      break
    case 'MONEY':
      control = <Input inputMode="decimal" placeholder="0,00" {...common} onChange={(event) => onChange(event.target.value)} />
      break
    case 'PHONE':
      control = <Input type="tel" autoComplete="tel" placeholder="(00) 00000-0000" {...common} onChange={(event) => onChange(event.target.value)} />
      break
    case 'EMAIL':
      control = <Input type="email" autoComplete="email" {...common} onChange={(event) => onChange(event.target.value)} />
      break
    default:
      control = <Input maxLength={300} {...common} onChange={(event) => onChange(event.target.value)} />
  }
  return (
    <Field label={label} error={error} hint={field.help ?? undefined}>
      {control}
    </Field>
  )
}
