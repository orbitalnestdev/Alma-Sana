import { eq, sql } from 'drizzle-orm'
import { Hono } from 'hono'
import type { ZodType } from 'zod'
import { z } from 'zod'
import { createSeedData } from '../src/domain/settings/seed'
import {
  appDataSchema,
  calculationRecordSchema,
  commercialOptionSchema,
  presentationSchema,
  productSchema,
  productTypeSchema,
  settingsSchema,
  supplierSchema,
} from '../src/schemas/entities'
import type { AppData } from '../src/types'
import { newId } from '../src/utils/id'
import type { Vars } from './acceso'
import type { Db } from './db/cliente'
import { calculos, configuracion, movimientosStock, opcionesComerciales, presentaciones, productos, proveedores, tiposProducto } from './db/esquema'
import { calculationMap, optionMap, presentationMap, productMap, productTypeMap, supplierMap } from './db/mapeo'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Executor = Db | Tx

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Coleccion {
  tabla: any
  schema: ZodType
  from: (row: any) => { id: string }
  to: (entity: any) => Record<string, unknown>
  orden: any
  /** Quién puede escribir. Leer, cualquiera con sesión. */
  escribe: 'counter' | 'admin'
  /** Quién puede borrar de a uno. */
  borra: 'counter' | 'admin'
}

const COLECCIONES = {
  productTypes: { tabla: tiposProducto, schema: productTypeSchema, ...productTypeMap, orden: tiposProducto.createdAt, escribe: 'admin', borra: 'admin' },
  options: { tabla: opcionesComerciales, schema: commercialOptionSchema, ...optionMap, orden: opcionesComerciales.createdAt, escribe: 'admin', borra: 'admin' },
  presentations: { tabla: presentaciones, schema: presentationSchema, ...presentationMap, orden: presentaciones.createdAt, escribe: 'admin', borra: 'admin' },
  suppliers: { tabla: proveedores, schema: supplierSchema, ...supplierMap, orden: proveedores.createdAt, escribe: 'admin', borra: 'admin' },
  // El mostrador carga y actualiza productos y guarda cálculos. Borrar un producto pide administración.
  products: { tabla: productos, schema: productSchema, ...productMap, orden: productos.createdAt, escribe: 'counter', borra: 'admin' },
  history: { tabla: calculos, schema: calculationRecordSchema, ...calculationMap, orden: calculos.createdAt, escribe: 'counter', borra: 'counter' },
} satisfies Record<string, Coleccion>

type Nombre = keyof typeof COLECCIONES
const esNombre = (n: string): n is Nombre => Object.hasOwn(COLECCIONES, n)

/** Orden de borrado e inserción que respeta las claves foráneas. */
const ORDEN_INSERCION: Nombre[] = ['productTypes', 'options', 'presentations', 'suppliers', 'products', 'history']

const idSchema = z.string().min(1).max(100)

/** Traduce errores de restricciones de Postgres a mensajes para el comercio. */
export function mensajeDeBase(error: unknown): { status: 400 | 409; error: string } | null {
  // Drizzle envuelve el error de Postgres: el código puede estar en el error o en su causa.
  let actual: unknown = error
  let code: string | undefined
  for (let i = 0; i < 4 && actual && !code; i++) {
    const e = actual as { code?: unknown; cause?: unknown }
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) code = e.code
    actual = e.cause
  }
  if (code === '23503' || code === '23001') return { status: 409, error: 'No se puede: hay otros datos que dependen de este registro. Desactivalo en lugar de borrarlo.' }
  if (code === '23505') return { status: 409, error: 'Ya existe un registro con ese nombre.' }
  if (code === '23514' || code === '22P02') return { status: 400, error: 'Hay un valor inválido. Revisá los números.' }
  return null
}

async function listar(db: Executor, nombre: Nombre) {
  const c: Coleccion = COLECCIONES[nombre]
  const filas = await db.select().from(c.tabla).orderBy(c.orden)
  return filas.map((f: unknown) => c.from(f))
}

async function guardar(db: Executor, nombre: Nombre, entidad: { id: string }) {
  const c: Coleccion = COLECCIONES[nombre]
  const fila = c.to(entidad)
  const { id: _id, ...resto } = fila
  void _id
  // El stock de un producto solo lo cambian ventas, anulaciones y movimientos de stock:
  // guardar el producto desde otra pantalla (con datos viejos) no lo pisa.
  if (nombre === 'products') delete resto.stock
  await db.insert(c.tabla).values(fila).onConflictDoUpdate({ target: c.tabla.id, set: resto })
}

async function reemplazarTodo(tx: Tx, data: AppData) {
  // Borrar de hijos a padres; insertar de padres a hijos.
  for (const nombre of [...ORDEN_INSERCION].reverse()) {
    const c: Coleccion = COLECCIONES[nombre]
    await tx.delete(c.tabla).where(sql`true`) // borrado total intencional (restaurar copia)
  }
  for (const nombre of ORDEN_INSERCION) {
    const c: Coleccion = COLECCIONES[nombre]
    const lista = data[nombre] as Array<{ id: string }>
    if (lista.length > 0) await tx.insert(c.tabla).values(lista.map((e) => c.to(e)))
  }
  await guardarConfiguracion(tx, data.settings)
}

async function guardarConfiguracion(db: Executor, settings: AppData['settings']) {
  const ahora = new Date()
  await db
    .insert(configuracion)
    .values({ id: 1, data: settings, updatedAt: ahora })
    .onConflictDoUpdate({ target: configuracion.id, set: { data: settings, updatedAt: ahora } })
}

/** Primera puesta en marcha: carga los datos comerciales iniciales (tipos, opciones, presentaciones). */
export async function sembrarSiHaceFalta(db: Db) {
  const [hay] = await db.select({ id: configuracion.id }).from(configuracion).limit(1)
  if (hay) return false
  const seed = createSeedData(new Date().toISOString(), newId)
  await db.transaction((tx) => reemplazarTodo(tx, seed))
  return true
}

export function rutasDatos(db: Db, requiereAdmin: import('hono').MiddlewareHandler<Vars>) {
  const app = new Hono<Vars>()

  /** El servidor decide quién escribe cada colección: no alcanza con ocultar el menú. */
  const sinPermiso = (rol: string, nombre: Nombre) => COLECCIONES[nombre].escribe === 'admin' && rol !== 'admin'
  const NECESITA_ADMIN = { error: 'Esta acción necesita el PIN de administración.' }

  app.get('/c/:coleccion', async (c) => {
    const nombre = c.req.param('coleccion')
    if (!esNombre(nombre)) return c.json({ error: 'No existe.' }, 404)
    return c.json(await listar(db, nombre))
  })

  /** Guardar (crear o actualizar) una entidad. */
  app.put('/c/:coleccion/:id', async (c) => {
    const nombre = c.req.param('coleccion')
    if (!esNombre(nombre)) return c.json({ error: 'No existe.' }, 404)
    if (sinPermiso(c.get('rol'), nombre)) return c.json(NECESITA_ADMIN, 403)
    const id = idSchema.safeParse(c.req.param('id'))
    const body = COLECCIONES[nombre].schema.safeParse(await c.req.json().catch(() => null))
    if (!id.success || !body.success) return c.json({ error: 'Los datos enviados no son válidos.' }, 400)
    const entidad = body.data as { id: string }
    if (entidad.id !== id.data) return c.json({ error: 'Los datos enviados no son válidos.' }, 400)
    if (nombre === 'products') {
      // Producto nuevo con stock inicial: queda registrado como primer movimiento.
      await db.transaction(async (tx) => {
        const [existe] = await tx.select({ id: productos.id }).from(productos).where(eq(productos.id, entidad.id))
        await guardar(tx, nombre, entidad)
        const stock = (entidad as { stock?: string | null }).stock
        if (!existe && stock != null) {
          await tx.insert(movimientosStock).values({
            id: newId('stk'),
            productId: entidad.id,
            createdAt: new Date(),
            kind: 'in',
            quantity: stock,
            stockAfter: stock,
            reason: 'Stock inicial',
            saleId: null,
          })
        }
      })
      return c.json(entidad)
    }
    await guardar(db, nombre, entidad)
    return c.json(entidad)
  })

  /** Guardar varias entidades en una sola transacción (actualizar todos los precios, aumento por lista). */
  app.post('/c/:coleccion/lote', async (c) => {
    const nombre = c.req.param('coleccion')
    if (!esNombre(nombre)) return c.json({ error: 'No existe.' }, 404)
    if (sinPermiso(c.get('rol'), nombre)) return c.json(NECESITA_ADMIN, 403)
    const body = z.array(COLECCIONES[nombre].schema).max(10_000).safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Los datos enviados no son válidos.' }, 400)
    const lista = body.data as Array<{ id: string }>
    await db.transaction(async (tx) => {
      for (const entidad of lista) await guardar(tx, nombre, entidad)
    })
    return c.json(null)
  })

  app.delete('/c/:coleccion/:id', async (c) => {
    const nombre = c.req.param('coleccion')
    if (!esNombre(nombre)) return c.json({ error: 'No existe.' }, 404)
    if (COLECCIONES[nombre].borra === 'admin' && c.get('rol') !== 'admin') return c.json(NECESITA_ADMIN, 403)
    const id = idSchema.safeParse(c.req.param('id'))
    if (!id.success) return c.json({ error: 'Los datos enviados no son válidos.' }, 400)
    const t: Coleccion = COLECCIONES[nombre]
    await db.delete(t.tabla).where(eq(t.tabla.id, id.data))
    return c.json(null)
  })

  /** Reemplazar una colección entera (vaciar historial, por ejemplo). Solo administración. */
  app.put('/c/:coleccion', requiereAdmin, async (c) => {
    const nombre = c.req.param('coleccion')
    if (!esNombre(nombre)) return c.json({ error: 'No existe.' }, 404)
    const body = z.array(COLECCIONES[nombre].schema).safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Los datos enviados no son válidos.' }, 400)
    const t: Coleccion = COLECCIONES[nombre]
    const lista = body.data as Array<{ id: string }>
    await db.transaction(async (tx) => {
      await tx.delete(t.tabla).where(sql`true`) // borrado total intencional (reemplazar colección)
      if (lista.length > 0) await tx.insert(t.tabla).values(lista.map((e) => t.to(e)))
    })
    return c.json(null)
  })

  app.get('/settings', async (c) => {
    const [fila] = await db.select({ data: configuracion.data }).from(configuracion).where(eq(configuracion.id, 1))
    return c.json(fila?.data ?? null)
  })

  app.put('/settings', requiereAdmin, async (c) => {
    const body = settingsSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Revisá los valores de la configuración.' }, 400)
    await guardarConfiguracion(db, body.data)
    return c.json(body.data)
  })

  /** Restaurar una copia de seguridad: todo o nada. */
  app.post('/restore', requiereAdmin, async (c) => {
    const body = appDataSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'La copia no tiene una estructura válida.' }, 400)
    await db.transaction((tx) => reemplazarTodo(tx, body.data as AppData))
    return c.json(null)
  })

  return app
}
