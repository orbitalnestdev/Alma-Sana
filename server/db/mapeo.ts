import type { CalculationRecord, CommercialOption, Presentation, Product, ProductType, Supplier } from '../../src/types'
import { calculos, opcionesComerciales, presentaciones, productos, proveedores, tiposProducto } from './esquema'

/**
 * Conversión entre filas de la base y entidades del dominio.
 * La base guarda fechas como timestamptz; el dominio las usa como texto ISO.
 */
const iso = (d: Date) => d.toISOString()
const isoOrNull = (d: Date | null) => (d ? d.toISOString() : null)
const date = (s: string) => new Date(s)
const dateOrNull = (s: string | null) => (s ? new Date(s) : null)

/** numeric de Postgres puede devolver "10.50": lo normalizamos como lo hace Decimal.toFixed(). */
export function normDecimal(v: string): string {
  if (!v.includes('.')) return v
  const t = v.replace(/0+$/, '').replace(/\.$/, '')
  return t === '' ? '0' : t
}
export const normOrNull = (v: string | null) => (v === null ? null : normDecimal(v))

type Row<T extends { $inferSelect: unknown }> = T['$inferSelect']
type Insert<T extends { $inferInsert: unknown }> = T['$inferInsert']

export const productTypeMap = {
  from: (r: Row<typeof tiposProducto>): ProductType => ({ ...r, icon: r.icon as ProductType['icon'], createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }),
  to: (e: ProductType): Insert<typeof tiposProducto> => ({ ...e, createdAt: date(e.createdAt), updatedAt: date(e.updatedAt) }),
}

export const optionMap = {
  from: (r: Row<typeof opcionesComerciales>): CommercialOption => ({ ...r, percent: normDecimal(r.percent), createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }),
  to: (e: CommercialOption): Insert<typeof opcionesComerciales> => ({ ...e, createdAt: date(e.createdAt), updatedAt: date(e.updatedAt) }),
}

export const presentationMap = {
  from: (r: Row<typeof presentaciones>): Presentation => ({ ...r, quantity: normDecimal(r.quantity), createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }),
  to: (e: Presentation): Insert<typeof presentaciones> => ({ ...e, createdAt: date(e.createdAt), updatedAt: date(e.updatedAt) }),
}

export const supplierMap = {
  from: (r: Row<typeof proveedores>): Supplier => ({ ...r, createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt) }),
  to: (e: Supplier): Insert<typeof proveedores> => ({ ...e, createdAt: date(e.createdAt), updatedAt: date(e.updatedAt) }),
}

export const productMap = {
  from: (r: Row<typeof productos>): Product => ({
    ...r,
    cost: normDecimal(r.cost),
    finalPrice: normOrNull(r.finalPrice),
    priceUpdatedAt: isoOrNull(r.priceUpdatedAt),
    stock: normOrNull(r.stock),
    stockMin: normOrNull(r.stockMin),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
  }),
  to: (e: Product): Insert<typeof productos> => ({
    ...e,
    priceUpdatedAt: dateOrNull(e.priceUpdatedAt),
    createdAt: date(e.createdAt),
    updatedAt: date(e.updatedAt),
  }),
}

export const calculationMap = {
  from: (r: Row<typeof calculos>): CalculationRecord => r.data,
  to: (e: CalculationRecord): Insert<typeof calculos> => ({
    id: e.id,
    createdAt: date(e.createdAt),
    productId: e.productId,
    productName: e.productName,
    finalPrice: e.finalPrice,
    data: e,
  }),
}
