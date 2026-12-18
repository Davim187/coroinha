import type { FormField, FormFieldType, FormStatus } from '@coroinha/contracts'

export type FormDraft = {
  title: string
  description: string
  status: FormStatus
  successMessage: string
  fields: FormField[]
}

export function newFieldId() {
  return Math.random().toString(36).slice(2, 10).padEnd(8, '0')
}

export function newField(type: FormFieldType = 'SHORT_TEXT', label = ''): FormField {
  return {
    id: newFieldId(),
    type,
    label,
    help: null,
    required: false,
    options: type === 'SELECT' || type === 'MULTI' ? ['Opção 1', 'Opção 2'] : [],
  }
}

function field(type: FormFieldType, label: string, extra: Partial<FormField> = {}): FormField {
  return { ...newField(type, label), ...extra }
}

export type FormTemplate = { id: string; title: string; description: string; build: () => FormDraft }

export const templates: FormTemplate[] = [
  {
    id: 'em-branco',
    title: 'Em branco',
    description: 'Comece do zero e monte as perguntas.',
    build: () => ({ title: '', description: '', status: 'DRAFT', successMessage: '', fields: [newField()] }),
  },
  {
    id: 'cadastro-coroinha',
    title: 'Cadastro de coroinha',
    description: 'Dados da criança e do responsável, para a família preencher.',
    build: () => ({
      title: 'Cadastro de coroinha',
      description: 'Preencha os dados para a inscrição na Pastoral de Coroinhas.',
      status: 'DRAFT',
      successMessage: 'Inscrição recebida! A coordenação vai entrar em contato.',
      fields: [
        field('SHORT_TEXT', 'Nome completo do coroinha', { required: true }),
        field('DATE', 'Data de nascimento', { required: true }),
        field('PHONE', 'Telefone do coroinha'),
        field('SHORT_TEXT', 'Nome do responsável', { required: true }),
        field('PHONE', 'Telefone do responsável', { required: true }),
        field('EMAIL', 'E-mail do responsável'),
        field('SHORT_TEXT', 'Endereço'),
        field('SELECT', 'Já fez a Primeira Eucaristia?', { required: true, options: ['Sim', 'Não', 'Em preparação'] }),
        field('MULTI', 'Em quais horários pode servir?', { options: ['Sábado à tarde', 'Domingo de manhã', 'Domingo à noite', 'Dias de semana'] }),
        field('LONG_TEXT', 'Observações (alergias, restrições, etc.)'),
      ],
    }),
  },
  {
    id: 'contribuicao',
    title: 'Registro de contribuição',
    description: 'Quem contribuiu, quanto e de que forma.',
    build: () => ({
      title: 'Registro de contribuição',
      description: 'Informe sua contribuição para a Pastoral de Coroinhas.',
      status: 'DRAFT',
      successMessage: 'Obrigado pela contribuição! Deus abençoe.',
      fields: [
        field('SHORT_TEXT', 'Nome de quem contribuiu', { required: true }),
        field('PHONE', 'Telefone para contato'),
        field('MONEY', 'Valor', { required: true, help: 'Por exemplo: 50,00' }),
        field('DATE', 'Data da contribuição', { required: true }),
        field('SELECT', 'Forma de pagamento', { required: true, options: ['Pix', 'Dinheiro', 'Transferência', 'Outra'] }),
        field('SHORT_TEXT', 'Coroinha ou campanha relacionada'),
        field('YES_NO', 'Deseja que o nome apareça nos agradecimentos?'),
        field('LONG_TEXT', 'Observações'),
      ],
    }),
  },
]
