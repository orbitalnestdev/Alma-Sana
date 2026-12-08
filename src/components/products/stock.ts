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

/** Lo que significa lo escrito en el stock de la lista: "10" fija el valor, "+10" suma. */
export type StockEntry =
  | { ok: true; change: null }
  | { ok: true; change: { kind: 'in' | 'adjust'; quantity: string; after: string } }
  | { ok: false; error: string }

/**
 * Interpreta lo escrito en el stock de la lista de productos.
 * - "10" fija el stock en 10 (ajuste al conteo). "+10" suma 10 (ingreso).
 * - Formato argentino: "2,5", "0,250", "1.500". Para los sueltos acepta gramos ("250 g") y kilos ("1,5 kg").
 * - Si no controla stock (`current` null), cualquier valor arranca el control como ajuste.
 * - `change` null: el valor no cambió y no hay que mandar nada.
 */
export function parseStockEntry(raw: string, mode: SaleMode | undefined, current: string | null): StockEntry {
  let text = raw.trim().replace(/\s+/g, ' ')
  if (text === '') return { ok: false, error: 'Escribí la cantidad.' }
  let add = false
  if (text.startsWith('+')) {
    add = true
    text = text.slice(1).trim()
    if (text === '') return { ok: false, error: 'Escribí cuánto suma, por ejemplo +10.' }
  }
  if (text.startsWith('-')) return { ok: false, error: 'No puede quedar en negativo. Escribí lo que hay, por ejemplo 0.' }

  // Unidad escrita al final: "250 g", "1,5kg", "12 u.".
  let grams = false
  const unit = /^(.*?)\s*(kgs?|kilos?|g|gr|grs|gramos?|u|u\.|un|unid\.?|unidades?)$/i.exec(text)
  if (unit) {
    text = (unit[1] ?? '').trim()
    const word = (unit[2] ?? '').toLowerCase()
    const isUnits = word.startsWith('u')
    const isGrams = !isUnits && !word.startsWith('k')
    if (mode === 'unit' && !isUnits) return { ok: false, error: 'Este producto se cuenta por unidades, sin kilos ni gramos.' }
    if (mode !== 'unit' && isUnits) return { ok: false, error: 'Este producto va en kilos. Por ejemplo 2,5 o 250 g.' }
    grams = isGrams
    if (text === '') return { ok: false, error: 'Escribí el número antes de la unidad.' }
  }

  let parsed = parseQuantity(text, grams ? 'unit' : mode)
  if (!parsed.ok && grams && parsed.error === 'Las unidades van sin decimales.') parsed = { ok: false, error: 'Los gramos van sin decimales.' }
  if (!parsed.ok) return parsed
  let value = new Decimal(parsed.value)
  if (grams) value = value.div(1000)
  if (mode === 'unit' && !value.isInteger()) return { ok: false, error: 'Los paquetes van sin decimales.' }

  if (current === null) return { ok: true, change: { kind: 'adjust', quantity: value.toFixed(), after: value.toFixed() } }
  if (add) {
    if (value.isZero()) return { ok: false, error: 'Lo que suma tiene que ser mayor a cero.' }
    return { ok: true, change: { kind: 'in', quantity: value.toFixed(), after: new Decimal(current).plus(value).toFixed() } }
  }
  if (value.eq(current)) return { ok: true, change: null }
  return { ok: true, change: { kind: 'adjust', quantity: value.toFixed(), after: value.toFixed() } }
}
