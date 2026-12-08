import EmbeddedPostgres from 'embedded-postgres'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { AppData, Product } from '../src/types'
import { asegurarPines, LimiteIntentos } from './acceso'
import { crearApp } from './app'
import { crearDb, migrar, type Db } from './db/cliente'
import { sembrarSiHaceFalta } from './datos'

const PIN_MOSTRADOR = '2580'
const PIN_ADMIN = '741963'
const PORT = 55491

let pg: EmbeddedPostgres
let dir: string
let db: Db
let pool: { end: () => Promise<void> }
let app: ReturnType<typeof crearApp>['app']
let ipSeq = 0

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'almasana-pg-'))
  pg = new EmbeddedPostgres({ databaseDir: dir, user: 'almasana', password: 'prueba', port: PORT, persistent: false, onLog: () => {} })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('almasana_test')
  const conn = crearDb(`postgres://almasana:prueba@localhost:${PORT}/almasana_test`)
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

/** Cliente de prueba con su propia cookie y su propia IP. */
function cliente() {
  let cookie = ''
  const ip = `10.0.0.${++ipSeq}`
  return {
    async req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
      const res = await app.request(`/api${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
          'x-forwarded-for': ip,
          host: 'localhost',
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const set = res.headers.get('set-cookie')
      if (set) cookie = set.split(';')[0]!
      const text = await res.text()
      return { status: res.status, json: text ? JSON.parse(text) : null, setCookie: set }
    },
  }
}

async function logueado(pin: string) {
  const c = cliente()
  const r = await c.req('POST', '/auth/login', { pin })
  expect(r.status).toBe(200)
  return c
}

describe('Acceso con PIN', () => {
  it('sin sesión no deja leer datos', async () => {
    const r = await cliente().req('GET', '/c/options')
    expect(r.status).toBe(401)
  })

  it('el estado de la sesión responde sin error con o sin sesión', async () => {
    const sin = await cliente().req('GET', '/auth/estado')
    expect(sin.status).toBe(200)
    expect(sin.json).toEqual({ role: null })
    const con = await (await logueado(PIN_MOSTRADOR)).req('GET', '/auth/estado')
    expect(con.json).toEqual({ role: 'counter' })
  })

  it('el WhatsApp de soporte solo se ve con sesión', async () => {
    expect((await cliente().req('GET', '/soporte')).status).toBe(401)
    const r = await (await logueado(PIN_MOSTRADOR)).req('GET', '/soporte')
    expect(r.status).toBe(200)
    expect(r.json).toEqual({ whatsapp: null })
  })

  it('la cookie es HttpOnly y SameSite=Strict', async () => {
    const r = await cliente().req('POST', '/auth/login', { pin: PIN_MOSTRADOR })
    expect(r.setCookie).toMatch(/HttpOnly/i)
    expect(r.setCookie).toMatch(/SameSite=Strict/i)
  })

  it('rechaza un PIN incorrecto sin decir cuál existe', async () => {
    const r = await cliente().req('POST', '/auth/login', { pin: '0000' })
    expect(r.status).toBe(401)
    expect(r.json.error).toBe('PIN incorrecto.')
  })

  it('bloquea tras 5 intentos fallidos desde la misma IP', async () => {
    const c = cliente()
    for (let i = 0; i < 5; i++) expect((await c.req('POST', '/auth/login', { pin: '1111' })).status).toBe(401)
    const r = await c.req('POST', '/auth/login', { pin: PIN_MOSTRADOR })
    expect(r.status).toBe(429)
    expect(r.json.error).toMatch(/Demasiados intentos/)
  })

  it('el PIN de mostrador entra como mostrador y el de admin como admin', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    expect((await m.req('GET', '/auth/me')).json.role).toBe('counter')
    const a = await logueado(PIN_ADMIN)
    expect((await a.req('GET', '/auth/me')).json.role).toBe('admin')
  })
})

describe('Permisos', () => {
  it('el mostrador lee la configuración inicial pero no puede cambiar porcentajes', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    const opciones = (await m.req('GET', '/c/options')).json
    expect(opciones).toHaveLength(9)
    const r = await m.req('PUT', `/c/options/${opciones[0].id}`, { ...opciones[0], percent: '99' })
    expect(r.status).toBe(403)
    expect((await m.req('PUT', '/settings', {})).status).toBe(403)
    expect((await m.req('PUT', '/c/history', [])).status).toBe(403)
  })

  it('pasar a admin pide el PIN de admin, no el de mostrador', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    expect((await m.req('POST', '/auth/elevate', { pin: PIN_MOSTRADOR })).status).toBe(401)
    expect((await m.req('POST', '/auth/elevate', { pin: PIN_ADMIN })).status).toBe(200)
    expect((await m.req('GET', '/auth/me')).json.role).toBe('admin')
    await m.req('POST', '/auth/drop', {})
    expect((await m.req('GET', '/auth/me')).json.role).toBe('counter')
  })

  it('valida lo que entra y no acepta un id distinto al de la ruta', async () => {
    const a = await logueado(PIN_ADMIN)
    const [op] = (await a.req('GET', '/c/options')).json
    expect((await a.req('PUT', `/c/options/${op.id}`, { ...op, percent: '-5' })).status).toBe(400)
    expect((await a.req('PUT', `/c/options/otro`, op)).status).toBe(400)
    expect((await a.req('PUT', `/c/options/${op.id}`, { ...op, rolInventado: 'admin' })).status).toBe(200)
  })
})

describe('Datos', () => {
  it('guarda productos con importes exactos (sin redondear decimales)', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    const tipos = (await m.req('GET', '/c/productTypes')).json
    const opciones = (await m.req('GET', '/c/options')).json
    const now = new Date().toISOString()
    const product: Product = {
      id: 'prd_test1',
      name: 'Té verde',
      sku: '',
      category: '',
      supplierId: null,
      productTypeId: tipos[1].id,
      cost: '2198.69',
      ivaCondition: 'add',
      taxOptionId: opciones.find((o: { name: string }) => o.name === 'IVA 21%').id,
      discountOptionId: null,
      freightOptionId: null,
      profitOptionId: opciones.find((o: { name: string }) => o.name === 'Ganancia paquetes').id,
      finalPrice: '3671.37256261234567',
      priceUpdatedAt: now,
      imageId: null,
      stock: null,
      stockMin: null,
      active: true,
      createdAt: now,
      updatedAt: now,
    }
    expect((await m.req('PUT', `/c/products/${product.id}`, product)).status).toBe(200)
    const [guardado] = (await m.req('GET', '/c/products')).json
    expect(guardado.cost).toBe('2198.69')
    expect(guardado.finalPrice).toBe('3671.37256261234567')
    expect(guardado.priceUpdatedAt).toBe(now)
  })

  it('no deja borrar una opción usada por un producto', async () => {
    const a = await logueado(PIN_ADMIN)
    const [p] = (await a.req('GET', '/c/products')).json
    const r = await a.req('DELETE', `/c/options/${p.profitOptionId}`)
    expect(r.status).toBe(409)
  })

  it('guarda varios productos de una vez: todo o nada', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    const [p] = (await m.req('GET', '/c/products')).json as Product[]
    const malo = { ...p!, id: 'prd_malo', productTypeId: 'pt_no_existe' }
    // Si uno falla, no se guarda ninguno (evita aumentos aplicados a medias).
    expect((await m.req('POST', '/c/products/lote', [{ ...p!, cost: '2418.56' }, malo])).status).toBe(409)
    expect((await m.req('GET', '/c/products')).json[0].cost).toBe('2198.69')
    expect((await m.req('POST', '/c/products/lote', [{ ...p!, cost: '2418.56' }])).status).toBe(200)
    expect((await m.req('GET', '/c/products')).json[0].cost).toBe('2418.56')
    // Las colecciones de administración siguen pidiendo el PIN de admin.
    expect((await m.req('POST', '/c/suppliers/lote', [])).status).toBe(403)
    expect((await m.req('POST', '/c/products/lote', [{ id: 'x' }])).status).toBe(400)
  })

  it('borrar un producto pide el PIN de administración', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    const [p] = (await m.req('GET', '/c/products')).json as Product[]
    expect((await m.req('DELETE', `/c/products/${p!.id}`)).status).toBe(403)
    expect((await m.req('GET', '/c/products')).json).toHaveLength(1)
  })

  it('restaurar una copia reemplaza todo en una sola transacción', async () => {
    const a = await logueado(PIN_ADMIN)
    const leer = async (): Promise<AppData> => ({
      productTypes: (await a.req('GET', '/c/productTypes')).json,
      options: (await a.req('GET', '/c/options')).json,
      presentations: (await a.req('GET', '/c/presentations')).json,
      suppliers: (await a.req('GET', '/c/suppliers')).json,
      products: (await a.req('GET', '/c/products')).json,
      history: (await a.req('GET', '/c/history')).json,
      settings: (await a.req('GET', '/settings')).json,
    })
    const antes = await leer()
    // Copia rota: un producto con un tipo inexistente → no cambia nada.
    const rota = { ...antes, products: [{ ...antes.products[0]!, id: 'prd_x', productTypeId: 'pt_no_existe' }] }
    expect((await a.req('POST', '/restore', rota)).status).toBe(409)
    expect((await leer()).products).toHaveLength(1)
    // Copia buena sin productos.
    expect((await a.req('POST', '/restore', { ...antes, products: [] })).status).toBe(200)
    expect((await leer()).products).toHaveLength(0)
    expect((await leer()).options).toHaveLength(antes.options.length)
  })
})

describe('Protección contra pedidos de otros sitios', () => {
  it('rechaza cambios desde otro origen o sin JSON', async () => {
    const m = await logueado(PIN_MOSTRADOR)
    expect((await m.req('POST', '/auth/logout', {}, { origin: 'https://malicioso.example' })).status).toBe(403)
    const r = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'text/plain', host: 'localhost' }, body: 'pin=2580' })
    expect(r.status).toBe(415)
  })

  it('manda cabeceras de seguridad', async () => {
    const r = await app.request('/api/health')
    expect(r.headers.get('content-security-policy')).toContain("default-src 'self'")
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    expect(r.headers.get('x-frame-options')).toBeTruthy()
  })
})

describe('Cambio de PIN', () => {
  it('cambiar el PIN de mostrador cierra las otras sesiones', async () => {
    const otro = await logueado(PIN_MOSTRADOR)
    const a = await logueado(PIN_ADMIN)
    expect((await a.req('PUT', '/auth/pins', { role: 'counter', pin: PIN_ADMIN })).status).toBe(400)
    expect((await a.req('PUT', '/auth/pins', { role: 'counter', pin: '369258' })).status).toBe(200)
    expect((await otro.req('GET', '/auth/me')).status).toBe(401)
    expect((await a.req('GET', '/auth/me')).status).toBe(200)
    expect((await cliente().req('POST', '/auth/login', { pin: PIN_MOSTRADOR })).status).toBe(401)
    expect((await cliente().req('POST', '/auth/login', { pin: '369258' })).status).toBe(200)
  })
})

describe('Límite de intentos', () => {
  it('duplica el bloqueo y tiene un freno general', () => {
    let t = 0
    const l = new LimiteIntentos(() => t)
    for (let i = 0; i < 5; i++) l.fallo('a')
    expect(l.espera('a')).toBe(300)
    t += 301_000
    expect(l.espera('a')).toBe(0)
    for (let i = 0; i < 5; i++) l.fallo('a')
    expect(l.espera('a')).toBe(600)
    for (let i = 0; i < 31; i++) l.fallo(`ip${i}`)
    expect(l.espera('cualquiera')).toBeGreaterThan(0)
  })
})
