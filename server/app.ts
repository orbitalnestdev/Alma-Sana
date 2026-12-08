import { serveStatic } from '@hono/node-server/serve-static'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { compress } from 'hono/compress'
import { secureHeaders } from 'hono/secure-headers'
import { z } from 'zod'
import { crearAcceso, type Vars } from './acceso'
import type { Db } from './db/cliente'
import { mensajeDeBase, rutasDatos } from './datos'
import { PosError, rutasPos } from './pos'
import { rutasRespaldo } from './respaldo'

export interface OpcionesApp {
  db: Db
  cookieSegura: boolean
  /** Carpeta del frontend compilado; sin ella solo se sirve la API (pruebas). */
  staticDir?: string
  /** Número de WhatsApp de soporte (solo dígitos). */
  soporteWhatsapp?: string
}

const pinBody = z.object({ pin: z.string() })
const cambioPinBody = z.object({ role: z.enum(['counter', 'admin']), pin: z.string().regex(/^\d{4,8}$/) })

export function crearApp({ db, cookieSegura, staticDir, soporteWhatsapp }: OpcionesApp) {
  const acceso = crearAcceso(db, { cookieSegura })
  const app = new Hono<Vars>()
  // Comprime JS, CSS, HTML y JSON (el paquete principal pasa de ~650 KB a ~200 KB).
  app.use('*', compress())

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        objectSrc: ["'none'"],
      },
      strictTransportSecurity: cookieSegura ? 'max-age=31536000; includeSubDomains' : false,
      referrerPolicy: 'same-origin',
      permissionsPolicy: { camera: [], microphone: [], geolocation: [] },
    }),
  )

  const api = new Hono<Vars>()
  const limite = bodyLimit({ maxSize: 20 * 1024 * 1024, onError: (c) => c.json({ error: 'El archivo es demasiado grande.' }, 413) })
  // La restauración de una copia completa tiene su propio límite (más alto) en server/respaldo.ts.
  api.use('*', (c, next) => (c.req.path.endsWith('/respaldo/restaurar') ? next() : limite(c, next)))

  // CSRF: además de la cookie SameSite=Strict, los cambios tienen que venir en JSON y desde el mismo sitio.
  api.use('*', async (c, next) => {
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const tipo = c.req.header('content-type')
      const origen = c.req.header('origin')
      const host = c.req.header('x-forwarded-host') ?? c.req.header('host')
      const largo = Number(c.req.header('content-length') ?? '0')
      // Un formulario de otro sitio solo puede mandar text/plain, urlencoded o multipart: se rechaza todo lo que no sea JSON.
      if ((tipo !== undefined || largo > 0) && !(tipo ?? '').startsWith('application/json')) return c.json({ error: 'Pedido inválido.' }, 415)
      if (origen && host && new URL(origen).host !== host) return c.json({ error: 'Pedido inválido.' }, 403)
    }
    c.header('Cache-Control', 'no-store')
    await next()
  })

  api.get('/health', async (c) => c.json({ ok: true }))

  // Estado de la sesión sin error: al abrir la app sin sesión responde { role: null } (no un 401 en la consola).
  api.get('/auth/estado', async (c) => {
    let rol: string | null = null
    await acceso.requiereSesion(c, async () => {
      rol = c.get('rol')
    })
    return c.json({ role: rol })
  })

  api.post('/auth/login', async (c) => {
    const body = pinBody.safeParse(await c.req.json().catch(() => null))
    const r = await acceso.probarPin(c, body.success ? body.data.pin : null)
    if ('error' in r) return c.json({ error: r.error }, r.status)
    await acceso.crearSesion(c, r.rol)
    return c.json({ role: r.rol })
  })

  api.use('/*', async (c, next) => {
    if (c.req.path.endsWith('/auth/login') || c.req.path.endsWith('/auth/estado') || c.req.path.endsWith('/health')) return next()
    return acceso.requiereSesion(c, next)
  })

  api.get('/auth/me', (c) => c.json({ role: c.get('rol') }))

  // Datos de contacto de soporte para el botón de ayuda (no son secretos, pero solo los ve quien entró).
  api.get('/soporte', async (c) => c.json({ whatsapp: soporteWhatsapp ?? null }))

  api.post('/auth/elevate', async (c) => {
    const body = pinBody.safeParse(await c.req.json().catch(() => null))
    const r = await acceso.probarPin(c, body.success ? body.data.pin : null)
    if ('error' in r) return c.json({ error: r.error }, r.status)
    if (r.rol !== 'admin') return c.json({ error: 'Ese es el PIN de mostrador. Ingresá el de administración.' }, 401)
    await acceso.elevar(c.get('tokenHash'))
    return c.json({ role: 'admin' })
  })

  api.post('/auth/drop', async (c) => {
    await acceso.bajar(c.get('tokenHash'))
    return c.json({ role: 'counter' })
  })

  api.post('/auth/logout', async (c) => {
    await acceso.cerrar(c, c.get('tokenHash'))
    return c.json(null)
  })

  api.put('/auth/pins', acceso.requiereAdmin, async (c) => {
    const body = cambioPinBody.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'El PIN tiene que tener entre 4 y 8 números.' }, 400)
    const problema = await acceso.cambiarPin(body.data.role, body.data.pin, c.get('tokenHash'))
    if (problema) return c.json({ error: problema }, 400)
    return c.json(null)
  })

  api.route('/', rutasDatos(db, acceso.requiereAdmin))
  api.route('/', rutasPos(db, acceso.requiereAdmin))
  api.route('/', rutasRespaldo(db, acceso.requiereAdmin))

  api.notFound((c) => c.json({ error: 'No existe.' }, 404))
  api.onError((err, c) => {
    if (err instanceof PosError) return c.json({ error: err.message }, err.status)
    const conocido = mensajeDeBase(err)
    if (conocido) return c.json({ error: conocido.error }, conocido.status)
    console.error(`[api] ${c.req.method} ${c.req.path} falló:`, err instanceof Error ? (err.stack ?? err.message) : err)
    return c.json({ error: 'Ocurrió un error en el servidor. Intentá de nuevo.' }, 500)
  })

  app.route('/api', api)

  if (staticDir) {
    app.use(
      '/assets/*',
      serveStatic({ root: staticDir, onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable') }),
    )
    app.use('*', serveStatic({ root: staticDir }))
    // Aplicación de una sola página: cualquier otra ruta devuelve index.html. Se lee cada vez (pesa ~1 KB)
    // para que, si se recompila la interfaz sin reiniciar, no apunte a archivos que ya no existen.
    app.get('*', async (c) => {
      const indexHtml = await readFile(join(staticDir, 'index.html'), 'utf8')
      c.header('Cache-Control', 'no-cache')
      return c.html(indexHtml)
    })
  }

  return { app, acceso }
}
