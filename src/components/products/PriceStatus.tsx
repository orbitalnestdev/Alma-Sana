import { AlertTriangle, Check, RefreshCw } from 'lucide-react'
import type { ProductPriceStatus } from '@/domain/products/pricing'
import { useFormat } from '@/hooks/useApp'
import { Badge, Button, Tooltip } from '../ui/primitives'

/** Estado del precio guardado frente al que daría la configuración actual. */
export function PriceStatusBadge({ status }: { status: ProductPriceStatus }) {
  const format = useFormat()
  if (status.kind === 'invalid') {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge tone="red">
          <AlertTriangle className="size-3" aria-hidden /> Necesita revisión
        </Badge>
        <span className="max-w-40 text-[12px] leading-snug text-muted">{status.reason}</span>
      </div>
    )
  }
  if (status.outdated) {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge tone="amber">Desactualizado</Badge>
        <span className="tnum text-[12px] text-muted">
          Nuevo: <span className="font-medium text-ink">{format.money(status.breakdown.finalPrice)}</span>
        </span>
      </div>
    )
  }
  return (
    <Badge tone="green">
      <Check className="size-3" aria-hidden /> Al día
    </Badge>
  )
}

export function UpdatePriceButton({ productName, onClick, disabled, compact }: { productName: string; onClick: () => void; disabled?: boolean; compact?: boolean }) {
  if (compact) {
    return (
      <Tooltip content="Actualizar precio">
        <Button variant="subtle" size="icon-sm" onClick={onClick} disabled={disabled} aria-label={`Actualizar precio de ${productName}`}>
          <RefreshCw />
        </Button>
      </Tooltip>
    )
  }
  return (
    <Button variant="subtle" size="sm" onClick={onClick} disabled={disabled} aria-label={`Actualizar precio de ${productName}`}>
      <RefreshCw /> Actualizar precio
    </Button>
  )
}
