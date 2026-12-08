import Decimal from 'decimal.js'
import { formatNumber, parseMoneyInput } from '@/domain/pricing/money'
import type { Product, SaleMode } from '@/types'

/** Unidad del stock según cómo se vende el tipo: kg para sueltos, unidades para paquetes. */
export const stockUnit = (mode: SaleMode | undefined) => (mode === 'unit' ? 'u.' : 'kg')

/** "2,5 kg" · "12 u." · "-1,25 kg". Hasta 3 decimales para kg, enteros para unidades. */
export function formatStock(value: string, mode: SaleMode | undefined): string {
  const d = new Decimal(value)
  if (mode === 'unit' && d.isInteger()) return `${formatNumber(d, 0)} u.`
  const text = formatNumber(d, 3).replace(/,?0+$/, '')
  return `${text} ${stockUnit(mode)}`
}

export type StockLevel = 'untracked' | 'out' | 'low' | 'ok'

/** Sin stock cuando queda 0 o menos; stock bajo cuando llega al mínimo. */
export function stockLevel(product: Pick<Product, 'stock' | 'stockMin'>): StockLevel {
  if (product.stock === null) return 'untracked'
  const stock = new Decimal(product.stock)
  if (stock.lte(0)) return 'out'
  if (product.stockMin !== null && stock.lte(product.stockMin)) return 'low'
  return 'ok'
}

/** Para el filtro y el aviso del inicio: sin stock o con stock bajo. */
export const needsRestock = (product: Pick<Product, 'stock' | 'stockMin'>) => {
  const level = stockLevel(product)
  return level === 'low' || level === 'out'
}

export type QuantityResult = { ok: true; value: string } | { ok: false; error: string }

/**
 * Cantidad escrita en formato argentino ("2,5", "1.500", "12"). Devuelve el decimal normalizado ("2.5").
 * kg admite hasta 3 decimales (gramos); unidades, solo enteros.
 */
export function parseQuantity(raw: string, mode: SaleMode | undefined): QuantityResult {
  const text = raw.trim()
  if (text === '') return { ok: false, error: 'Ingresá la cantidad.' }
  if (text.startsWith('-')) return { ok: false, error: 'La cantidad no puede ser negativa.' }
  const r = parseMoneyInput(text)
  if (!r.ok) return { ok: false, error: 'Escribí solo el número, por ejemplo 2,5.' }
  const d = new Decimal(r.value)
  if (mode === 'unit' && !d.isInteger()) return { ok: false, error: 'Las unidades van sin decimales.' }
  if (d.decimalPlaces() > 3) return { ok: false, error: 'Usá hasta 3 decimales (gramos).' }
  if (d.gte(1e9)) return { ok: false, error: 'La cantidad es demasiado grande.' }
  return { ok: true, value: d.toFixed() }
}

/** Texto editable a partir del valor guardado: "2.5" → "2,5". */
export const toQuantityInput = (value: string | null) => (value === null ? '' : new Decimal(value).toFixed().replace('.', ','))
