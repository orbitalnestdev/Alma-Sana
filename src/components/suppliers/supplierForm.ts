import { z } from 'zod'
import { Dec, parsePercentInput } from '@/domain/pricing/money'
import { computeProductPrice } from '@/domain/products/pricing'
import { isValidCuit } from '@/services/supplierService'
import type { AppData, Product, Supplier } from '@/types'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const supplierEditorSchema = z.object({
  name: z
    .string()
    .refine((v) => v.trim().length > 0, 'Ingresá el nombre del proveedor.')
    .refine((v) => v.trim().length <= 80, 'Máximo 80 caracteres.'),
  cuit: z.string().refine((v) => v.trim() === '' || isValidCuit(v), 'El CUIT no es válido: revisá que tenga los 11 números y que estén bien copiados.'),
  contactName: z.string().max(80, 'Máximo 80 caracteres.'),
  phone: z.string().max(40, 'Máximo 40 caracteres.'),
  email: z.string().refine((v) => v.trim() === '' || EMAIL.test(v.trim()), 'El correo no tiene un formato válido (ejemplo: ventas@proveedor.com).'),
  address: z.string().max(160, 'Máximo 160 caracteres.'),
  notes: z.string().max(500, 'Máximo 500 caracteres.'),
  active: z.boolean(),
})

export type SupplierEditorValues = z.infer<typeof supplierEditorSchema>

export function supplierToValues(s?: Supplier): SupplierEditorValues {
  return {
    name: s?.name ?? '',
    cuit: s?.cuit ?? '',
    contactName: s?.contactName ?? '',
    phone: s?.phone ?? '',
    email: s?.email ?? '',
    address: s?.address ?? '',
    notes: s?.notes ?? '',
    active: s?.active ?? true,
  }
}

// ───────────── Aumento de lista ─────────────

export type PercentParse = { ok: true; percent: Dec; normalized: string } | { ok: false; error: string }

/**
 * Interpreta el porcentaje de un aumento ("10", "+10", "7,5") o de una baja ("-5").
 * Aplica las mismas reglas que el servicio, para avisar antes de confirmar.
 */
export function parseAdjustPercent(raw: string): PercentParse {
  let text = raw.trim().replace(/\s/g, '')
  if (text === '') return { ok: false, error: 'Ingresá el porcentaje de la lista nueva.' }
  if (text.startsWith('+')) text = text.slice(1)
  const negative = text.startsWith('-') || text.startsWith('−')
  if (negative) text = text.slice(1)
  const parsed = parsePercentInput(text)
  if (!parsed.ok) return { ok: false, error: 'Ingresá un número válido, por ejemplo 10 o 7,5 (o -5 para una baja).' }
  const percent = new Dec(parsed.value).times(negative ? -1 : 1)
  if (percent.isZero()) return { ok: false, error: 'Ingresá un porcentaje distinto de cero.' }
  if (percent.lessThanOrEqualTo(-100)) return { ok: false, error: 'La baja no puede ser del 100% o más.' }
  if (percent.greaterThan(1000)) return { ok: false, error: 'El aumento no puede superar el 1000%.' }
  return { ok: true, percent, normalized: `${negative ? '-' : ''}${parsed.value}` }
}

export interface CostPreviewRow {
  product: Product
  currentCost: Dec
  newCost: Dec
  currentPrice: Dec | null
  /** null si no se actualizan los precios o si el producto necesita revisión. */
  newPrice: Dec | null
  reviewReason: string | null
}

/** Simula el aumento con el mismo redondeo y motor que el servicio (costo a 2 decimales). */
export function previewCostUpdate(products: Product[], percent: Dec, updatePrices: boolean, data: Pick<AppData, 'options'>): CostPreviewRow[] {
  const factor = percent.dividedBy(100).plus(1)
  return products.map((product) => {
    const currentCost = new Dec(product.cost)
    const newCost = currentCost.times(factor).toDecimalPlaces(2, Dec.ROUND_HALF_UP)
    const currentPrice = product.finalPrice === null ? null : new Dec(product.finalPrice)
    let newPrice: Dec | null = null
    let reviewReason: string | null = null
    if (updatePrices) {
      const status = computeProductPrice({ ...product, cost: newCost.toFixed() }, data)
      if (status.kind === 'ok') newPrice = status.breakdown.finalPrice
      else reviewReason = status.reason
    }
    return { product, currentCost, newCost, currentPrice, newPrice, reviewReason }
  })
}
