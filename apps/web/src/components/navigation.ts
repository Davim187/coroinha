import type { Permission } from '@coroinha/contracts'
import {
  CalendarDays,
  ChartColumnBig,
  Church,
  ClipboardList,
  HandCoins,
  House,
  Settings2,
  Ticket,
  UserCog,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  permission?: Permission | 'admin'
  end?: boolean
  keywords?: string
}

export const navigation: { label?: string; items: NavItem[] }[] = [
  {
    items: [{ to: '/', label: 'Início', icon: House, end: true, keywords: 'painel visão geral dashboard' }],
  },
  {
    label: 'Pastoral',
    items: [
      { to: '/coroinhas', label: 'Coroinhas', icon: UsersRound, permission: 'coroinhas.read', keywords: 'cadastro pessoas' },
      { to: '/escalas', label: 'Escalas', icon: Church, permission: 'scales.read', keywords: 'missas celebrações funções presença' },
      { to: '/agenda', label: 'Agenda', icon: CalendarDays, permission: 'meetings.read', keywords: 'reuniões calendário' },
      { to: '/formularios', label: 'Formulários', icon: ClipboardList, permission: 'forms.read', keywords: 'inscrição cadastro respostas link contribuição' },
    ],
  },
  {
    label: 'Finanças',
    items: [
      { to: '/rifas', label: 'Rifas', icon: Ticket, permission: 'raffles.read', keywords: 'blocos miniblocos prestação' },
      { to: '/arrecadacoes', label: 'Arrecadações', icon: HandCoins, permission: 'fundraising.read', keywords: 'campanhas lançamentos saldo' },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { to: '/relatorios', label: 'Relatórios', icon: ChartColumnBig, permission: 'reports.read', keywords: 'exportar csv pdf' },
      { to: '/usuarios', label: 'Usuários', icon: UserCog, permission: 'admin', keywords: 'permissões contas equipe' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings2, permission: 'admin', keywords: 'auditoria ajustes' },
    ],
  },
]

export const quickActions: NavItem[] = [
  { to: '/coroinhas/novo', label: 'Cadastrar coroinha', icon: UsersRound, permission: 'coroinhas.write' },
  { to: '/escalas/nova', label: 'Nova celebração', icon: Church, permission: 'scales.write' },
  { to: '/agenda/nova', label: 'Agendar reunião', icon: CalendarDays, permission: 'meetings.write' },
  { to: '/formularios/novo', label: 'Novo formulário', icon: ClipboardList, permission: 'forms.write' },
  { to: '/rifas/nova', label: 'Nova rifa', icon: Ticket, permission: 'raffles.write' },
  { to: '/arrecadacoes/nova', label: 'Nova arrecadação', icon: HandCoins, permission: 'fundraising.write' },
]
