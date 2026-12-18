import type { FormAnswer, FormAnswers, PublicFormView } from '@coroinha/contracts'
import { validateFormAnswers } from '@coroinha/validators'
import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleCheck, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ParishMark } from '@/components/parish-mark'
import { useBrand } from '@/lib/brand'
import { api, ApiError } from '@/lib/api'
import { errorMessage, json } from '@/lib/mutation'
import { AnswerInput } from './answer-input'

function Frame({ parishName, children }: { parishName?: string; children: React.ReactNode }) {
  const brand = useBrand()
  const name = parishName ?? brand.data?.parishName
  return (
    <div className="min-h-dvh bg-bg">
      <header className="border-b border-rail-line bg-rail px-4 pt-8 pb-16 text-center text-rail-ink sm:pt-10 sm:pb-20">
        <ParishMark logo={brand.data?.parishLogo} name={name} size={72} className="shadow-[0_10px_22px_-12px_rgb(60_30_10/0.55)]" />
        <p className="mx-auto mt-3 max-w-md font-display text-[16px] leading-snug">{name ?? 'Coroinhas'}</p>
      </header>
      <div className="mx-auto -mt-10 max-w-2xl px-4 pb-12 sm:-mt-12">{children}</div>
    </div>
  )
}

function Message({ icon: Icon, tone, title, text }: { icon: typeof CircleCheck; tone: 'success' | 'danger'; title: string; text: string }) {
  return (
    <div className="rounded-card border border-line/70 bg-surface px-6 py-14 text-center shadow-md dark:border-line">
      <Icon className={tone === 'success' ? 'mx-auto size-9 text-success' : 'mx-auto size-9 text-danger'} strokeWidth={1.75} />
      <h1 className="mt-4 font-display text-[24px] text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">{text}</p>
    </div>
  )
}

export function PublicFormPage() {
  const { slug = '' } = useParams()
  const query = useQuery({
    queryKey: ['public-form', slug],
    queryFn: () => api<PublicFormView>(`/api/public/forms/${encodeURIComponent(slug)}`),
    retry: false,
  })

  if (query.isLoading) {
    return (
      <Frame>
        <div className="space-y-4 rounded-card border border-line/70 bg-surface p-8 shadow-md dark:border-line" aria-busy="true" aria-label="Carregando">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="mt-6 h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </Frame>
    )
  }
  if (query.isError || !query.data) {
    const closed = query.error instanceof ApiError && query.error.status === 410
    return (
      <Frame>
        <Message
          icon={CircleAlert}
          tone="danger"
          title={closed ? 'Formulário encerrado' : 'Formulário indisponível'}
          text={closed ? errorMessage(query.error) : 'Confira o link recebido. Se o problema continuar, fale com a coordenação.'}
        />
      </Frame>
    )
  }
  return <Fill slug={slug} form={query.data} />
}

function Fill({ slug, form }: { slug: string; form: PublicFormView }) {
  const [answers, setAnswers] = useState<FormAnswers>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const submit = useMutation({
    mutationFn: (body: FormAnswers) => api<{ id: string; message: string }>(`/api/public/forms/${encodeURIComponent(slug)}/responses`, json('POST', { answers: body })),
    onError: (error) => {
      const details = error instanceof ApiError ? (error.details as { fieldErrors?: Record<string, string> } | null) : null
      if (details?.fieldErrors) setErrors(details.fieldErrors)
      setFailure(errorMessage(error, 'Não foi possível enviar. Tente novamente.'))
    },
  })

  if (submit.isSuccess) {
    return (
      <Frame parishName={form.parishName}>
        <Message icon={CircleCheck} tone="success" title="Resposta enviada" text={submit.data.message} />
        <div className="mt-4 text-center">
          <Button
            variant="ghost"
            onClick={() => {
              setAnswers({})
              submit.reset()
            }}
          >
            Enviar outra resposta
          </Button>
        </div>
      </Frame>
    )
  }

  const update = (id: string, value: FormAnswer) => {
    setAnswers((current) => ({ ...current, [id]: value }))
    if (errors[id]) setErrors(({ [id]: _removed, ...rest }) => rest)
  }

  return (
    <Frame parishName={form.parishName}>
      <form
        noValidate
        className="rounded-card border border-line/70 bg-surface p-6 shadow-md sm:p-9 dark:border-line"
        onSubmit={(event) => {
          event.preventDefault()
          setFailure(null)
          const result = validateFormAnswers(form.fields, answers)
          setErrors(result.errors)
          const first = form.fields.find((field) => result.errors[field.id])
          if (first) {
            setFailure('Confira as respostas destacadas.')
            document.getElementById(`q-${first.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            return
          }
          submit.mutate(result.answers)
        }}
      >
        <h1 className="font-display text-[26px] leading-tight text-ink sm:text-[30px]">{form.title}</h1>
        {form.description ? <p className="mt-2 text-[15px] whitespace-pre-line text-muted">{form.description}</p> : null}
        {form.fields.some((field) => field.required) ? (
          <p className="mt-4 text-xs text-muted">
            <span className="text-danger">*</span> resposta obrigatória
          </p>
        ) : null}
        <div className="mt-8 grid grid-cols-1 gap-6">
          {form.fields.map((field) => (
            <div key={field.id} id={`q-${field.id}`}>
              <AnswerInput field={field} value={answers[field.id]} error={errors[field.id]} disabled={submit.isPending} onChange={(value) => update(field.id, value)} />
            </div>
          ))}
        </div>
        {failure ? (
          <div role="alert" className="mt-6 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
            {failure}
          </div>
        ) : null}
        <Button type="submit" size="lg" className="mt-8 w-full sm:w-auto" loading={submit.isPending}>
          Enviar resposta
        </Button>
      </form>
    </Frame>
  )
}
