import type { AppData, CommercialOption, Product } from '@/types'
import { effectiveIvaPercent, tryCalculatePrice, type PricingBreakdown } from '../pricing/engine'
import { Dec } from '../pricing/money'

export type ProductPriceStatus =
  | { kind: 'ok'; breakdown: PricingBreakdown; outdated: boolean }
  | { kind: 'invalid'; reason: string }

/**
 * Calcula el precio vigente de un producto con la configuración actual.
 * Si alguna opción asociada ya no está disponible, avisa en vez de inventar un precio.
 */
export function computeProductPrice(product: Product, data: Pick<AppData, 'options'>): ProductPriceStatus {
  const find = (id: string | null): CommercialOption | null | undefined =>
    id === null ? null : data.options.find((o) => o.id === id)

  const usable = (o: CommercialOption | null | undefined, label: string): string | null => {
    if (o === undefined) return `La opción de ${label} fue eliminada.`
    if (o === null) return null
    if (!o.active) return `La opción de ${label} "${o.name}" está desactivada.`
    if (!o.productTypeIds.includes(product.productTypeId)) return `"${o.name}" no corresponde a este tipo de producto.`
    return null
  }

  const discount = find(product.discountOptionId)
  const freight = find(product.freightOptionId)
  const profit = find(product.profitOptionId)
  const tax = product.ivaCondition === 'add' ? find(product.taxOptionId) : null

  if (product.profitOptionId === null) return { kind: 'invalid', reason: 'Falta elegir la ganancia.' }
  if (product.ivaCondition === 'add' && product.taxOptionId === null)
    return { kind: 'invalid', reason: 'Falta elegir la alícuota de IVA.' }

  const problem =
    usable(discount, 'descuento') ?? usable(tax, 'IVA') ?? usable(freight, 'flete') ?? usable(profit, 'ganancia')
  if (problem) return { kind: 'invalid', reason: problem }

  const breakdown = tryCalculatePrice({
    cost: product.cost,
    discountPercent: discount?.percent ?? 0,
    ivaPercent: effectiveIvaPercent(product.ivaCondition, tax?.percent ?? null),
    freightPercent: freight?.percent ?? 0,
    profitPercent: profit?.percent ?? 0,
  })
  if (!breakdown) return { kind: 'invalid', reason: 'Los datos del producto no son válidos.' }

  const outdated =
    product.finalPrice === null || !new Dec(product.finalPrice).equals(breakdown.finalPrice)
  return { kind: 'ok', breakdown, outdated }
}

/** Ids de opciones comerciales que usa un producto. */
export function optionIdsOf(product: Product): string[] {
  return [product.discountOptionId, product.taxOptionId, product.freightOptionId, product.profitOptionId].filter(
    (id): id is string => id !== null,
  )
}
