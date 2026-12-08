import Decimal from 'decimal.js'
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm'
import { Hono, type MiddlewareHandler } from 'hono'
import sharp from 'sharp'
import { z } from 'zod'
import { roundCommercial } from '../src/domain/pricing/engine'
import { computeProductPrice } from '../src/domain/products/pricing'
import type { CommercialOption, Settings } from '../src/types'
import type {
  CashMovement,
  CashSession,
  CashSummary,
  PaymentMethod,
  Sale,
  SaleItem,
  Stats,
  StatsProduct,
  StockMovement,
} from '../src/types/pos'
import { newId } from '../src/utils/id'
import type { Vars } from './acceso'
import type { Db } from './db/cliente'
import {
  cajas,
  configuracion,
  imagenes,
  movimientosCaja,
  movimientosStock,
  opcionesComerciales,
  productos,
  tiposProducto,
  ventaItems,
  ventaPagos,
  ventas,
} from './db/esquema'
import { normDecimal, normOrNull, optionMap } from './db/mapeo'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
type Executor = Db | Tx

const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })
const money = (v: Decimal.Value) => new D(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
const str = (v: Decimal.Value) => normDecimal(new D(v).toFixed())
const TZ = 'America/Argentina/Buenos_Aires'
const METHODS: PaymentMethod[] = ['cash', 'transfer', 'card']

/** Error con mensaje para el comercio y código HTTP. */
export class PosError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message)
  }
}

// ───────────── Validación de lo que entra ─────────────

const amount = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Importe inválido')
const qty = z.string().regex(/^\d{1,9}(\.\d{1,3})?$/, 'Cantidad inválida')
const text = (max: number) => z.string().trim().max(max)

const saleInput = z.object({
  id: z.string().min(1).max(100),
  items: z
    .array(z.object({ productId: z.string().min(1).max(100), quantity: qty }))
    .min(1, 'El ticket está vacío.')
    .max(200),
  payments: z.array(z.object({ method: z.enum(['cash', 'transfer', 'card']), amount })).max(6),
  discount: amount,
  cashReceived: amount.nullable(),
  note: text(300),
})
const openInput = z.object({ openingCash: amount })
const movementInput = z.object({ kind: z.enum(['in', 'out']), amount, reason: text(200).min(1, 'Escribí el motivo.') })
const closeInput = z.object({ countedCash: amount, note: text(500) })
const voidInput = z.object({ reason: text(200).min(1, 'Escribí el motivo de la anulación.') })
const stockInput = z.object({ kind: z.enum(['in', 'adjust', 'untrack']), quantity: qty.nullable(), reason: text(200) })
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const rango = z.object({ desde: fecha, hasta: fecha })

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value)
  if (!r.success) throw new PosError(r.error.issues[0]?.message ?? 'Los datos enviados no son válidos.')
  return r.data
}

/** Límites de un rango de fechas (AAAA-MM-DD, inclusivo) en hora de Argentina. */
function limites(desde: string, hasta: string) {
  if (desde > hasta) throw new PosError('La fecha "desde" es posterior a "hasta".')
  return {
    inicio: sql`(${desde}::date)::timestamp at time zone ${TZ}`,
    fin: sql`((${hasta}::date) + 1)::timestamp at time zone ${TZ}`,
  }
}

const fechaAR = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)

// ───────────── Lectura ─────────────

async function leerVentas(db: Executor, where: ReturnType<typeof and>, admin: boolean): Promise<Sale[]> {
  const filas = await db.select().from(ventas).where(where).orderBy(desc(ventas.createdAt))
  if (filas.length === 0) return []
  const ids = filas.map((f) => f.id)
  const [items, pagos] = await Promise.all([
    db.select().from(ventaItems).where(inArray(ventaItems.saleId, ids)).orderBy(asc(ventaItems.position)),
    db.select().from(ventaPagos).where(inArray(ventaPagos.saleId, ids)).orderBy(asc(ventaPagos.id)),
  ])
  return filas.map((f) => {
    const sale: Sale = {
      id: f.id,
      number: f.number,
      createdAt: f.createdAt.toISOString(),
      cashSessionId: f.sessionId,
      status: f.status,
      items: items
        .filter((i) => i.saleId === f.id)
        .map((i): SaleItem => {
          const item: SaleItem = {
            productId: i.productId,
            name: i.name,
            mode: i.mode,
            quantity: normDecimal(i.quantity),
            unitPrice: normDecimal(i.unitPrice),
            subtotal: normDecimal(i.subtotal),
          }
          if (admin) {
            item.unitCost = normDecimal(i.unitCost)
            item.cost = normDecimal(i.cost)
          }
          return item
        }),
      payments: pagos.filter((p) => p.saleId === f.id).map((p) => ({ method: p.method, amount: normDecimal(p.amount) })),
      subtotal: normDecimal(f.subtotal),
      discount: normDecimal(f.discount),
      total: normDecimal(f.total),
      cashReceived: normOrNull(f.cashReceived),
      change: normOrNull(f.change),
      note: f.note,
      voidedAt: f.voidedAt?.toISOString() ?? null,
      voidReason: f.voidReason,
    }
    if (admin) {
      sale.cost = normDecimal(f.cost)
      sale.profit = normDecimal(f.profit)
    }
    return sale
  })
}

function resumir(openingCash: string, sales: Sale[], movimientos: CashMovement[], costos: { cost: string; profit: string }[] | null): CashSummary {
  const completas = sales.filter((s) => s.status === 'completed')
  const byMethod = Object.fromEntries(METHODS.map((m) => [m, new D(0)])) as Record<PaymentMethod, Decimal>
  for (const s of completas) for (const p of s.payments) byMethod[p.method] = byMethod[p.method].plus(p.amount)
  const total = completas.reduce((a, s) => a.plus(s.total), new D(0))
  const vigentes = movimientos.filter((m) => m.voidedAt === null)
  const entra = vigentes.filter((m) => m.kind === 'in').reduce((a, m) => a.plus(m.amount), new D(0))
  const sale = vigentes.filter((m) => m.kind === 'out').reduce((a, m) => a.plus(m.amount), new D(0))
  const summary: CashSummary = {
    salesCount: completas.length,
    voidedCount: sales.length - completas.length,
    total: str(total),
    byMethod: Object.fromEntries(METHODS.map((m) => [m, str(byMethod[m])])) as Record<PaymentMethod, string>,
    movementsIn: str(entra),
    movementsOut: str(sale),
    expectedCash: str(new D(openingCash).plus(byMethod.cash).plus(entra).minus(sale)),
  }
  if (costos) {
    summary.cost = str(costos.reduce((a, c) => a.plus(c.cost), new D(0)))
    summary.profit = str(costos.reduce((a, c) => a.plus(c.profit), new D(0)))
  }
  return summary
}

async function leerCaja(db: Executor, id: string, admin: boolean): Promise<CashSession | null> {
  const [c] = await db.select().from(cajas).where(eq(cajas.id, id))
  if (!c) return null
  const [sales, movs, costos] = await Promise.all([
    leerVentas(db, and(eq(ventas.sessionId, id)), false),
    db.select().from(movimientosCaja).where(eq(movimientosCaja.sessionId, id)).orderBy(asc(movimientosCaja.createdAt)),
    admin
      ? db
          .select({ cost: ventas.cost, profit: ventas.profit })
          .from(ventas)
          .where(and(eq(ventas.sessionId, id), eq(ventas.status, 'completed')))
      : Promise.resolve(null),
  ])
  const movements: CashMovement[] = movs.map((m) => ({
    id: m.id,
    sessionId: m.sessionId,
    createdAt: m.createdAt.toISOString(),
    kind: m.kind,
    amount: normDecimal(m.amount),
    reason: m.reason,
    voidedAt: m.voidedAt?.toISOString() ?? null,
    voidReason: m.voidReason,
  }))
  const summary = resumir(normDecimal(c.openingCash), sales, movements, costos)
  return {
    id: c.id,
    number: c.number,
    status: c.closedAt ? 'closed' : 'open',
    openedAt: c.openedAt.toISOString(),
    openingCash: normDecimal(c.openingCash),
    closedAt: c.closedAt?.toISOString() ?? null,
    countedCash: normOrNull(c.countedCash),
    difference: c.countedCash !== null && c.expectedCash !== null ? str(new D(c.countedCash).minus(c.expectedCash)) : null,
    note: c.note,
    summary,
    movements,
  }
}

async function cajaAbierta(db: Executor) {
  const [c] = await db.select({ id: cajas.id }).from(cajas).where(isNull(cajas.closedAt))
  return c?.id ?? null
}

// ───────────── Venta ─────────────

async function registrarVenta(tx: Tx, raw: unknown): Promise<string> {
  const input = parse(saleInput, raw)
  const [ya] = await tx.select({ id: ventas.id }).from(ventas).where(eq(ventas.id, input.id))
  if (ya) return ya.id // reintento de la misma venta

  const sessionId = await cajaAbierta(tx)
  if (!sessionId) throw new PosError('La caja está cerrada. Abrila para empezar a vender.', 409)

  const ids = [...new Set(input.items.map((i) => i.productId))]
  const [prods, tipos, opciones, [conf]] = await Promise.all([
    tx.select().from(productos).where(inArray(productos.id, ids)),
    tx.select({ id: tiposProducto.id, mode: tiposProducto.mode }).from(tiposProducto),
    tx.select().from(opcionesComerciales),
    tx.select({ data: configuracion.data }).from(configuracion).where(eq(configuracion.id, 1)),
  ])
  const settings = conf?.data as Settings | undefined
  const options: CommercialOption[] = opciones.map(optionMap.from)

  let subtotal = new D(0)
  let costo = new D(0)
  const lineas = input.items.map((it, position) => {
    const p = prods.find((x) => x.id === it.productId)
    if (!p) throw new PosError('Uno de los productos ya no existe. Quitalo del ticket.', 404)
    if (!p.active) throw new PosError(`"${p.name}" está desactivado.`)
    if (p.finalPrice === null) throw new PosError(`"${p.name}" no tiene precio guardado. Actualizalo en Productos.`)
    const mode = tipos.find((t) => t.id === p.productTypeId)?.mode ?? 'unit'
    const cantidad = new D(it.quantity)
    if (cantidad.lessThanOrEqualTo(0)) throw new PosError(`La cantidad de "${p.name}" tiene que ser mayor a cero.`)
    if (mode === 'unit' && !cantidad.isInteger()) throw new PosError(`"${p.name}" se vende por unidad: la cantidad tiene que ser entera.`)
    const exacto = new D(p.finalPrice).times(cantidad)
    const sub = settings?.rounding.enabled ? money(roundCommercial(exacto, settings.rounding.step, settings.rounding.mode)) : money(exacto)
    // Costo real: costo con descuento, IVA y flete del motor; si no se puede calcular, el costo cargado.
    const estado = computeProductPrice(
      { ...p, cost: normDecimal(p.cost), finalPrice: p.finalPrice, priceUpdatedAt: null, stock: null, stockMin: null, createdAt: '', updatedAt: '' },
      { options },
    )
    const costoUnit = estado.kind === 'ok' ? estado.breakdown.accumulatedCost : new D(p.cost)
    const costoLinea = money(costoUnit.times(cantidad))
    subtotal = subtotal.plus(sub)
    costo = costo.plus(costoLinea)
    return {
      saleId: input.id,
      position,
      productId: p.id,
      name: p.name,
      mode,
      quantity: str(cantidad),
      unitPrice: str(money(p.finalPrice)),
      subtotal: str(sub),
      unitCost: str(costoUnit.toDecimalPlaces(6)),
      cost: str(costoLinea),
      stockActual: p.stock,
    }
  })

  const descuento = new D(input.discount)
  if (descuento.greaterThan(subtotal)) throw new PosError('El descuento no puede ser mayor que el total.')
  const total = subtotal.minus(descuento)

  const pagos = input.payments.filter((p) => new D(p.amount).greaterThan(0))
  const pagado = pagos.reduce((a, p) => a.plus(p.amount), new D(0))
  if (!pagado.equals(total)) {
    throw new PosError(
      pagado.lessThan(total)
        ? `Faltan $${str(total.minus(pagado))} para completar el pago.`
        : `Los pagos superan el total por $${str(pagado.minus(total))}. Revisá los montos.`,
    )
  }
  const efectivo = pagos.filter((p) => p.method === 'cash').reduce((a, p) => a.plus(p.amount), new D(0))
  let recibido: Decimal | null = null
  let vuelto: Decimal | null = null
  if (efectivo.greaterThan(0)) {
    recibido = input.cashReceived === null ? efectivo : new D(input.cashReceived)
    if (recibido.lessThan(efectivo)) throw new PosError('El efectivo recibido es menor que lo que se cobra en efectivo.')
    vuelto = recibido.minus(efectivo)
  }

  const ahora = new Date()
  await tx.insert(ventas).values({
    id: input.id,
    createdAt: ahora,
    sessionId,
    status: 'completed',
    subtotal: str(subtotal),
    discount: str(descuento),
    total: str(total),
    cost: str(costo),
    profit: str(total.minus(costo)),
    cashReceived: recibido ? str(recibido) : null,
    change: vuelto ? str(vuelto) : null,
    note: input.note,
  })
  await tx.insert(ventaItems).values(lineas.map(({ stockActual: _s, ...l }) => l))
  if (pagos.length > 0) await tx.insert(ventaPagos).values(pagos.map((p) => ({ saleId: input.id, method: p.method, amount: p.amount })))

  // Stock: se descuenta aunque quede negativo (la venta nunca se frena en el mostrador).
  for (const l of lineas) {
    if (l.stockActual === null) continue
    const [r] = await tx
      .update(productos)
      .set({ stock: sql`${productos.stock} - ${l.quantity}` })
      .where(and(eq(productos.id, l.productId), sql`${productos.stock} is not null`))
      .returning({ stock: productos.stock })
    if (r?.stock != null) {
      await tx.insert(movimientosStock).values({
        id: newId('stk'),
        productId: l.productId,
        createdAt: ahora,
        kind: 'sale',
        quantity: str(new D(l.quantity).neg()),
        stockAfter: r.stock,
        reason: '',
        saleId: input.id,
      })
    }
  }
  return input.id
}

async function anularVenta(tx: Tx, id: string, raw: unknown) {
  const { reason } = parse(voidInput, raw)
  const [v] = await tx.select().from(ventas).where(eq(ventas.id, id)).for('update')
  if (!v) throw new PosError('La venta no existe.', 404)
  if (v.status === 'voided') throw new PosError('La venta ya estaba anulada.', 409)
  const ahora = new Date()
  await tx.update(ventas).set({ status: 'voided', voidedAt: ahora, voidReason: reason }).where(eq(ventas.id, id))
  const items = await tx.select().from(ventaItems).where(eq(ventaItems.saleId, id))
  for (const i of items) {
    if (!i.productId) continue
    const [r] = await tx
      .update(productos)
      .set({ stock: sql`${productos.stock} + ${i.quantity}` })
      .where(and(eq(productos.id, i.productId), sql`${productos.stock} is not null`))
      .returning({ stock: productos.stock })
    if (r?.stock != null) {
      await tx.insert(movimientosStock).values({
        id: newId('stk'),
        productId: i.productId,
        createdAt: ahora,
        kind: 'void',
        quantity: normDecimal(i.quantity),
        stockAfter: r.stock,
        reason,
        saleId: id,
      })
    }
  }
}

// ───────────── Estadísticas ─────────────

async function estadisticas(db: Db, desde: string, hasta: string): Promise<Stats> {
  const { inicio, fin } = limites(desde, hasta)
  const enRango = and(gte(ventas.createdAt, inicio as never), lt(ventas.createdAt, fin as never))
  const filas = await db.select().from(ventas).where(enRango)
  const completas = filas.filter((f) => f.status === 'completed')
  const ids = completas.map((f) => f.id)
  const [items, pagos] = ids.length
    ? await Promise.all([
        db.select().from(ventaItems).where(inArray(ventaItems.saleId, ids)),
        db.select().from(ventaPagos).where(inArray(ventaPagos.saleId, ids)),
      ])
    : [[], []]

  const suma = (xs: Decimal.Value[]) => xs.reduce<Decimal>((a, x) => a.plus(x), new D(0))
  const total = suma(completas.map((f) => f.total))
  const cost = suma(completas.map((f) => f.cost))
  const profit = suma(completas.map((f) => f.profit))

  const byMethod = Object.fromEntries(METHODS.map((m) => [m, str(suma(pagos.filter((p) => p.method === m).map((p) => p.amount)))])) as Record<PaymentMethod, string>

  // Un registro por día del rango, aunque no haya ventas (el gráfico no salta días).
  const dias = new Map<string, { salesCount: number; total: Decimal; profit: Decimal }>()
  for (let d = new Date(`${desde}T12:00:00Z`); fechaAR(d) <= hasta && dias.size < 400; d = new Date(d.getTime() + 86_400_000)) {
    dias.set(fechaAR(d), { salesCount: 0, total: new D(0), profit: new D(0) })
  }
  for (const f of completas) {
    const dia = dias.get(fechaAR(f.createdAt))
    if (!dia) continue
    dia.salesCount++
    dia.total = dia.total.plus(f.total)
    dia.profit = dia.profit.plus(f.profit)
  }

  // Más vendidos por importe. La ganancia por línea reparte el descuento de la venta en proporción.
  const factor = new Map(completas.map((f) => [f.id, new D(f.subtotal).isZero() ? new D(0) : new D(f.total).div(f.subtotal)]))
  const porProducto = new Map<string, { productId: string | null; name: string; mode: 'weight' | 'unit'; quantity: Decimal; total: Decimal; profit: Decimal }>()
  for (const i of items) {
    const key = i.productId ?? `nombre:${i.name}`
    const e = porProducto.get(key) ?? { productId: i.productId, name: i.name, mode: i.mode, quantity: new D(0), total: new D(0), profit: new D(0) }
    const neto = new D(i.subtotal).times(factor.get(i.saleId) ?? 1)
    e.quantity = e.quantity.plus(i.quantity)
    e.total = e.total.plus(neto)
    e.profit = e.profit.plus(neto.minus(i.cost))
    porProducto.set(key, e)
  }
  const topProducts: StatsProduct[] = [...porProducto.values()]
    .sort((a, b) => b.total.comparedTo(a.total))
    .slice(0, 10)
    .map((e) => ({ productId: e.productId, name: e.name, mode: e.mode, quantity: str(e.quantity), total: str(money(e.total)), profit: str(money(e.profit)) }))

  return {
    from: desde,
    to: hasta,
    salesCount: completas.length,
    voidedCount: filas.length - completas.length,
    total: str(total),
    cost: str(cost),
    profit: str(profit),
    averageTicket: completas.length ? str(money(total.div(completas.length))) : '0',
    byMethod,
    days: [...dias.entries()].map(([date, d]) => ({ date, salesCount: d.salesCount, total: str(d.total), profit: str(d.profit) })),
    topProducts,
  }
}

// ───────────── Stock ─────────────

async function moverStock(tx: Tx, productId: string, raw: unknown) {
  const input = parse(stockInput, raw)
  const [p] = await tx.select({ stock: productos.stock, name: productos.name }).from(productos).where(eq(productos.id, productId)).for('update')
  if (!p) throw new PosError('El producto no existe.', 404)
  if (input.kind === 'untrack') {
    if (p.stock === null) return
    await tx.update(productos).set({ stock: null, stockMin: null }).where(eq(productos.id, productId))
    // Queda en el historial: cuánto había cuando se dejó de controlar.
    await tx.insert(movimientosStock).values({
      id: newId('stk'),
      productId,
      createdAt: new Date(),
      kind: 'untrack',
      quantity: '0',
      stockAfter: p.stock,
      reason: input.reason,
      saleId: null,
    })
    return
  }
  if (input.quantity === null) throw new PosError('Ingresá la cantidad.')
  const q = new D(input.quantity)
  if (input.kind === 'in' && q.isZero()) throw new PosError('La cantidad que ingresa tiene que ser mayor a cero.')
  const antes = new D(p.stock ?? 0)
  const despues = input.kind === 'in' ? antes.plus(q) : q
  await tx.update(productos).set({ stock: str(despues) }).where(eq(productos.id, productId))
  await tx.insert(movimientosStock).values({
    id: newId('stk'),
    productId,
    createdAt: new Date(),
    kind: input.kind,
    quantity: str(despues.minus(antes)),
    stockAfter: str(despues),
    reason: input.reason,
    saleId: null,
  })
}

// ───────────── Imágenes ─────────────

const imagenInput = z.object({ data: z.string().min(16).max(16_000_000) })

async function procesarImagen(raw: unknown) {
  const { data } = parse(imagenInput, raw)
  const base64 = data.replace(/^data:[^;]+;base64,/, '')
  const buf = Buffer.from(base64, 'base64')
  try {
    // Re-codificar valida que sea una imagen real y descarta metadatos (EXIF, GPS).
    const img = sharp(buf, { limitInputPixels: 50_000_000, failOn: 'error' }).rotate()
    const [full, thumb] = await Promise.all([
      img.clone().resize(800, 800, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
      img.clone().resize(320, 320, { fit: 'cover', position: 'attention' }).webp({ quality: 72 }).toBuffer(),
    ])
    return { full, thumb }
  } catch {
    throw new PosError('El archivo no es una imagen válida. Probá con una foto JPG, PNG o WebP.')
  }
}

// ───────────── Rutas ─────────────

export function rutasPos(db: Db, requiereAdmin: MiddlewareHandler<Vars>) {
  const app = new Hono<Vars>()
  const esAdmin = (rol: string) => rol === 'admin'

  app.get('/pos/caja', async (c) => {
    const id = await cajaAbierta(db)
    return c.json(id ? await leerCaja(db, id, esAdmin(c.get('rol'))) : null)
  })

  app.post('/pos/caja/abrir', async (c) => {
    const { openingCash } = parse(openInput, await c.req.json().catch(() => null))
    if (await cajaAbierta(db)) throw new PosError('Ya hay una caja abierta.', 409)
    const id = newId('caja')
    await db.insert(cajas).values({ id, openedAt: new Date(), openingCash })
    return c.json(await leerCaja(db, id, esAdmin(c.get('rol'))))
  })

  app.post('/pos/caja/movimiento', async (c) => {
    const input = parse(movementInput, await c.req.json().catch(() => null))
    const id = await cajaAbierta(db)
    if (!id) throw new PosError('La caja está cerrada.', 409)
    await db.insert(movimientosCaja).values({ id: newId('mov'), sessionId: id, createdAt: new Date(), ...input })
    return c.json(await leerCaja(db, id, esAdmin(c.get('rol'))))
  })

  // Anular un movimiento de efectivo (no el fondo inicial): solo administración y con la caja abierta.
  // El registro queda, tachado, y deja de sumar al efectivo esperado y al cierre.
  app.post('/pos/caja/movimiento/:id/anular', requiereAdmin, async (c) => {
    const movId = c.req.param('id')
    const { reason } = parse(voidInput, await c.req.json().catch(() => null))
    const sessionId = await db.transaction(async (tx) => {
      const [m] = await tx.select().from(movimientosCaja).where(eq(movimientosCaja.id, movId)).for('update')
      if (!m) throw new PosError('El movimiento no existe.', 404)
      const [caja] = await tx.select({ closedAt: cajas.closedAt }).from(cajas).where(eq(cajas.id, m.sessionId)).for('update')
      if (caja?.closedAt) throw new PosError('La caja de ese movimiento ya está cerrada: no se puede anular.', 409)
      if (m.voidedAt) throw new PosError('El movimiento ya estaba anulado.', 409)
      await tx.update(movimientosCaja).set({ voidedAt: new Date(), voidReason: reason }).where(eq(movimientosCaja.id, movId))
      return m.sessionId
    })
    return c.json(await leerCaja(db, sessionId, true))
  })

  app.post('/pos/caja/cerrar', async (c) => {
    const input = parse(closeInput, await c.req.json().catch(() => null))
    const id = await db.transaction(async (tx) => {
      const [abierta] = await tx.select({ id: cajas.id }).from(cajas).where(isNull(cajas.closedAt)).for('update')
      if (!abierta) throw new PosError('No hay una caja abierta.', 409)
      const caja = await leerCaja(tx, abierta.id, false)
      await tx
        .update(cajas)
        .set({ closedAt: new Date(), countedCash: input.countedCash, expectedCash: caja!.summary.expectedCash, note: input.note })
        .where(eq(cajas.id, abierta.id))
      return abierta.id
    })
    return c.json(await leerCaja(db, id, esAdmin(c.get('rol'))))
  })

  app.get('/pos/cajas', requiereAdmin, async (c) => {
    const { desde, hasta } = parse(rango, c.req.query())
    const { inicio, fin } = limites(desde, hasta)
    const filas = await db
      .select({ id: cajas.id })
      .from(cajas)
      .where(and(gte(cajas.openedAt, inicio as never), lt(cajas.openedAt, fin as never)))
      .orderBy(desc(cajas.openedAt))
      .limit(200)
    const lista = await Promise.all(filas.map((f) => leerCaja(db, f.id, true)))
    return c.json(lista.filter(Boolean))
  })

  app.post('/pos/ventas', async (c) => {
    const body = await c.req.json().catch(() => null)
    const id = await db.transaction((tx) => registrarVenta(tx, body))
    const [venta] = await leerVentas(db, and(eq(ventas.id, id)), esAdmin(c.get('rol')))
    return c.json(venta)
  })

  app.get('/pos/ventas', async (c) => {
    const q = c.req.query()
    const admin = esAdmin(c.get('rol'))
    if (q.cajaId) return c.json(await leerVentas(db, and(eq(ventas.sessionId, q.cajaId)), admin))
    const { desde, hasta } = parse(rango, q)
    const { inicio, fin } = limites(desde, hasta)
    return c.json(await leerVentas(db, and(gte(ventas.createdAt, inicio as never), lt(ventas.createdAt, fin as never)), admin))
  })

  // Una venta por id (la usa Vender para saber si un cobro sin respuesta llegó a guardarse).
  app.get('/pos/ventas/:id', async (c) => {
    const [venta] = await leerVentas(db, and(eq(ventas.id, c.req.param('id'))), esAdmin(c.get('rol')))
    if (!venta) return c.json({ error: 'La venta no existe.' }, 404)
    return c.json(venta)
  })

  app.post('/pos/ventas/:id/anular', requiereAdmin, async (c) => {
    const id = c.req.param('id')
    const body = await c.req.json().catch(() => null)
    await db.transaction((tx) => anularVenta(tx, id, body))
    const [venta] = await leerVentas(db, and(eq(ventas.id, id)), true)
    return c.json(venta)
  })

  app.get('/pos/estadisticas', requiereAdmin, async (c) => {
    const { desde, hasta } = parse(rango, c.req.query())
    return c.json(await estadisticas(db, desde, hasta))
  })

  app.post('/pos/stock/:productId', requiereAdmin, async (c) => {
    const productId = c.req.param('productId')
    const body = await c.req.json().catch(() => null)
    await db.transaction((tx) => moverStock(tx, productId, body))
    const [p] = await db.select({ stock: productos.stock }).from(productos).where(eq(productos.id, productId))
    return c.json({ stock: normOrNull(p?.stock ?? null) })
  })

  app.get('/pos/stock/:productId', async (c) => {
    const filas = await db
      .select()
      .from(movimientosStock)
      .where(eq(movimientosStock.productId, c.req.param('productId')))
      .orderBy(desc(movimientosStock.createdAt))
      .limit(50)
    const lista: StockMovement[] = filas.map((m) => ({
      id: m.id,
      productId: m.productId,
      createdAt: m.createdAt.toISOString(),
      kind: m.kind,
      quantity: normDecimal(m.quantity),
      stockAfter: normDecimal(m.stockAfter),
      reason: m.reason,
      saleId: m.saleId,
    }))
    return c.json(lista)
  })

  app.post('/imagenes', async (c) => {
    const { full, thumb } = await procesarImagen(await c.req.json().catch(() => null))
    const id = newId('img')
    await db.insert(imagenes).values({ id, full, thumb, createdAt: new Date() })
    return c.json({ id })
  })

  app.get('/imagenes/:id/:tamano', async (c) => {
    const tamano = c.req.param('tamano')
    if (tamano !== 'thumb' && tamano !== 'full') return c.json({ error: 'No existe.' }, 404)
    const [img] = await db
      .select({ data: tamano === 'thumb' ? imagenes.thumb : imagenes.full })
      .from(imagenes)
      .where(eq(imagenes.id, c.req.param('id')))
    if (!img) return c.json({ error: 'No existe.' }, 404)
    // Cada subida tiene un id nuevo: el contenido nunca cambia.
    c.header('Cache-Control', 'private, max-age=31536000, immutable')
    c.header('Content-Type', 'image/webp')
    return c.body(new Uint8Array(img.data))
  })

  return app
}
