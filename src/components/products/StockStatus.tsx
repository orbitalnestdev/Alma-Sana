import type { Product, SaleMode } from '@/types'
import { Badge, cn } from '../ui/primitives'
import { formatStock, stockLevel } from './stock'

/** Cantidad en stock con su aviso: "Stock bajo" (ámbar) o "Sin stock" (rojo). "∞" si no controla. */
export function StockStatus({ product, mode, className }: { product: Pick<Product, 'stock' | 'stockMin'>; mode: SaleMode | undefined; className?: string }) {
  const level = stockLevel(product)
  if (level === 'untracked' || product.stock === null) {
    return (
      <span className={cn('text-muted', className)}>
        <span aria-hidden>∞</span>
        <span className="sr-only">No controla stock</span>
      </span>
    )
  }
  return (
    <span className={cn('inline-flex flex-col items-start gap-1', className)}>
      <span className={cn('tnum whitespace-nowrap', level === 'out' && 'text-red-700')}>{formatStock(product.stock, mode)}</span>
      {level === 'out' && <Badge tone="red">Sin stock</Badge>}
      {level === 'low' && <Badge tone="amber">Stock bajo</Badge>}
    </span>
  )
}
