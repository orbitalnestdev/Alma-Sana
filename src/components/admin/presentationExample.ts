import { Dec } from '@/domain/pricing/money'
import type { PresentationUnit } from '@/types'

/** Precio de referencia (por kilo o por unidad) para mostrar ejemplos. */
export const EXAMPLE_BASE_PRICE = 10000

export const UNIT_LABELS: Record<PresentationUnit, string> = { g: 'gramos (g)', kg: 'kilos (kg)', unidad: 'unidades' }
export const UNIT_SHORT: Record<PresentationUnit, string> = { g: 'g', kg: 'kg', unidad: 'u.' }

/** Precio de una presentación tomando EXAMPLE_BASE_PRICE por kilo (peso) o por unidad. */
export function examplePresentationPrice(quantity: string, unit: PresentationUnit) {
  const base = new Dec(EXAMPLE_BASE_PRICE)
  if (unit === 'g') return base.times(quantity).div(1000)
  return base.times(quantity)
}
