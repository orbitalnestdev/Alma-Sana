import type { CalculationRecord, Settings } from '../../src/types'
import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'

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
