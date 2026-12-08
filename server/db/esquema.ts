import type { CalculationRecord, Settings } from '../../src/types'
import { sql } from 'drizzle-orm'
import { boolean, check, customType, index, integer, jsonb, numeric, pgTable, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'

/**
 * Esquema de la base. Tablas y columnas en castellano; las claves de TypeScript usan
 * los mismos nombres que las entidades del dominio (src/types) para mapear sin traducir.
 * Importes y porcentajes en numeric (modo texto): nunca en coma flotante.
 */

const fechas = {
  createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp('actualizado_en', { withTimezone: true, mode: 'date' }).notNull(),
}
const importe = (nombre: string) => numeric(nombre, { mode: 'string' })

export const tiposProducto = pgTable('tipos_producto', {
  id: text('id').primaryKey(),
  name: text('nombre').notNull(),
  description: text('descripcion').notNull().default(''),
  mode: text('modalidad', { enum: ['weight', 'unit'] }).notNull(),
  baseUnit: text('unidad_base', { enum: ['kg', 'unidad'] }).notNull(),
  icon: text('icono').notNull(),
  active: boolean('activo').notNull().default(true),
  ...fechas,
})

export const opcionesComerciales = pgTable(
  'opciones_comerciales',
  {
    id: text('id').primaryKey(),
    group: text('grupo', { enum: ['profit', 'discount', 'tax', 'freight'] }).notNull(),
    name: text('nombre').notNull(),
    percent: importe('porcentaje').notNull(),
    productTypeIds: text('tipos_producto_ids').array().notNull().default(sql`'{}'::text[]`),
    defaultFor: text('predeterminada_para').array().notNull().default(sql`'{}'::text[]`),
    active: boolean('activo').notNull().default(true),
    ...fechas,
  },
  (t) => [index('opciones_grupo_idx').on(t.group), check('opciones_porcentaje_no_negativo', sql`${t.percent} >= 0`)],
)

export const presentaciones = pgTable(
  'presentaciones',
  {
    id: text('id').primaryKey(),
    name: text('nombre').notNull(),
    quantity: importe('cantidad').notNull(),
    unit: text('unidad', { enum: ['g', 'kg', 'unidad'] }).notNull(),
    productTypeId: text('tipo_producto_id')
      .notNull()
      .references(() => tiposProducto.id, { onDelete: 'restrict' }),
    active: boolean('activo').notNull().default(true),
    ...fechas,
  },
  (t) => [index('presentaciones_tipo_idx').on(t.productTypeId)],
)

export const proveedores = pgTable(
  'proveedores',
  {
    id: text('id').primaryKey(),
    name: text('nombre').notNull(),
    cuit: text('cuit').notNull().default(''),
    contactName: text('contacto').notNull().default(''),
    phone: text('telefono').notNull().default(''),
    email: text('correo').notNull().default(''),
    address: text('direccion').notNull().default(''),
    notes: text('notas').notNull().default(''),
    active: boolean('activo').notNull().default(true),
    ...fechas,
  },
  (t) => [uniqueIndex('proveedores_nombre_unico').on(sql`lower(${t.name})`)],
)

export const productos = pgTable(
  'productos',
  {
    id: text('id').primaryKey(),
    name: text('nombre').notNull(),
    sku: text('sku').notNull().default(''),
    category: text('categoria').notNull().default(''),
    supplierId: text('proveedor_id').references(() => proveedores.id, { onDelete: 'restrict' }),
    productTypeId: text('tipo_producto_id')
      .notNull()
      .references(() => tiposProducto.id, { onDelete: 'restrict' }),
    cost: importe('costo').notNull(),
    ivaCondition: text('condicion_iva', { enum: ['included', 'add', 'exempt'] }).notNull(),
    taxOptionId: text('opcion_iva_id').references(() => opcionesComerciales.id, { onDelete: 'restrict' }),
    discountOptionId: text('opcion_descuento_id').references(() => opcionesComerciales.id, { onDelete: 'restrict' }),
    freightOptionId: text('opcion_flete_id').references(() => opcionesComerciales.id, { onDelete: 'restrict' }),
    profitOptionId: text('opcion_ganancia_id').references(() => opcionesComerciales.id, { onDelete: 'restrict' }),
    finalPrice: importe('precio_final'),
    priceUpdatedAt: timestamp('precio_actualizado_en', { withTimezone: true, mode: 'date' }),
    imageId: text('imagen_id'),
    /** kg o unidades; null = no controla stock. Puede quedar negativo. */
    stock: importe('stock'),
    stockMin: importe('stock_minimo'),
    active: boolean('activo').notNull().default(true),
    ...fechas,
  },
  (t) => [
    index('productos_proveedor_idx').on(t.supplierId),
    index('productos_tipo_idx').on(t.productTypeId),
    index('productos_opcion_iva_idx').on(t.taxOptionId),
    index('productos_opcion_descuento_idx').on(t.discountOptionId),
    index('productos_opcion_flete_idx').on(t.freightOptionId),
    index('productos_opcion_ganancia_idx').on(t.profitOptionId),
    check('productos_costo_no_negativo', sql`${t.cost} >= 0`),
  ],
)

/** Historial: cada cálculo es una copia independiente; el registro completo va en `datos`. */
export const calculos = pgTable(
  'calculos',
  {
    id: text('id').primaryKey(),
    createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
    productId: text('producto_id'),
    productName: text('producto_nombre').notNull(),
    finalPrice: importe('precio_final').notNull(),
    data: jsonb('datos').$type<CalculationRecord>().notNull(),
  },
  (t) => [index('calculos_creado_idx').on(t.createdAt)],
)

export const configuracion = pgTable('configuracion', {
  id: integer('id').primaryKey().default(1),
  data: jsonb('datos').$type<Settings>().notNull(),
  updatedAt: timestamp('actualizado_en', { withTimezone: true, mode: 'date' }).notNull(),
})

/** Un PIN por rol: 'counter' (mostrador) y 'admin'. Solo se guarda el hash argon2id. */
export const pinesAcceso = pgTable('pines_acceso', {
  role: text('rol', { enum: ['counter', 'admin'] }).primaryKey(),
  pinHash: text('pin_hash').notNull(),
  updatedAt: timestamp('actualizado_en', { withTimezone: true, mode: 'date' }).notNull(),
})

/** Sesiones: se guarda el SHA-256 del token, nunca el token. */
export const sesiones = pgTable(
  'sesiones',
  {
    tokenHash: text('token_hash').primaryKey(),
    adminUntil: timestamp('admin_hasta', { withTimezone: true, mode: 'date' }),
    expiresAt: timestamp('expira_en', { withTimezone: true, mode: 'date' }).notNull(),
    createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
    lastUsedAt: timestamp('ultimo_uso', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (t) => [index('sesiones_expira_idx').on(t.expiresAt)],
)

// ───────────── Imágenes ─────────────

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' })

/** Fotos de productos ya procesadas (webp). Cada subida tiene un id nuevo: se sirven con caché inmutable. */
export const imagenes = pgTable('imagenes', {
  id: text('id').primaryKey(),
  thumb: bytea('miniatura').notNull(),
  full: bytea('grande').notNull(),
  createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
})

// ───────────── Punto de venta ─────────────

export const cajas = pgTable(
  'cajas',
  {
    id: text('id').primaryKey(),
    number: serial('numero').notNull(),
    openedAt: timestamp('abierta_en', { withTimezone: true, mode: 'date' }).notNull(),
    openingCash: importe('fondo_inicial').notNull(),
    closedAt: timestamp('cerrada_en', { withTimezone: true, mode: 'date' }),
    countedCash: importe('efectivo_contado'),
    expectedCash: importe('efectivo_esperado'),
    note: text('nota').notNull().default(''),
  },
  (t) => [
    // Una sola caja abierta a la vez.
    uniqueIndex('cajas_una_abierta').on(sql`(true)`).where(sql`${t.closedAt} is null`),
    index('cajas_abierta_idx').on(t.openedAt),
    check('cajas_fondo_no_negativo', sql`${t.openingCash} >= 0`),
  ],
)

export const movimientosCaja = pgTable(
  'movimientos_caja',
  {
    id: text('id').primaryKey(),
    sessionId: text('caja_id')
      .notNull()
      .references(() => cajas.id, { onDelete: 'restrict' }),
    createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
    kind: text('tipo', { enum: ['in', 'out'] }).notNull(),
    amount: importe('monto').notNull(),
    reason: text('motivo').notNull(),
    /** Anulación (solo administración, con la caja abierta): el registro queda y deja de sumar. */
    voidedAt: timestamp('anulado_en', { withTimezone: true, mode: 'date' }),
    voidReason: text('motivo_anulacion'),
  },
  (t) => [index('movimientos_caja_caja_idx').on(t.sessionId), check('movimientos_caja_monto_positivo', sql`${t.amount} > 0`)],
)

export const ventas = pgTable(
  'ventas',
  {
    id: text('id').primaryKey(),
    number: serial('numero').notNull(),
    createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
    sessionId: text('caja_id')
      .notNull()
      .references(() => cajas.id, { onDelete: 'restrict' }),
    status: text('estado', { enum: ['completed', 'voided'] }).notNull(),
    subtotal: importe('subtotal').notNull(),
    discount: importe('descuento').notNull(),
    total: importe('total').notNull(),
    cost: importe('costo').notNull(),
    profit: importe('ganancia').notNull(),
    cashReceived: importe('efectivo_recibido'),
    change: importe('vuelto'),
    note: text('nota').notNull().default(''),
    voidedAt: timestamp('anulada_en', { withTimezone: true, mode: 'date' }),
    voidReason: text('motivo_anulacion'),
  },
  (t) => [
    index('ventas_creado_idx').on(t.createdAt),
    index('ventas_caja_idx').on(t.sessionId),
    check('ventas_total_no_negativo', sql`${t.total} >= 0`),
  ],
)

export const ventaItems = pgTable(
  'venta_items',
  {
    id: serial('id').primaryKey(),
    saleId: text('venta_id')
      .notNull()
      .references(() => ventas.id, { onDelete: 'cascade' }),
    position: integer('posicion').notNull(),
    // Si el producto se borra, la venta conserva el nombre y los importes.
    productId: text('producto_id').references(() => productos.id, { onDelete: 'set null' }),
    name: text('nombre').notNull(),
    mode: text('modalidad', { enum: ['weight', 'unit'] }).notNull(),
    quantity: importe('cantidad').notNull(),
    unitPrice: importe('precio_unitario').notNull(),
    subtotal: importe('subtotal').notNull(),
    unitCost: importe('costo_unitario').notNull(),
    cost: importe('costo').notNull(),
  },
  (t) => [index('venta_items_venta_idx').on(t.saleId), index('venta_items_producto_idx').on(t.productId), check('venta_items_cantidad_positiva', sql`${t.quantity} > 0`)],
)

export const ventaPagos = pgTable(
  'venta_pagos',
  {
    id: serial('id').primaryKey(),
    saleId: text('venta_id')
      .notNull()
      .references(() => ventas.id, { onDelete: 'cascade' }),
    method: text('medio', { enum: ['cash', 'transfer', 'card'] }).notNull(),
    amount: importe('monto').notNull(),
  },
  (t) => [index('venta_pagos_venta_idx').on(t.saleId), check('venta_pagos_monto_positivo', sql`${t.amount} > 0`)],
)

export const movimientosStock = pgTable(
  'movimientos_stock',
  {
    id: text('id').primaryKey(),
    productId: text('producto_id').references(() => productos.id, { onDelete: 'set null' }),
    createdAt: timestamp('creado_en', { withTimezone: true, mode: 'date' }).notNull(),
    kind: text('tipo', { enum: ['sale', 'void', 'in', 'adjust', 'untrack'] }).notNull(),
    quantity: importe('cantidad').notNull(),
    stockAfter: importe('stock_resultante').notNull(),
    reason: text('motivo').notNull().default(''),
    saleId: text('venta_id').references(() => ventas.id, { onDelete: 'set null' }),
  },
  (t) => [index('movimientos_stock_producto_idx').on(t.productId, t.createdAt), index('movimientos_stock_venta_idx').on(t.saleId)],
)
