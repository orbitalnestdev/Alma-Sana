import Decimal from 'decimal.js'
import EmbeddedPostgres from 'embedded-postgres'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CommercialOption, Product } from '../src/types'
import type { CashSession, Sale, SaleInput, Stats } from '../src/types/pos'
import { asegurarPines } from './acceso'
import { crearApp } from './app'
import { crearDb, migrar, type Db } from './db/cliente'
import { sembrarSiHaceFalta } from './datos'

const PIN_MOSTRADOR = '2580'
const PIN_ADMIN = '741963'
const PORT = 55497

let pg: EmbeddedPostgres
let dir: string
let db: Db
let pool: { end: () => Promise<void> }
let app: ReturnType<typeof crearApp>['app']
let ipSeq = 0

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'almasana-pos-'))
  pg = new EmbeddedPostgres({ databaseDir: dir, user: 'almasana', password: 'prueba', port: PORT, persistent: false, onLog: () => {} })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('almasana_pos')
  const conn = crearDb(`postgres://almasana:prueba@localhost:${PORT}/almasana_pos`)
  db = conn.db
  pool = conn.pool
  await migrar(db, join(import.meta.dirname, 'db', 'migraciones'))
  await sembrarSiHaceFalta(db)
  await asegurarPines(db, PIN_MOSTRADOR, PIN_ADMIN)
  app = crearApp({ db, cookieSegura: false }).app
}, 120_000)

afterAll(async () => {
  await pool?.end()
  await pg?.stop()
  rmSync(dir, { recursive: true, force: true })
})

function cliente() {
  let cookie = ''
  const ip = `10.1.0.${++ipSeq}`
  return {
    async req<T = any>(method: string, path: string, body?: unknown): Promise<{ status: number; json: T; headers: Headers; raw: ArrayBuffer }> {
      const res = await app.request(`/api${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
          'x-forwarded-for': ip,
          host: 'localhost',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const set = res.headers.get('set-cookie')
      if (set) cookie = set.split(';')[0]!
      const raw = await res.arrayBuffer()
      const isJson = (res.headers.get('content-type') ?? '').includes('json')
      const text = isJson ? new TextDecoder().decode(raw) : ''
      return { status: res.status, json: text ? JSON.parse(text) : null, headers: res.headers, raw }
    },
  }
}

async function logueado(pin: string) {
  const c = cliente()
  expect((await c.req('POST', '/auth/login', { pin })).status).toBe(200)
  return c
}

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())

let mostrador: Awaited<ReturnType<typeof logueado>>
let admin: Awaited<ReturnType<typeof logueado>>
let te: Product
let yerba: Product
let ventaSeq = 0
let ventaMixtaId = ''
const venta = (over: Partial<SaleInput> = {}): SaleInput => ({
  id: `vta_test_${++ventaSeq}`,
  items: [],
  payments: [],
  discount: '0',
  cashReceived: null,
  note: '',
  ...over,
})

describe('Punto de venta', () => {
  beforeAll(async () => {
    mostrador = await logueado(PIN_MOSTRADOR)
    admin = await logueado(PIN_ADMIN)
    const opciones = (await admin.req<CommercialOption[]>('GET', '/c/options')).json
    const op = (name: string) => opciones.find((o) => o.name === name)!.id
    const now = new Date().toISOString()
    const base = {
      sku: '',
      category: '',
      supplierId: null,
      ivaCondition: 'exempt' as const,
      taxOptionId: null,
      discountOptionId: null,
      freightOptionId: null,
      priceUpdatedAt: now,
      imageId: null,
      stockMin: null,
      active: true,
      createdAt: now,
      updatedAt: now,
    }
    // Costo 1000, ganancia 50% → precio 1500 por unidad. Stock 10.
    te = { ...base, id: 'prd_te', name: 'Té en caja', productTypeId: 'pt_paquetes', cost: '1000', profitOptionId: op('Ganancia paquetes'), finalPrice: '1500', stock: '10' }
    // Costo 20000/kg, ganancia 70% → 34000/kg. Sin control de stock.
    yerba = { ...base, id: 'prd_yerba', name: 'Yerba suelta', productTypeId: 'pt_sueltos', cost: '20000', profitOptionId: op('Ganancia sueltos'), finalPrice: '34000', stock: null }
    expect((await mostrador.req('PUT', `/c/products/${te.id}`, te)).status).toBe(200)
    expect((await mostrador.req('PUT', `/c/products/${yerba.id}`, yerba)).status).toBe(200)
  })

  it('no deja vender con la caja cerrada', async () => {
    const r = await mostrador.req('POST', '/pos/ventas', venta({ items: [{ productId: te.id, quantity: '1' }], payments: [{ method: 'cash', amount: '1500' }] }))
    expect(r.status).toBe(409)
    expect(r.json.error).toMatch(/caja está cerrada/)
  })

  it('el mostrador abre la caja; no puede haber dos abiertas', async () => {
    const r = await mostrador.req<CashSession>('POST', '/pos/caja/abrir', { openingCash: '5000' })
    expect(r.status).toBe(200)
    expect(r.json.status).toBe('open')
    expect((await admin.req('POST', '/pos/caja/abrir', { openingCash: '0' })).status).toBe(409)
  })

  it('vende con pago mixto: precios, vuelto, stock y ganancia solo para admin', async () => {
    // 2 tés (3000) + 250 g de yerba (8500) = 11500. Paga 6500 en efectivo (entrega 10000) y 5000 con tarjeta.
    const input = venta({
      items: [
        { productId: te.id, quantity: '2' },
        { productId: yerba.id, quantity: '0.25' },
      ],
      payments: [
        { method: 'cash', amount: '6500' },
        { method: 'card', amount: '5000' },
      ],
      cashReceived: '10000',
    })
    const r = await mostrador.req<Sale>('POST', '/pos/ventas', input)
    ventaMixtaId = input.id
    expect(r.status).toBe(200)
    expect(r.json.total).toBe('11500')
    expect(r.json.items.map((i) => i.subtotal)).toEqual(['3000', '8500'])
    expect(r.json.change).toBe('3500')
    expect(r.json.profit).toBeUndefined()
    expect(r.json.items[0]!.cost).toBeUndefined()

    // Reintentar la misma venta no la duplica.
    const otra = await mostrador.req<Sale>('POST', '/pos/ventas', input)
    expect(otra.json.number).toBe(r.json.number)

    const productos = (await mostrador.req<Product[]>('GET', '/c/products')).json
    expect(productos.find((p) => p.id === te.id)!.stock).toBe('8')
    expect(productos.find((p) => p.id === yerba.id)!.stock).toBeNull()

    // Admin ve costo y ganancia: costo 2×1000 + 0,25×20000 = 7000 → ganancia 4500.
    const lista = (await admin.req<Sale[]>('GET', `/pos/ventas?desde=${hoy()}&hasta=${hoy()}`)).json
    const vista = lista.find((s) => s.id === input.id)!
    expect(vista.cost).toBe('7000')
    expect(vista.profit).toBe('4500')
  })

  it('consulta una venta por id: costo y ganancia solo para admin; 404 si no se guardó', async () => {
    // Un id que nunca llegó al servidor.
    expect((await mostrador.req('GET', '/pos/ventas/vta_que_no_llego')).status).toBe(404)
    // La venta mixta del paso anterior.
    const m = await mostrador.req<Sale>('GET', `/pos/ventas/${ventaMixtaId}`)
    expect(m.status).toBe(200)
    expect(m.json.total).toBe('11500')
    expect(m.json.profit).toBeUndefined()
    expect(m.json.cost).toBeUndefined()
    expect(m.json.items[0]!.cost).toBeUndefined()
    const a = await admin.req<Sale>('GET', `/pos/ventas/${ventaMixtaId}`)
    expect(a.json.cost).toBe('7000')
    expect(a.json.profit).toBe('4500')
    expect((await cliente().req('GET', `/pos/ventas/${ventaMixtaId}`)).status).toBe(401)
  })

  it('rechaza pagos que no suman el total y cantidades fraccionadas en paquetes', async () => {
    const corto = await mostrador.req('POST', '/pos/ventas', venta({ items: [{ productId: te.id, quantity: '1' }], payments: [{ method: 'transfer', amount: '1000' }] }))
    expect(corto.status).toBe(400)
    expect(corto.json.error).toMatch(/Faltan \$500/)
    const fraccion = await mostrador.req('POST', '/pos/ventas', venta({ items: [{ productId: te.id, quantity: '1.5' }], payments: [{ method: 'cash', amount: '2250' }] }))
    expect(fraccion.status).toBe(400)
    const vacio = await mostrador.req('POST', '/pos/ventas', venta())
    expect(vacio.status).toBe(400)
  })

  it('vende aunque no alcance el stock (queda negativo)', async () => {
    const r = await mostrador.req<Sale>('POST', '/pos/ventas', venta({ items: [{ productId: te.id, quantity: '9' }], payments: [{ method: 'transfer', amount: '13500' }] }))
    expect(r.status).toBe(200)
    const p = (await mostrador.req<Product[]>('GET', '/c/products')).json.find((x) => x.id === te.id)!
    expect(p.stock).toBe('-1')
  })

  it('guardar el producto desde el catálogo no pisa el stock', async () => {
    expect((await mostrador.req('PUT', `/c/products/${te.id}`, { ...te, name: 'Té en caja x20', stock: '10' })).status).toBe(200)
    const p = (await mostrador.req<Product[]>('GET', '/c/products')).json.find((x) => x.id === te.id)!
    expect(p.name).toBe('Té en caja x20')
    expect(p.stock).toBe('-1')
  })

  it('solo administración carga stock; queda el movimiento', async () => {
    expect((await mostrador.req('POST', `/pos/stock/${te.id}`, { kind: 'in', quantity: '20', reason: 'Compra' })).status).toBe(403)
    const r = await admin.req('POST', `/pos/stock/${te.id}`, { kind: 'in', quantity: '20', reason: 'Compra' })
    expect(r.json.stock).toBe('19')
    expect((await admin.req('POST', `/pos/stock/${te.id}`, { kind: 'adjust', quantity: '18', reason: 'Conteo' })).json.stock).toBe('18')
    const movs = (await mostrador.req('GET', `/pos/stock/${te.id}`)).json
    expect(movs.map((m: { kind: string; quantity: string }) => `${m.kind} ${m.quantity}`).slice(0, 3)).toEqual(['adjust -1', 'in 20', 'sale -9'])
    // El stock con el que se creó el producto queda como primer movimiento.
    expect(movs.at(-1)).toMatchObject({ kind: 'in', quantity: '10', reason: 'Stock inicial' })
  })

  it('dejar de controlar el stock queda en el historial', async () => {
    const id = 'prd_untrack'
    const now = new Date().toISOString()
    const p = { ...te, id, name: 'Sahumerio prueba', stock: '4', createdAt: now, updatedAt: now }
    expect((await admin.req('PUT', `/c/products/${id}`, p)).status).toBe(200)
    expect((await admin.req('POST', `/pos/stock/${id}`, { kind: 'untrack', quantity: null, reason: 'Ya no se cuenta' })).status).toBe(200)
    const movs = (await admin.req('GET', `/pos/stock/${id}`)).json
    expect(movs[0]).toMatchObject({ kind: 'untrack', stockAfter: '4', reason: 'Ya no se cuenta' })
    expect((await admin.req<Product[]>('GET', '/c/products')).json.find((x) => x.id === id)!.stock).toBeNull()
  })

  it('anular una venta pide admin, devuelve el stock y deja de contar', async () => {
    const r = await mostrador.req<Sale>('POST', '/pos/ventas', venta({ items: [{ productId: te.id, quantity: '3' }], payments: [{ method: 'cash', amount: '4500' }] }))
    expect((await mostrador.req('POST', `/pos/ventas/${r.json.id}/anular`, { reason: 'Error' })).status).toBe(403)
    const a = await admin.req<Sale>('POST', `/pos/ventas/${r.json.id}/anular`, { reason: 'Se cobró de más' })
    expect(a.json.status).toBe('voided')
    const p = (await mostrador.req<Product[]>('GET', '/c/products')).json.find((x) => x.id === te.id)!
    expect(p.stock).toBe('18')
    expect((await admin.req('POST', `/pos/ventas/${r.json.id}/anular`, { reason: 'x' })).status).toBe(409)
  })

  it('anular un movimiento de efectivo pide admin y motivo, y deja de sumar', async () => {
    const r = await mostrador.req<CashSession>('POST', '/pos/caja/movimiento', { kind: 'in', amount: '2000', reason: 'Cambio del banco' })
    const mov = r.json.movements.find((m) => m.reason === 'Cambio del banco')!
    expect(mov.voidedAt).toBeNull()
    const esperadoAntes = new Decimal(r.json.summary.expectedCash)
    expect((await mostrador.req('POST', `/pos/caja/movimiento/${mov.id}/anular`, { reason: 'Error' })).status).toBe(403)
    expect((await admin.req('POST', `/pos/caja/movimiento/${mov.id}/anular`, { reason: '  ' })).status).toBe(400)
    const a = await admin.req<CashSession>('POST', `/pos/caja/movimiento/${mov.id}/anular`, { reason: 'Se cargó dos veces' })
    expect(a.status).toBe(200)
    const anulado = a.json.movements.find((m) => m.id === mov.id)!
    expect(anulado.voidReason).toBe('Se cargó dos veces')
    expect(anulado.voidedAt).not.toBeNull()
    expect(a.json.summary.expectedCash).toBe(esperadoAntes.minus(2000).toFixed())
    expect(a.json.summary.movementsIn).toBe('0')
    expect((await admin.req('POST', `/pos/caja/movimiento/${mov.id}/anular`, { reason: 'x' })).status).toBe(409)
    expect((await admin.req('POST', '/pos/caja/movimiento/mov_no_existe/anular', { reason: 'x' })).status).toBe(404)
  })

  it('movimientos de caja y cierre con arqueo', async () => {
    expect((await mostrador.req('POST', '/pos/caja/movimiento', { kind: 'out', amount: '1000', reason: 'Pago a proveedor' })).status).toBe(200)
    const caja = (await mostrador.req<CashSession>('GET', '/pos/caja')).json
    // Fondo 5000 + efectivo 6500 − egreso 1000 = 10500 (la venta anulada no cuenta).
    expect(caja.summary.expectedCash).toBe('10500')
    expect(caja.summary.byMethod).toEqual({ cash: '6500', transfer: '13500', card: '5000' })
    expect(caja.summary.salesCount).toBe(2)
    expect(caja.summary.voidedCount).toBe(1)
    expect(caja.summary.profit).toBeUndefined()

    const cerrada = (await mostrador.req<CashSession>('POST', '/pos/caja/cerrar', { countedCash: '10400', note: '' })).json
    expect(cerrada.status).toBe('closed')
    expect(cerrada.difference).toBe('-100')
    expect((await mostrador.req('GET', '/pos/caja')).json).toBeNull()
    // Con la caja cerrada, sus movimientos ya no se anulan.
    const egreso = cerrada.movements.find((m) => m.reason === 'Pago a proveedor')!
    expect((await admin.req('POST', `/pos/caja/movimiento/${egreso.id}/anular`, { reason: 'Tarde' })).status).toBe(409)
  })

  it('estadísticas del día solo para admin, sin ventas anuladas', async () => {
    expect((await mostrador.req('GET', `/pos/estadisticas?desde=${hoy()}&hasta=${hoy()}`)).status).toBe(403)
    const s = (await admin.req<Stats>('GET', `/pos/estadisticas?desde=${hoy()}&hasta=${hoy()}`)).json
    expect(s.salesCount).toBe(2)
    expect(s.voidedCount).toBe(1)
    expect(s.total).toBe('25000')
    // Ganancia: 4500 + 9×(1500−1000) = 9000.
    expect(s.profit).toBe('9000')
    expect(s.averageTicket).toBe('12500')
    expect(s.days).toHaveLength(1)
    expect(s.topProducts[0]!.name).toBe('Té en caja')
    const cajas = (await admin.req<CashSession[]>('GET', `/pos/cajas?desde=${hoy()}&hasta=${hoy()}`)).json
    expect(cajas[0]!.summary.profit).toBe('9000')
  })
})

describe('Imágenes', () => {
  it('procesa la foto en dos tamaños webp y rechaza lo que no es imagen', async () => {
    const png = await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#7978C2' } }).png().toBuffer()
    const c = await logueado(PIN_MOSTRADOR)
    const r = await c.req('POST', '/imagenes', { data: `data:image/png;base64,${png.toString('base64')}` })
    expect(r.status).toBe(200)
    const thumb = await c.req('GET', `/imagenes/${r.json.id}/thumb`)
    expect(thumb.headers.get('content-type')).toBe('image/webp')
    expect(thumb.headers.get('cache-control')).toContain('immutable')
    expect((await sharp(Buffer.from(thumb.raw)).metadata()).width).toBe(320)
    const full = await c.req('GET', `/imagenes/${r.json.id}/full`)
    expect((await sharp(Buffer.from(full.raw)).metadata()).width).toBe(800)
    const malo = await c.req('POST', '/imagenes', { data: Buffer.from('<script>alert(1)</script>').toString('base64') })
    expect(malo.status).toBe(400)
    expect((await cliente().req('GET', `/imagenes/${r.json.id}/thumb`)).status).toBe(401)
  })
})
