import { PageHeader } from '@/components/ui/primitives'
import { GROUP_LABELS } from '@/domain/pricing/options'
import type { OptionGroup } from '@/types'

// Pendiente: pantalla en construcción.
export function OptionsPage({ group }: { group: OptionGroup }) {
  return <PageHeader title={GROUP_LABELS[group].plural} />
}
