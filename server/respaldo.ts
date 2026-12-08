import { getTableColumns, sql } from 'drizzle-orm'
import type { PgTable } from 'drizzle-orm/pg-core'
import { Hono, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { Vars } from './acceso'
import type { Db } from './db/cliente'
import {
  cajas,
  calculos,
  configuracion,
  imagenes,
  movimientosCaja,
  movimientosStock,
  opcionesComerciales,
  presentaciones,
  productos,
  proveedores,
  tiposProducto,
  ventaItems,
  ventaPagos,
  ventas,
} from './db/esquema'

/**
 * Copia de seguridad completa armada en el servidor: catálogo, fotos, ventas, cajas, movimientos,
 * historial y configuración. No incluye PINs ni sesiones (por seguridad, y para que restaurar no
 * deje a nadie afuera).
 *
 * El orden importa: se inserta en este orden y se borra al revés, para respetar las claves foráneas.
 */
const TABLAS: Array<[nombre: string, tabla: PgTable]> = [
  ['tipos_producto', tiposProducto],
  ['opciones_comerciales', opcionesComerciales],
  ['presentaciones', presentaciones],
  ['proveedores', proveedores],
  ['imagenes', imagenes],
  ['productos', productos],
  ['calculos', calculos],
  ['configuracion', configuracion],
  ['cajas', cajas],
  ['movimientos_caja', movimientosCaja],
  ['ventas', ventas],
  ['venta_items', ventaItems],
  ['venta_pagos', ventaPagos],
  ['movimientos_stock', movimientosStock],
]

/** Columnas serial: después de restaurar, la secuencia sigue desde el máximo. */
const SECUENCIAS: Array<[tabla: string, columna: string]> = [
  ['cajas', 'numero'],
  ['ventas', 'numero'],
  ['venta_items', 'id'],
  ['venta_pagos', 'id'],
]

export const RESPALDO_APP = 'alma-sana'
export const RESPALDO_TIPO = 'completa'
export const RESPALDO_VERSION = 1

type Fila = Record<string, unknown>

export interface Respaldo {
  app: typeof RESPALDO_APP
  tipo: typeof RESPALDO_TIPO
  version: number
  exportedAt: string
  tablas: Record<string, Fila[]>
}

/** Fechas a texto ISO y binarios a base64, para que el archivo sea JSON puro. */
function aJson(fila: Fila): Fila {
  const out: Fila = {}
  for (const [k, v] of Object.entries(fila)) {
    if (v instanceof Date) out[k] = v.toISOString()
    else if (Buffer.isBuffer(v)) out[k] = { $b64: v.toString('base64') }
    else out[k] = v
  }
  return out
}

/** Vuelve cada valor al tipo de su columna. Columnas que el archivo no trae quedan con su valor por defecto. */
function desdeJson(tabla: PgTable, fila: unknown): Fila {
  if (!fila || typeof fila !== 'object' || Array.isArray(fila)) throw new ErrorRespaldo('Una fila de la copia no es válida.')
  const columnas = getTableColumns(tabla)
  const out: Fila = {}
  for (const [k, col] of Object.entries(columnas)) {
    if (!(k in fila)) continue
    const v = (fila as Fila)[k]
    if (v === null || v === undefined) out[k] = null
    else if (col.columnType === 'PgTimestamp') {
      const d = new Date(String(v))
      if (Number.isNaN(d.getTime())) throw new ErrorRespaldo('Una fecha de la copia no es válida.')
      out[k] = d
    } else if (typeof v === 'object' && v !== null && '$b64' in v) out[k] = Buffer.from(String((v as { $b64: unknown }).$b64), 'base64')
    else out[k] = v
  }
  return out
}

export class ErrorRespaldo extends Error {}

export async function exportarRespaldo(db: Db): Promise<Respaldo> {
  const tablas: Record<string, Fila[]> = {}
  await db.transaction(
    async (tx) => {
      for (const [nombre, tabla] of TABLAS) tablas[nombre] = (await tx.select().from(tabla)).map((f) => aJson(f as Fila))
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' }, // foto consistente aunque se esté vendiendo
  )
  return { app: RESPALDO_APP, tipo: RESPALDO_TIPO, version: RESPALDO_VERSION, exportedAt: new Date().toISOString(), tablas }
}

export function validarRespaldo(raw: unknown): Respaldo {
  const r = raw as Partial<Respaldo> | null
  if (!r || r.app !== RESPALDO_APP || r.tipo !== RESPALDO_TIPO) throw new ErrorRespaldo('El archivo no es una copia completa de Alma Sana.')
  if (typeof r.version !== 'number' || r.version > RESPALDO_VERSION) throw new ErrorRespaldo('La copia es de una versión más nueva de la aplicación.')
  if (!r.tablas || typeof r.tablas !== 'object') throw new ErrorRespaldo('La copia está incompleta.')
  for (const k of Object.keys(r.tablas)) if (!TABLAS.some(([n]) => n === k)) throw new ErrorRespaldo('La copia trae datos desconocidos.')
  for (const [n] of TABLAS) if (r.tablas[n] !== undefined && !Array.isArray(r.tablas[n])) throw new ErrorRespaldo('La copia está dañada.')
  return r as Respaldo
}

/** Reemplaza todos los datos por los de la copia, en una sola transacción: si algo falla, no cambia nada. */
export async function restaurarRespaldo(db: Db, respaldo: Respaldo) {
  await db.transaction(async (tx) => {
    for (const [, tabla] of [...TABLAS].reverse()) await tx.delete(tabla)
    for (const [nombre, tabla] of TABLAS) {
      const filas = (respaldo.tablas[nombre] ?? []).map((f) => desdeJson(tabla, f))
      for (let i = 0; i < filas.length; i += 500) await tx.insert(tabla).values(filas.slice(i, i + 500))
    }
    for (const [t, c] of SECUENCIAS) {
      await tx.execute(
        sql`select setval(pg_get_serial_sequence(${t}, ${c}), coalesce((select max(${sql.identifier(c)}) from ${sql.identifier(t)}), 0) + 1, false)`,
      )
    }
  })
}

export function rutasRespaldo(db: Db, requiereAdmin: MiddlewareHandler<Vars>) {
  const app = new Hono<Vars>()

  app.get('/respaldo', requiereAdmin, async (c) => {
    const respaldo = await exportarRespaldo(db)
    const fecha = respaldo.exportedAt.slice(0, 10)
    c.header('Content-Disposition', `attachment; filename="alma-sana-copia-completa-${fecha}.json"`)
    return c.json(respaldo)
  })

  // Las copias con muchas fotos pesan: este pedido admite hasta 200 MB (el resto de la API, 20 MB).
  app.post(
    '/respaldo/restaurar',
    requiereAdmin,
    bodyLimit({ maxSize: 200 * 1024 * 1024, onError: (c) => c.json({ error: 'La copia es demasiado grande.' }, 413) }),
    async (c) => {
      const raw = await c.req.json().catch(() => null)
      try {
        const respaldo = validarRespaldo(raw)
        await restaurarRespaldo(db, respaldo)
        return c.json({ ok: true })
      } catch (e) {
        if (e instanceof ErrorRespaldo) return c.json({ error: e.message }, 400)
        console.error('[respaldo] no se pudo restaurar:', e)
        return c.json({ error: 'No se pudo restaurar la copia: algún dato no es válido. No se cambió nada.' }, 400)
      }
    },
  )

  return app
}
