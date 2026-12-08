import type Decimal from 'decimal.js'
import { memo } from 'react'
import { useAppData, useFormat } from '@/hooks/useApp'
import type { Product, ProductType } from '@/types'
import { ProductThumb } from '../ProductThumb'
import { cn } from '../../ui/primitives'
import { formatQuantity, formatStock, lineSubtotal, stockLevel } from './cart'

interface Props {
  product: Product
  type: ProductType | undefined
  /** Cantidad que ya está en el ticket (kg o unidades). */
  inCart: Decimal | null
  onPick: (product: Product) => void
}

/** Tarjeta táctil de la grilla de venta: un toque suma (paquetes) o abre los gramos (sueltos). */
export const ProductCard = memo(function ProductCard({ product, type, inCart, onPick }: Props) {
  const format = useFormat()
  const { settings } = useAppData()
  const mode = type?.mode ?? 'unit'
  const priced = product.finalPrice !== null
  // El precio que realmente se cobra por 1 kg o 1 unidad: con el redondeo comercial, igual que el ticket.
  const shownPrice = priced ? format.money(lineSubtotal(product.finalPrice!, 1, settings.rounding)) : null
  const { level, left } = stockLevel(product, inCart ?? 0)

  const stockText =
    left === null
      ? null
      : level === 'out'
        ? 'Sin stock'
        : level === 'low'
          ? `Quedan ${formatStock(left, mode)}`
          : `Stock ${formatStock(left, mode)}`

  const label = [
    product.name,
    priced ? `${shownPrice} ${mode === 'weight' ? 'por kilo' : 'cada uno'}` : 'sin precio',
    stockText,
    inCart ? `en el ticket: ${formatQuantity(inCart, mode)}` : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <button
      type="button"
      disabled={!priced}
      onClick={() => onPick(product)}
      aria-label={label}
      className={cn(
        'group relative flex min-h-[44px] flex-col overflow-hidden rounded-xl border bg-surface text-left shadow-xs transition-[border-color,box-shadow,transform] duration-150',
        'hover:border-slate-300 hover:shadow-[0_4px_14px_-6px_rgb(31_30_51/0.18)] active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-line disabled:hover:shadow-xs disabled:active:scale-100',
        inCart ? 'border-brand ring-1 ring-brand' : 'border-line',
      )}
    >
      <ProductThumb product={product} type={type} className="aspect-[2/1] w-full sm:aspect-[16/10]" />
      {inCart && (
        <span className="tnum absolute top-2 right-2 rounded-md bg-noche px-2 py-0.5 text-[12.5px] font-semibold text-dorado shadow-xs">
          {mode === 'unit' ? `× ${inCart.toFixed(0)}` : formatQuantity(inCart, mode)}
        </span>
      )}
      <span className="flex flex-1 flex-col gap-1 px-3 pt-2.5 pb-3">
        <span className="line-clamp-2 text-[14px] leading-snug font-medium text-ink">{product.name}</span>
        <span className="mt-auto flex items-baseline gap-1">
          {priced ? (
            <>
              <span className="tnum text-[16px] font-semibold tracking-tight text-ink">{shownPrice}</span>
              <span className="text-[12.5px] text-muted">{mode === 'weight' ? 'por kg' : 'c/u'}</span>
            </>
          ) : (
            <span className="text-[13px] font-medium text-muted">Sin precio</span>
          )}
        </span>
        {stockText && (
          <span
            className={cn(
              'tnum text-[12.5px]',
              level === 'out' ? 'font-medium text-red-700' : level === 'low' ? 'font-medium text-amber-800' : 'text-muted',
            )}
          >
            {stockText}
          </span>
        )}
      </span>
    </button>
  )
})
