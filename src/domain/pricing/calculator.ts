import type { AppData, CommercialOption, IvaCondition, Presentation, ProductType } from '@/types'
import { effectiveIvaPercent, tryCalculatePrice, type PricingBreakdown } from './engine'
import { Dec, parseMoneyInput } from './money'
import { resolveOptions, type CommercialSelection, type ResolvedOptions } from './options'

export interface CalculatorValues extends CommercialSelection {
  productTypeId: string
  productId: string
  productName: string
  cost: string
}

export type Evaluation =
  | {
      status: 'incomplete'
      type: ProductType | null
      resolved: ResolvedOptions | null
      missing: string[]
    }
  | {
      status: 'ok'
      type: ProductType
      resolved: ResolvedOptions
      breakdown: PricingBreakdown
      discount: CommercialOption | null
      tax: CommercialOption | null
      freight: CommercialOption | null
      profit: CommercialOption
      ivaCondition: IvaCondition
      presentations: Presentation[]
    }

/**
 * Evalúa el formulario de la calculadora. Solo devuelve un precio cuando todos los datos
 * necesarios son válidos y están habilitados; si no, explica qué falta.
 */
export function evaluateCalculator(values: CalculatorValues, data: Pick<AppData, 'productTypes' | 'options' | 'presentations'>): Evaluation {
  const type = data.productTypes.find((t) => t.id === values.productTypeId && t.active) ?? null
  if (!type) return { status: 'incomplete', type: null, resolved: null, missing: ['Elegí el tipo de producto.'] }

  const resolved = resolveOptions(data.options, data.presentations, type.id)
  const missing: string[] = []
  const pick = (list: CommercialOption[], id: string) => list.find((o) => o.id === id) ?? null

  const cost = parseMoneyInput(values.cost)
  if (values.cost.trim() === '') missing.push(type.mode === 'weight' ? 'Ingresá el precio de costo por kilogramo.' : 'Ingresá el precio de costo por unidad.')
  else if (!cost.ok) missing.push(cost.error)

  let discount: CommercialOption | null = null
  if (values.hasDiscount === 'yes') {
    discount = pick(resolved.discounts, values.discountOptionId)
    if (resolved.discounts.length === 0) missing.push(`No hay descuentos habilitados para ${type.name}.`)
    else if (!discount) missing.push('Elegí el descuento.')
  }

  let tax: CommercialOption | null = null
  if (values.ivaCondition === 'add') {
    tax = pick(resolved.taxes, values.taxOptionId)
    if (resolved.taxes.length === 0) missing.push(`No hay alícuotas de IVA habilitadas para ${type.name}.`)
    else if (!tax) missing.push('Elegí la alícuota de IVA.')
  }

  let freight: CommercialOption | null = null
  if (values.hasFreight === 'yes') {
    freight = pick(resolved.freights, values.freightOptionId)
    if (resolved.freights.length === 0) missing.push(`No hay fletes habilitados para ${type.name}.`)
    else if (!freight) missing.push('Elegí el flete.')
  }

  const profit = pick(resolved.profits, values.profitOptionId)
  if (resolved.profits.length === 0) missing.push(`No hay ganancias configuradas para ${type.name}.`)
  else if (!profit) missing.push('Elegí la ganancia.')

  if (missing.length > 0 || !cost.ok || !profit) return { status: 'incomplete', type, resolved, missing }

  const breakdown = tryCalculatePrice({
    cost: cost.value,
    discountPercent: discount?.percent ?? 0,
    ivaPercent: effectiveIvaPercent(values.ivaCondition, tax?.percent ?? null),
    freightPercent: freight?.percent ?? 0,
    profitPercent: profit.percent,
  })
  if (!breakdown) return { status: 'incomplete', type, resolved, missing: ['Revisá los valores ingresados.'] }

  return {
    status: 'ok',
    type,
    resolved,
    breakdown,
    discount,
    tax,
    freight,
    profit,
    ivaCondition: values.ivaCondition,
    presentations: resolved.presentations,
  }
}

/** Importe guardado → texto para el input en formato argentino ("2198.69" → "2.198,69"). */
export function toMoneyInput(value: string): string {
  const d = new Dec(value)
  const [int = '0', dec] = d.toFixed().split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return dec ? `${grouped},${dec}` : grouped
}
