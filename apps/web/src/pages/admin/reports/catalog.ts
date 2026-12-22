import type { Permission } from '@coroinha/contracts'
import { CalendarCheck, ClipboardList, FileDown, FileSpreadsheet, FileText, HandCoins, Ticket, UsersRound } from 'lucide-react'
import type { ComponentType } from 'react'
import { ChaliceIcon } from '@/components/liturgical-icons'
import { formatDate } from '@/lib/format'

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>
/** `community`: o relatório pode ser filtrado por Matriz ou capela. */
export type Report = { key: string; title: string; description: string; permission: Permission; icon: Icon; period: boolean; community?: boolean }

export const reports: Report[] = [
  { key: 'escalas', title: 'Escalas', description: 'Funções e nomes de cada celebração.', permission: 'scales.read', icon: ChaliceIcon, period: true, community: true },
  { key: 'presencas', title: 'Presenças', description: 'Quem esteve em cada celebração.', permission: 'scales.read', icon: ClipboardList, period: true, community: true },
  { key: 'coroinhas', title: 'Coroinhas', description: 'Cadastro completo, inclusive arquivados.', permission: 'coroinhas.read', icon: UsersRound, period: false, community: true },
  { key: 'rifas', title: 'Rifas', description: 'Campanhas, números vendidos e valores.', permission: 'raffles.read', icon: Ticket, period: false },
  { key: 'arrecadacoes', title: 'Arrecadações', description: 'Saldo e participantes por campanha.', permission: 'fundraising.read', icon: HandCoins, period: true },
  { key: 'reunioes', title: 'Reuniões', description: 'Agenda e situação das reuniões.', permission: 'meetings.read', icon: CalendarCheck, period: true },
]

export type ColumnKind = 'text' | 'number' | 'date' | 'money'
export type ReportColumn = { key: string; label: string; kind?: ColumnKind }
export type TableReport = { columns: ReportColumn[]; items: Record<string, string | number | null>[] }

export type ExportFormat = 'pdf' | 'xlsx' | 'csv'
export const formats: { value: ExportFormat; label: string; extension: string; icon: Icon }[] = [
  { value: 'pdf', label: 'PDF', extension: 'pdf', icon: FileText },
  { value: 'xlsx', label: 'Excel', extension: 'xlsx', icon: FileSpreadsheet },
  { value: 'csv', label: 'CSV', extension: 'csv', icon: FileDown },
]

/** Colunas escolhidas por relatório e o último formato usado, guardados neste navegador. */
export type ReportPrefs = { columns: Record<string, string[]>; format: ExportFormat }
const PREFS_KEY = 'coroinha-relatorios'

export function loadPrefs(): ReportPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<ReportPrefs>
    return {
      columns: saved.columns && typeof saved.columns === 'object' ? saved.columns : {},
      format: formats.some((item) => item.value === saved.format) ? saved.format! : 'pdf',
    }
  } catch {
    return { columns: {}, format: 'pdf' }
  }
}

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function cellText(value: string | number | null | undefined, kind: ColumnKind | undefined) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value)
  if (kind === 'money' && Number.isFinite(Number(value))) return money.format(Number(value))
  return value
}

export function savePrefs(prefs: ReportPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // Sem armazenamento: a escolha vale só para esta sessão.
  }
}
