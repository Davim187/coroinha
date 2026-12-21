import { toast } from 'sonner'
import { errorMessage } from '@/lib/mutation'

export function exportError(error: unknown) {
  toast.error(errorMessage(error, 'Não foi possível exportar.'))
}
