import type { CelebrationDetail } from '@coroinha/contracts'
import { CircleCheckBig, Copy, FileDown, FileSpreadsheet, MessageCircle, MoreHorizontal, Pencil, Printer, RotateCcw, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownContent, DropdownItem, DropdownMenu, DropdownSeparator, DropdownTrigger } from '@/components/ui/menu'
import { downloadFile } from '@/lib/api'
import { errorMessage } from '@/lib/mutation'

export function ActionsMenu({
  celebration,
  canWrite,
  onShare,
  onDuplicate,
  onTransition,
  onRemove,
}: {
  celebration: CelebrationDetail
  canWrite: boolean
  onShare: () => void
  onDuplicate: () => void
  onTransition: (action: 'complete' | 'reopen') => void
  onRemove: () => void
}) {
  function download(kind: 'csv' | 'pdf') {
    downloadFile(`/api/celebrations/${celebration.id}/export.${kind}`, `escala-${celebration.date}.${kind}`).catch((error) =>
      toast.error(errorMessage(error, 'Não foi possível exportar.')),
    )
  }
  return (
    <DropdownMenu>
      <DropdownTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Mais ações">
          <MoreHorizontal />
        </Button>
      </DropdownTrigger>
      <DropdownContent className="w-64">
        {canWrite && celebration.status !== 'COMPLETED' ? (
          <DropdownItem asChild>
            <Link to={`/escalas/${celebration.id}/editar`}>
              <Pencil />
              Editar dados
            </Link>
          </DropdownItem>
        ) : null}
        {canWrite ? (
          <DropdownItem icon={<Copy />} onSelect={onDuplicate}>
            Duplicar para outra data
          </DropdownItem>
        ) : null}
        {canWrite && celebration.status === 'PUBLISHED' ? (
          <DropdownItem icon={<CircleCheckBig />} onSelect={() => onTransition('complete')}>
            Marcar como concluída
          </DropdownItem>
        ) : null}
        {canWrite && celebration.status === 'COMPLETED' ? (
          <DropdownItem icon={<RotateCcw />} onSelect={() => onTransition('reopen')}>
            Reabrir para edição
          </DropdownItem>
        ) : null}
        {canWrite ? <DropdownSeparator /> : null}
        <DropdownItem icon={<MessageCircle />} onSelect={onShare}>
          Enviar no WhatsApp
        </DropdownItem>
        <DropdownItem asChild>
          <Link to={`/imprimir/escalas/${celebration.id}`} target="_blank">
            <Printer />
            Imprimir
          </Link>
        </DropdownItem>
        <DropdownItem icon={<FileDown />} onSelect={() => download('pdf')}>
          Baixar PDF
        </DropdownItem>
        <DropdownItem icon={<FileSpreadsheet />} onSelect={() => download('csv')}>
          Baixar planilha (CSV)
        </DropdownItem>
        {canWrite ? (
          <>
            <DropdownSeparator />
            <DropdownItem icon={<Trash2 />} danger onSelect={onRemove}>
              Excluir escala
            </DropdownItem>
          </>
        ) : null}
      </DropdownContent>
    </DropdownMenu>
  )
}
