import Decimal from 'decimal.js'
import type { IvaCondition, PresentationUnit, RoundingMode, SaleMode } from '@/types'
import { Dec } from './money'

/**
 * Motor de cálculo de HerboGestión. Reproduce la planilla original:
 *   H = B × (1 − C) × E × F × G
 * Orden obligatorio: descuento → IVA → flete → ganancia (recargo sobre costo acumulado).
 * Ningún valor intermedio se redondea; solo se redondea al mostrar.
 */

export interface PricingInput {
  cost: Decimal.Value
  discountPercent: Decimal.Value
  ivaPercent: Decimal.Value
  freightPercent: Decimal.Value
  profitPercent: Decimal.Value
}

export interface PricingBreakdown {
  cost: Decimal
  discountPercent: Decimal
  ivaPercent: Decimal
  freightPercent: Decimal
  profitPercent: Decimal
  discountFactor: Decimal
  ivaFactor: Decimal
  freightFactor: Decimal
  profitFactor: Decimal
  discountAmount: Decimal
  costAfterDiscount: Decimal
  ivaAmount: Decimal
  costWithIva: Decimal
  freightAmount: Decimal
  /** Costo total acumulado antes de la ganancia (costo con flete). */
  accumulatedCost: Decimal
  profitAmount: Decimal
  finalPrice: Decimal
}

export class PricingError extends Error {
  readonly issues: string[]
  constructor(issues: string[]) {
    super(issues.join(' '))
    this.issues = issues
    this.name = 'PricingError'
  }
}

function toDec(value: Decimal.Value): Decimal | null {
  try {
    const d = new Dec(value)
    return d.isFinite() ? d : null
  } catch {
    return null
  }
}

export function validatePricingInput(input: PricingInput): string[] {
  const issues: string[] = []
  const checks: Array<[keyof PricingInput, string]> = [
    ['cost', 'El costo'],
    ['discountPercent', 'El descuento'],
    ['ivaPercent', 'El IVA'],
    ['freightPercent', 'El flete'],
    ['profitPercent', 'La ganancia'],
  ]
  for (const [key, label] of checks) {
    const d = toDec(input[key])
    if (d === null) issues.push(`${label} no es un número válido.`)
    else if (d.isNegative()) issues.push(`${label} no puede ser negativo.`)
  }
  const discount = toDec(input.discountPercent)
  if (discount && discount.greaterThan(100)) issues.push('El descuento no puede superar el 100%.')
  return issues
}

export function calculatePrice(input: PricingInput): PricingBreakdown {
  const issues = validatePricingInput(input)
  if (issues.length > 0) throw new PricingError(issues)

  const cost = new Dec(input.cost)
  const discountPercent = new Dec(input.discountPercent)
  const ivaPercent = new Dec(input.ivaPercent)
  const freightPercent = new Dec(input.freightPercent)
  const profitPercent = new Dec(input.profitPercent)

  const discountFactor = new Dec(1).minus(discountPercent.div(100))
  const ivaFactor = new Dec(1).plus(ivaPercent.div(100))
  const freightFactor = new Dec(1).plus(freightPercent.div(100))
  const profitFactor = new Dec(1).plus(profitPercent.div(100))

  const costAfterDiscount = cost.times(discountFactor)
  const costWithIva = costAfterDiscount.times(ivaFactor)
  const accumulatedCost = costWithIva.times(freightFactor)
  const finalPrice = accumulatedCost.times(profitFactor)

  return {
    cost,
    discountPercent,
    ivaPercent,
    freightPercent,
    profitPercent,
    discountFactor,
    ivaFactor,
    freightFactor,
    profitFactor,
    discountAmount: cost.minus(costAfterDiscount),
    costAfterDiscount,
    ivaAmount: costWithIva.minus(costAfterDiscount),
    costWithIva,
    freightAmount: accumulatedCost.minus(costWithIva),
    accumulatedCost,
    profitAmount: finalPrice.minus(accumulatedCost),
    finalPrice,
  }
}

/** Devuelve el desglose o null si los datos no permiten calcular (nunca NaN ni Infinity). */
export function tryCalculatePrice(input: PricingInput): PricingBreakdown | null {
  return validatePricingInput(input).length === 0 ? calculatePrice(input) : null
}

/** IVA a agregar según la condición fiscal: solo "add" suma la alícuota. */
export function effectiveIvaPercent(condition: IvaCondition, aliquot: Decimal.Value | null): Decimal.Value {
  return condition === 'add' && aliquot !== null ? aliquot : 0
}

/** Productos sueltos: el precio base es por kilogramo. */
export function priceForGrams(pricePerKg: Decimal.Value, grams: Decimal.Value): Decimal {
  return new Dec(pricePerKg).times(grams).div(1000)
}

export function priceForUnits(unitPrice: Decimal.Value, quantity: Decimal.Value): Decimal {
  return new Dec(unitPrice).times(quantity)
}

/** Precio de una presentación según la modalidad del tipo de producto. */
export function presentationPrice(
  finalPrice: Decimal.Value,
  mode: SaleMode,
  quantity: Decimal.Value,
  unit: PresentationUnit,
): Decimal | null {
  if (mode === 'weight') {
    if (unit === 'g') return priceForGrams(finalPrice, quantity)
    if (unit === 'kg') return priceForGrams(finalPrice, new Dec(quantity).times(1000))
    return null
  }
  return unit === 'unidad' ? priceForUnits(finalPrice, quantity) : null
}

/** Redondeo comercial a múltiplos de `step` (por ejemplo $10, $50, $100). */
export function roundCommercial(value: Decimal.Value, step: Decimal.Value, mode: RoundingMode): Decimal {
  const v = new Dec(value)
  const s = new Dec(step)
  if (!s.isFinite() || s.lessThanOrEqualTo(0)) return v
  const ratio = v.div(s)
  const rounded = mode === 'up' ? ratio.ceil() : ratio.toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
  return rounded.times(s)
}
