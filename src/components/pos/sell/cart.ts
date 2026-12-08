import Decimal from 'decimal.js'
import { useCallback, useEffect, useReducer } from 'react'
import { roundCommercial } from '@/domain/pricing/engine'
import { Dec, formatNumber, parseMoneyInput } from '@/domain/pricing/money'
import type { Product, ProductType, SaleMode, Settings } from '@/types'
import { newId } from '@/utils/id'

/** Una línea del ticket: cantidad en kg (sueltos) o en unidades (paquetes), como texto decimal. */
export interface CartLine {
  productId: string
  quantity: string
}

export interface CartState {
  lines: CartLine[]
  /** Texto del descuento tal como lo escribió la vendedora ("" = sin descuento). */
  discount: string
  note: string
  /**
   * Id de la venta para el intento de cobro en curso. Se mantiene mientras el ticket no cambie:
   * si la red falla y se reintenta, el servidor recibe el mismo id y no duplica la venta.
   */
  attempt: { key: string; id: string } | null
}

export const EMPTY_CART: CartState = { lines: [], discount: '', note: '', attempt: null }

type Action =
  | { type: 'add'; productId: string; quantity: string }
  | { type: 'set'; productId: string; quantity: string }
  | { type: 'remove'; productId: string }
  | { type: 'discount'; value: string }
  | { type: 'note'; value: string }
  | { type: 'attempt'; attempt: CartState['attempt'] }
  | { type: 'clear' }
  | { type: 'prune'; validIds: Set<string> }

function reducer(state: CartState, action: Action): CartState {
  switch (action.type) {
    case 'add': {
      const existing = state.lines.find((l) => l.productId === action.productId)
      if (existing) {
        const quantity = new Dec(existing.quantity).plus(action.quantity).toFixed()
        return { ...state, lines: state.lines.map((l) => (l.productId === action.productId ? { ...l, quantity } : l)) }
      }
      return { ...state, lines: [...state.lines, { productId: action.productId, quantity: new Dec(action.quantity).toFixed() }] }
    }
    case 'set':
      return { ...state, lines: state.lines.map((l) => (l.productId === action.productId ? { ...l, quantity: action.quantity } : l)) }
    case 'remove':
      return { ...state, lines: state.lines.filter((l) => l.productId !== action.productId) }
    case 'discount':
      return { ...state, discount: action.value }
    case 'note':
      return { ...state, note: action.value }
    case 'attempt':
      return { ...state, attempt: action.attempt }
    case 'clear':
      return EMPTY_CART
    case 'prune': {
      const lines = state.lines.filter((l) => action.validIds.has(l.productId))
      return lines.length === state.lines.length ? state : { ...state, lines }
    }
  }
}

const STORAGE_KEY = 'almasana:venta:ticket'

function isLine(v: unknown): v is CartLine {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o.productId === 'string' && typeof o.quantity === 'string' && /^\d+(\.\d+)?$/.test(o.quantity) && new Dec(o.quantity).greaterThan(0)
}

function loadCart(): CartState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY_CART
    const o = JSON.parse(raw) as Record<string, unknown>
    const lines = Array.isArray(o.lines) ? o.lines.filter(isLine) : []
    const a = o.attempt as Record<string, unknown> | null | undefined
    const attempt = a && typeof a.key === 'string' && typeof a.id === 'string' ? { key: a.key, id: a.id } : null
    return {
      lines,
      discount: typeof o.discount === 'string' ? o.discount : '',
      note: typeof o.note === 'string' ? o.note.slice(0, 300) : '',
      attempt,
    }
  } catch {
    return EMPTY_CART
  }
}

/** Ticket en curso, guardado en sessionStorage para que una recarga no lo pierda. */
export function useCart() {
  const [state, dispatch] = useReducer(reducer, undefined, loadCart)

  useEffect(() => {
    try {
      if (state.lines.length === 0 && !state.discount && !state.note && !state.attempt) sessionStorage.removeItem(STORAGE_KEY)
      else sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* sin almacenamiento disponible: el ticket vive solo en memoria */
    }
  }, [state])

  const add = useCallback((productId: string, quantity: string) => dispatch({ type: 'add', productId, quantity }), [])
  const setQuantity = useCallback((productId: string, quantity: string) => dispatch({ type: 'set', productId, quantity }), [])
  const remove = useCallback((productId: string) => dispatch({ type: 'remove', productId }), [])
  const setDiscount = useCallback((value: string) => dispatch({ type: 'discount', value }), [])
  const setNote = useCallback((value: string) => dispatch({ type: 'note', value }), [])
  const clear = useCallback(() => dispatch({ type: 'clear' }), [])
  const prune = useCallback((validIds: Set<string>) => dispatch({ type: 'prune', validIds }), [])

  /** Id de venta estable para este ticket: el mismo mientras no cambien las líneas ni el descuento. */
  const saleIdFor = useCallback(
    (key: string) => {
      if (state.attempt && state.attempt.key === key) return state.attempt.id
      const attempt = { key, id: newId('vta') }
      dispatch({ type: 'attempt', attempt })
      return attempt.id
    },
    [state.attempt],
  )

  return { state, add, setQuantity, remove, setDiscount, setNote, clear, prune, saleIdFor }
}

// ───────────── Precios ─────────────

/** Subtotal de una línea igual que el servidor: precio × cantidad, redondeo comercial si está activo, 2 decimales. */
export function lineSubtotal(finalPrice: Decimal.Value, quantity: Decimal.Value, rounding: Settings['rounding']): Decimal {
  let v = new Dec(finalPrice).times(quantity)
  if (rounding.enabled) v = roundCommercial(v, rounding.step, rounding.mode)
  return v.toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
}

export interface PricedLine {
  line: CartLine
  product: Product
  mode: SaleMode
  type: ProductType | undefined
  subtotal: Decimal
}

export type DiscountState = { ok: true; value: Decimal } | { ok: false; error: string }

export function parseDiscount(raw: string, subtotal: Decimal): DiscountState {
  if (raw.trim() === '') return { ok: true, value: new Dec(0) }
  const r = parseMoneyInput(raw)
  if (!r.ok) return { ok: false, error: r.error.replace('el precio de costo', 'el descuento').replace('El precio', 'El descuento') }
  const value = new Dec(r.value)
  if (value.decimalPlaces() > 2) return { ok: false, error: 'Usá hasta dos decimales.' }
  if (value.greaterThan(subtotal)) return { ok: false, error: 'El descuento no puede ser mayor que el total.' }
  return { ok: true, value }
}

// ───────────── Cantidades y stock ─────────────

export function modeOf(product: Product, types: ProductType[]): SaleMode {
  return types.find((t) => t.id === product.productTypeId)?.mode ?? 'unit'
}

/** "250 g", "1,25 kg" o "3 u." según la modalidad. */
export function formatQuantity(quantity: Decimal.Value, mode: SaleMode): string {
  const q = new Dec(quantity)
  if (mode === 'unit') return `${formatNumber(q, 0)} u.`
  if (q.lessThan(1)) return `${formatNumber(q.times(1000), 0)} g`
  return `${trimZeros(formatNumber(q, 3))} kg`
}

/** Stock legible: kg con hasta 3 decimales para sueltos, unidades para paquetes. */
export function formatStock(stock: Decimal.Value, mode: SaleMode): string {
  const s = new Dec(stock)
  if (mode === 'unit') return `${formatNumber(s, s.isInteger() ? 0 : 3)} u.`
  return `${trimZeros(formatNumber(s, 3))} kg`
}

function trimZeros(text: string): string {
  return text.includes(',') ? text.replace(/,?0+$/, '') : text
}

export type StockLevel = 'none' | 'ok' | 'low' | 'out'

/** Nivel de stock considerando lo que ya está en el ticket. Nunca bloquea: solo sirve para avisar. */
export function stockLevel(product: Product, inCart: Decimal.Value = 0): { level: StockLevel; left: Decimal | null } {
  if (product.stock === null) return { level: 'none', left: null }
  const left = new Dec(product.stock).minus(inCart)
  if (left.lessThanOrEqualTo(0)) return { level: 'out', left }
  if (product.stockMin !== null && left.lessThanOrEqualTo(product.stockMin)) return { level: 'low', left }
  return { level: 'ok', left }
}

/** Gramos escritos ("250", "1.500") → kg con 3 decimales, o null si no es válido. */
export function gramsToKg(raw: string): string | null {
  const digits = raw.replace(/[.\s]/g, '')
  if (!/^\d{1,7}$/.test(digits)) return null
  const g = Number.parseInt(digits, 10)
  if (g <= 0) return null
  return new Dec(g).div(1000).toFixed()
}

export function kgToGrams(kg: Decimal.Value): string {
  return new Dec(kg).times(1000).toFixed(0)
}

// ───────────── Búsqueda ─────────────

export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

export function matchesSearch(product: Product, typeName: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true
  const haystack = normalize(`${product.name} ${product.sku} ${product.category} ${typeName}`)
  return tokens.every((t) => haystack.includes(t))
}

/** Importe como texto para la API: punto decimal, sin ceros de más ("1234.5"). */
export function apiAmount(value: Decimal.Value): string {
  return new Dec(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed()
}
