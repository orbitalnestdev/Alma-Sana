import EmbeddedPostgres from 'embedded-postgres'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CommercialOption, Product } from '../src/types'
import type { Sale } from '../src/types/pos'
import { asegurarPines, restablecerPines } from './acceso'
import { crearApp } from './app'
import { crearDb, migrar, type Db } from './db/cliente'
import { sembrarSiHaceFalta } from './datos'

const PIN_MOSTRADOR = '2580'
const PIN_ADMIN = '741963'
const PORT = 55493

let pg: EmbeddedPostgres
let dir: string
let db: Db
let pool: { end: () => Promise<void> }
let app: ReturnType<typeof crearApp>['app']
let ipSeq = 0

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'almasana-respaldo-'))
  pg = new EmbeddedPostgres({ databaseDir: dir, user: 'almasana', password: 'prueba', port: PORT, persistent: false, onLog: () => {} })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('almasana_respaldo')
  const conn = crearDb(`postgres://almasana:prueba@localhost:${PORT}/almasana_respaldo`)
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



describe('Copia de seguridad completa y recuperación de PIN', () => {
  let admin: Awaited<ReturnType<typeof logueado>>
  let mostrador: Awaited<ReturnType<typeof logueado>>
  let te: Product

  beforeAll(async () => {
    admin = await logueado(PIN_ADMIN)
    mostrador = await logueado(PIN_MOSTRADOR)
    const opciones = (await admin.req<CommercialOption[]>('GET', '/c/options')).json
    const now = new Date().toISOString()
    const png = await sharp({ create: { width: 40, height: 40, channels: 3, background: '#7978c2' } }).png().toBuffer()
    const img = await admin.req<{ id: string }>('POST', '/imagenes', { data: `data:image/png;base64,${png.toString('base64')}` })
    expect(img.status).toBe(200)
    te = {
      id: 'prd_te', name: 'Té en caja', sku: '', category: '', supplierId: null, productTypeId: 'pt_paquetes', cost: '1000',
      ivaCondition: 'exempt', taxOptionId: null, discountOptionId: null, freightOptionId: null,
      profitOptionId: opciones.find((o) => o.name === 'Ganancia paquetes')!.id, finalPrice: '1500', priceUpdatedAt: now,
      imageId: img.json.id, stock: '10', stockMin: null, active: true, createdAt: now, updatedAt: now,
    }
    expect((await admin.req('PUT', `/c/products/${te.id}`, te)).status).toBe(200)
    expect((await mostrador.req('POST', '/pos/caja/abrir', { openingCash: '1000' })).status).toBe(200)
    const v = await mostrador.req<Sale>('POST', '/pos/ventas', {
      id: 'vta_resp_1', items: [{ productId: te.id, quantity: '2' }], payments: [{ method: 'cash', amount: '3000' }],
      discount: '0', cashReceived: null, note: '',
    })
    expect(v.status).toBe(200)
  })

  it('solo administración descarga o restaura la copia', async () => {
    expect((await mostrador.req('GET', '/respaldo')).status).toBe(403)
    expect((await mostrador.req('POST', '/respaldo/restaurar', {})).status).toBe(403)
  })

  it('la copia trae ventas, cajas, stock y fotos; sin PINs ni sesiones', async () => {
    const r = await admin.req('GET', '/respaldo')
    expect(r.status).toBe(200)
    expect(r.headers.get('content-disposition')).toMatch(/attachment; filename="alma-sana-copia-completa-/)
    const t = r.json.tablas
    expect(t.ventas).toHaveLength(1)
    expect(t.venta_items).toHaveLength(1)
    expect(t.cajas).toHaveLength(1)
    expect(t.movimientos_stock.length).toBeGreaterThan(0)
    expect(t.imagenes[0].thumb.$b64).toBeTruthy()
    expect(t.pines_acceso).toBeUndefined()
    expect(t.sesiones).toBeUndefined()
  })

  it('restaurar vuelve todo como estaba, sigue la numeración y no cierra la sesión', async () => {
    const copia = (await admin.req('GET', '/respaldo')).json
    // Después de la copia: otra venta y el producto cambia.
    expect((await mostrador.req('POST', '/pos/ventas', {
      id: 'vta_resp_2', items: [{ productId: te.id, quantity: '1' }], payments: [{ method: 'cash', amount: '1500' }],
      discount: '0', cashReceived: null, note: '',
    })).status).toBe(200)
    expect((await admin.req('PUT', `/c/products/${te.id}`, { ...te, name: 'Té cambiado' })).status).toBe(200)

    const r = await admin.req('POST', '/respaldo/restaurar', copia)
    expect(r.status).toBe(200)

    const productos = (await admin.req<Product[]>('GET', '/c/products')).json
    const p = productos.find((x) => x.id === te.id)!
    expect(p.name).toBe('Té en caja')
    expect(p.stock).toBe('8')
    const img = await admin.req('GET', `/imagenes/${te.imageId}/thumb`)
    expect(img.status).toBe(200)
    const caja = (await admin.req('GET', '/pos/caja')).json
    expect(caja.summary.salesCount).toBe(1)

    // La numeración de ventas sigue desde la última restaurada.
    const nueva = await mostrador.req<Sale>('POST', '/pos/ventas', {
      id: 'vta_resp_3', items: [{ productId: te.id, quantity: '1' }], payments: [{ method: 'cash', amount: '1500' }],
      discount: '0', cashReceived: null, note: '',
    })
    expect(nueva.status).toBe(200)
    expect(nueva.json.number).toBe(copia.tablas.ventas[0].number + 1)
  })

  it('rechaza un archivo que no es una copia completa, sin tocar nada', async () => {
    const antes = (await admin.req<Product[]>('GET', '/c/products')).json.length
    const r = await admin.req('POST', '/respaldo/restaurar', { app: 'otra', tablas: {} })
    expect(r.status).toBe(400)
    const roto = await admin.req('POST', '/respaldo/restaurar', { app: 'alma-sana', tipo: 'completa', version: 1, tablas: { productos: [{ id: 'x' }] } })
    expect(roto.status).toBe(400)
    expect((await admin.req<Product[]>('GET', '/c/products')).json.length).toBe(antes)
  })

  it('restablecer el PIN de administración cambia el PIN y cierra las sesiones', async () => {
    expect(await restablecerPines(db, undefined, '135790')).toEqual(['admin'])
    expect((await admin.req('GET', '/auth/me')).status).toBe(401)
    const c = cliente()
    expect((await c.req('POST', '/auth/login', { pin: PIN_ADMIN })).status).toBe(401)
    expect((await c.req<{ role: string }>('POST', '/auth/login', { pin: '135790' })).json.role).toBe('admin')
    await expect(restablecerPines(db, undefined, PIN_MOSTRADOR)).rejects.toThrow(/igual al del otro/)
  })
})
