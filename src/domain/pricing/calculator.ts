import type { AppData, CommercialOption, IvaCondition, OptionGroup, Presentation, ProductType } from '@/types'
import { effectiveIvaPercent, tryCalculatePrice, type PricingBreakdown } from './engine'
import { Dec, parseMoneyInput } from './money'
import { isCustomOption, parseCustomOption, resolveOptions, type CommercialSelection, type ResolvedOptions } from './options'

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
  /** La opción elegida de la lista o el porcentaje escrito a mano. Si falta, anota qué falta. */
  const pick = (group: OptionGroup, list: CommercialOption[], id: string, none: string, choose: string): CommercialOption | null => {
    if (isCustomOption(id)) {
      const r = parseCustomOption(id, group, type.id)
      if (r.ok) return r.option
      missing.push(r.error)
      return null
    }
    const found = list.find((o) => o.id === id) ?? null
    if (!found) missing.push(list.length === 0 ? none : choose)
    return found
  }

  const cost = parseMoneyInput(values.cost)
  if (values.cost.trim() === '') missing.push(type.mode === 'weight' ? 'Ingresá el precio de costo por kilogramo.' : 'Ingresá el precio de costo por unidad.')
  else if (!cost.ok) missing.push(cost.error)

  let discount: CommercialOption | null = null
  if (values.hasDiscount === 'yes') {
    discount = pick('discount', resolved.discounts, values.discountOptionId, `No hay descuentos habilitados para ${type.name}.`, 'Elegí el descuento.')
  }

  let tax: CommercialOption | null = null
  if (values.ivaCondition === 'add') {
    tax = pick('tax', resolved.taxes, values.taxOptionId, `No hay alícuotas de IVA habilitadas para ${type.name}.`, 'Elegí la alícuota de IVA.')
  }

  let freight: CommercialOption | null = null
  if (values.hasFreight === 'yes') {
    freight = pick('freight', resolved.freights, values.freightOptionId, `No hay fletes habilitados para ${type.name}.`, 'Elegí el flete.')
  }

  const profit = pick('profit', resolved.profits, values.profitOptionId, `No hay ganancias configuradas para ${type.name}.`, 'Elegí la ganancia.')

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
