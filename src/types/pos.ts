import type { DecimalString, ID, SaleMode } from './index'

/** Medios de pago del mostrador. */
export type PaymentMethod = 'cash' | 'transfer' | 'card'

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
}

/** Línea que manda la caja. El precio lo pone el servidor a partir del producto. */
export interface SaleItemInput {
  productId: ID
  /** kg para productos por peso, unidades para productos por unidad. */
  quantity: DecimalString
}

export interface PaymentInput {
  method: PaymentMethod
  /** Parte del total que se cobra con este medio. */
  amount: DecimalString
}

export interface SaleInput {
  /** Lo genera la caja: si el pedido se reintenta, no se duplica la venta. */
  id: ID
  items: SaleItemInput[]
  payments: PaymentInput[]
  /** Descuento en pesos sobre el total (redondeo, cortesía). '0' si no hay. */
  discount: DecimalString
  /** Efectivo que entregó el cliente (para el vuelto). null si no pagó en efectivo. */
  cashReceived: DecimalString | null
  note: string
}

export interface SaleItem {
  productId: ID | null
  name: string
  mode: SaleMode
  quantity: DecimalString
  /** Precio por kg o por unidad, ya con redondeo comercial si está activo. */
  unitPrice: DecimalString
  subtotal: DecimalString
  /** Solo en modo administración. */
  unitCost?: DecimalString
  cost?: DecimalString
}

export interface SalePayment {
  method: PaymentMethod
  amount: DecimalString
}

export type SaleStatus = 'completed' | 'voided'

export interface Sale {
  id: ID
  /** Número correlativo del comprobante interno. */
  number: number
  createdAt: string
  cashSessionId: ID
  status: SaleStatus
  items: SaleItem[]
  payments: SalePayment[]
  subtotal: DecimalString
  discount: DecimalString
  total: DecimalString
  cashReceived: DecimalString | null
  change: DecimalString | null
  note: string
  voidedAt: string | null
  voidReason: string | null
  /** Solo en modo administración. */
  cost?: DecimalString
  profit?: DecimalString
}

export type CashMovementKind = 'in' | 'out'

export interface CashMovement {
  id: ID
  sessionId: ID
  createdAt: string
  kind: CashMovementKind
  amount: DecimalString
  reason: string
  /** Anulado por administración: queda en la lista, tachado, y no suma al efectivo esperado. */
  voidedAt: string | null
  voidReason: string | null
}

/** Totales de una caja (abierta o cerrada). */
export interface CashSummary {
  salesCount: number
  voidedCount: number
  /** Total cobrado (ventas no anuladas). */
  total: DecimalString
  byMethod: Record<PaymentMethod, DecimalString>
  movementsIn: DecimalString
  movementsOut: DecimalString
  /** Fondo inicial + efectivo cobrado + ingresos − egresos. */
  expectedCash: DecimalString
  /** Solo en modo administración. */
  cost?: DecimalString
  profit?: DecimalString
}

export interface CashSession {
  id: ID
  number: number
  status: 'open' | 'closed'
  openedAt: string
  openingCash: DecimalString
  closedAt: string | null
  countedCash: DecimalString | null
  /** Contado − esperado (positivo = sobrante). */
  difference: DecimalString | null
  note: string
  summary: CashSummary
  movements: CashMovement[]
}

export interface StockMovement {
  id: ID
  productId: ID | null
  createdAt: string
  kind: 'sale' | 'void' | 'in' | 'adjust' | 'untrack'
  /** Variación (+ entra, − sale). */
  quantity: DecimalString
  /** Stock que quedó después del movimiento. */
  stockAfter: DecimalString
  reason: string
  saleId: ID | null
}

export interface StatsDay {
  /** AAAA-MM-DD en hora de Argentina. */
  date: string
  salesCount: number
  total: DecimalString
  profit: DecimalString
}

export interface StatsProduct {
  productId: ID | null
  name: string
  mode: SaleMode
  quantity: DecimalString
  total: DecimalString
  profit: DecimalString
}

export interface Stats {
  from: string
  to: string
  salesCount: number
  voidedCount: number
  total: DecimalString
  cost: DecimalString
  profit: DecimalString
  averageTicket: DecimalString
  byMethod: Record<PaymentMethod, DecimalString>
  days: StatsDay[]
  topProducts: StatsProduct[]
}
