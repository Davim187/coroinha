import { FORM_CHOICE_TYPES, FORM_FIELD_LABELS, FORM_FIELD_TYPES, type FormDetail, type FormField, type FormFieldType } from '@coroinha/contracts'
import { formBodySchema } from '@coroinha/validators'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Copy, FileText, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { RequirePermission } from '@/components/access'
import { Field, FormActions, FormSection } from '@/components/form'
import { PageHeader } from '@/components/layout'
import { DetailSkeleton } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { api } from '@/lib/api'
import { json, useAction } from '@/lib/mutation'
import { cn } from '@/lib/utils'
import { AnswerInput } from './answer-input'
import { newField, newFieldId, templates, type FormDraft } from './templates'

export function FormBuilderPage() {
  return (
    <RequirePermission permission="forms.write">
      <FormBuilderLoader />
    </RequirePermission>
  )
}

function fromDetail(form: FormDetail): FormDraft {
  return {
    title: form.title,
    description: form.description ?? '',
    status: form.status,
    successMessage: form.successMessage ?? '',
    fields: form.fields,
  }
}

function FormBuilderLoader() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const existing = useQuery({ queryKey: ['form', id], queryFn: () => api<FormDetail>(`/api/forms/${id}`), enabled: Boolean(id) })
  if (id) {
    if (existing.isLoading || !existing.data) return <DetailSkeleton />
    return <Builder key={existing.data.id} id={id} initial={fromDetail(existing.data)} responseCount={existing.data.responseCount} />
  }
  const template = templates.find((item) => item.id === params.get('modelo'))
  if (!template) return <TemplatePicker onPick={(modelo) => setParams({ modelo }, { replace: true })} />
  return <Builder key={template.id} initial={template.build()} responseCount={0} />
}

function TemplatePicker({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader back={{ to: '/formularios', label: 'Formulários' }} title="Novo formulário" description="Escolha um ponto de partida. Dá para mudar tudo depois." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {templates.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => onPick(template.id)}
            className="flex flex-col items-start rounded-card border border-line/70 bg-surface p-5 text-left shadow-sm dark:border-line transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/25 focus-visible:outline-none"
          >
            <span className="mb-4 grid size-11 place-items-center rounded-full bg-accent-soft text-accent-strong">
              <FileText className="size-5" strokeWidth={1.75} />
            </span>
            <span className="text-[15px] font-semibold text-ink">{template.title}</span>
            <span className="mt-1 text-sm text-muted">{template.description}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

type Errors = Record<string, string>

/** Opções digitadas, uma por linha. */
function linesOf(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function Builder({ id, initial, responseCount }: { id?: string; initial: FormDraft; responseCount: number }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<FormDraft>(initial)
  const [optionsText, setOptionsText] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial.fields.map((field) => [field.id, field.options.join('\n')])),
  )
  const [errors, setErrors] = useState<Errors>({})
  const [mode, setMode] = useState<'edit' | 'preview'>('edit')
  const [focusId, setFocusId] = useState<string | null>(null)

  useEffect(() => {
    if (!focusId) return
    document.getElementById(`label-${focusId}`)?.focus()
    setFocusId(null)
  }, [focusId])

  const save = useAction((body: unknown) => api<FormDetail>(id ? `/api/forms/${id}` : '/api/forms', json(id ? 'PATCH' : 'POST', body)), {
    success: id ? 'Formulário atualizado.' : 'Formulário criado.',
    invalidate: [['forms'], ['form', id]],
    onSuccess: (saved) => navigate(`/formularios/${saved.id}`, { replace: true }),
  })

  const setField = (fieldId: string, patch: Partial<FormField>) =>
    setDraft((current) => ({ ...current, fields: current.fields.map((field) => (field.id === fieldId ? { ...field, ...patch } : field)) }))

  const move = (index: number, delta: number) =>
    setDraft((current) => {
      const fields = [...current.fields]
      const target = index + delta
      if (target < 0 || target >= fields.length) return current
      ;[fields[index], fields[target]] = [fields[target]!, fields[index]!]
      return { ...current, fields }
    })

  const insert = (field: FormField, at: number) => {
    setDraft((current) => {
      const fields = [...current.fields]
      fields.splice(at, 0, field)
      return { ...current, fields }
    })
    setOptionsText((current) => ({ ...current, [field.id]: field.options.join('\n') }))
    setFocusId(field.id)
  }

  const changeType = (field: FormField, type: FormFieldType) => {
    const choice = FORM_CHOICE_TYPES.includes(type)
    if (choice && !linesOf(optionsText[field.id] ?? '').length) {
      setOptionsText((current) => ({ ...current, [field.id]: 'Opção 1\nOpção 2' }))
    }
    setField(field.id, { type })
  }

  function submit() {
    const body = {
      ...draft,
      fields: draft.fields.map((field) => ({
        ...field,
        help: field.help?.trim() || null,
        options: FORM_CHOICE_TYPES.includes(field.type) ? linesOf(optionsText[field.id] ?? '') : [],
      })),
    }
    const result = formBodySchema.safeParse(body)
    if (!result.success) {
      const next: Errors = {}
      for (const issue of result.error.issues) {
        const [first, index] = issue.path
        const key = first === 'fields' && typeof index === 'number' ? (body.fields[index]?.id ?? 'fields') : String(first)
        next[key] ??= issue.message
      }
      setErrors(next)
      setMode('edit')
      toast.error(result.error.issues[0]?.message ?? 'Verifique o formulário.')
      return
    }
    setErrors({})
    save.mutate(result.data)
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        back={id ? { to: `/formularios/${id}`, label: initial.title } : { to: '/formularios/novo', label: 'Modelos' }}
        title={id ? 'Editar formulário' : 'Novo formulário'}
        actions={
          <Segmented
            label="Modo"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'edit', label: 'Editar' },
              { value: 'preview', label: 'Pré-visualizar' },
            ]}
          />
        }
      />
      {id && responseCount > 0 ? (
        <p className="mb-6 rounded-2xl border border-warning/25 bg-warning-soft px-4 py-3 text-sm text-ink-2">
          Este formulário já tem {responseCount} {responseCount === 1 ? 'resposta' : 'respostas'}. Ao remover uma pergunta, as respostas dela deixam de aparecer.
        </p>
      ) : null}

      {mode === 'preview' ? (
        <Card className="mx-auto max-w-2xl p-6 sm:p-8">
          <h2 className="text-[24px] font-bold leading-tight text-ink">{draft.title || 'Sem título'}</h2>
          {draft.description ? <p className="mt-2 text-[15px] whitespace-pre-line text-muted">{draft.description}</p> : null}
          <div className="mt-8 grid grid-cols-1 gap-6">
            {draft.fields.map((field) => (
              <AnswerInput
                key={field.id}
                field={{ ...field, options: linesOf(optionsText[field.id] ?? '') }}
                value={undefined}
                onChange={() => undefined}
              />
            ))}
          </div>
          <Button className="mt-8" disabled>
            Enviar resposta
          </Button>
        </Card>
      ) : (
        <div>
          <FormSection title="Sobre o formulário" description="O que aparece no topo para quem vai responder.">
            <Field label="Título" error={errors.title} className="sm:col-span-2">
              <Input autoFocus={!id} value={draft.title} placeholder="Cadastro de coroinha" onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
            </Field>
            <Field label="Descrição" optional error={errors.description} className="sm:col-span-2">
              <Textarea rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </Field>
            <Field label="Situação" hint={draft.status === 'OPEN' ? 'Qualquer pessoa com o link pode responder.' : draft.status === 'DRAFT' ? 'O link ainda não funciona.' : 'O link mostra que o formulário foi encerrado.'}>
              <Select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as FormDraft['status'] })}>
                <option value="DRAFT">Rascunho</option>
                <option value="OPEN">Recebendo respostas</option>
                <option value="CLOSED">Encerrado</option>
              </Select>
            </Field>
            <Field label="Mensagem após o envio" optional error={errors.successMessage}>
              <Input value={draft.successMessage} placeholder="Resposta enviada. Obrigado!" onChange={(event) => setDraft({ ...draft, successMessage: event.target.value })} />
            </Field>
          </FormSection>

          <section className="py-7">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Perguntas</h2>
                <p className="mt-1 text-sm text-muted">Na ordem em que aparecem para quem responde.</p>
              </div>
            </div>
            {errors.fields ? <p className="mb-3 text-sm text-danger">{errors.fields}</p> : null}
            <ol className="grid grid-cols-1 gap-3">
              {draft.fields.map((field, index) => {
                const choice = FORM_CHOICE_TYPES.includes(field.type)
                const error = errors[field.id]
                return (
                  <li key={field.id}>
                    <Card className={cn('p-4 sm:p-5', error && 'border-danger/50')}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-semibold text-ink-2">{index + 1}</span>
                        <Select aria-label="Tipo da pergunta" className="w-48" value={field.type} onChange={(event) => changeType(field, event.target.value as FormFieldType)}>
                          {FORM_FIELD_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {FORM_FIELD_LABELS[type]}
                            </option>
                          ))}
                        </Select>
                        <Checkbox className="ml-1" label="Obrigatória" checked={field.required} onChange={(event) => setField(field.id, { required: event.target.checked })} />
                        <div className="ml-auto flex items-center">
                          <Button variant="ghost" size="icon-sm" aria-label="Subir" disabled={index === 0} onClick={() => move(index, -1)}>
                            <ArrowUp />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label="Descer" disabled={index === draft.fields.length - 1} onClick={() => move(index, 1)}>
                            <ArrowDown />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Duplicar"
                            onClick={() => insert({ ...field, id: newFieldId(), options: linesOf(optionsText[field.id] ?? '') }, index + 1)}
                          >
                            <Copy />
                          </Button>
                          <Button
                            variant="danger-ghost"
                            size="icon-sm"
                            aria-label="Remover"
                            disabled={draft.fields.length === 1}
                            onClick={() => setDraft({ ...draft, fields: draft.fields.filter((item) => item.id !== field.id) })}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Pergunta" className="sm:col-span-2">
                          <Input id={`label-${field.id}`} value={field.label} placeholder="Ex.: Nome completo" onChange={(event) => setField(field.id, { label: event.target.value })} />
                        </Field>
                        <Field label="Dica" optional className={choice ? undefined : 'sm:col-span-2'}>
                          <Input value={field.help ?? ''} placeholder="Texto de ajuda abaixo da pergunta" onChange={(event) => setField(field.id, { help: event.target.value })} />
                        </Field>
                        {choice ? (
                          <Field label="Opções" hint="Uma por linha.">
                            <Textarea
                              rows={4}
                              className="min-h-0"
                              value={optionsText[field.id] ?? ''}
                              onChange={(event) => setOptionsText((current) => ({ ...current, [field.id]: event.target.value }))}
                            />
                          </Field>
                        ) : null}
                      </div>
                      {error ? <p className="mt-3 text-xs text-danger">{error}</p> : null}
                    </Card>
                  </li>
                )
              })}
            </ol>
            <Button variant="outline" className="mt-3 w-full border-dashed" onClick={() => insert(newField(), draft.fields.length)}>
              <Plus />
              Adicionar pergunta
            </Button>
          </section>
        </div>
      )}

      <FormActions>
        <Button variant="ghost" onClick={() => navigate(id ? `/formularios/${id}` : '/formularios')}>
          Cancelar
        </Button>
        <Button loading={save.isPending} onClick={submit}>
          {id ? 'Salvar alterações' : 'Criar formulário'}
        </Button>
      </FormActions>
    </div>
  )
}
