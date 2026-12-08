import { hash, verify } from '@node-rs/argon2'
import { createHash, randomBytes } from 'node:crypto'
import { and, eq, gt, lt, ne } from 'drizzle-orm'
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Db } from './db/cliente'
import { pinesAcceso, sesiones } from './db/esquema'

export type Rol = 'counter' | 'admin'

export const COOKIE = 'almasana_sesion'
/** La sesión del dispositivo dura 30 días desde el último uso. */
const DURACION_SESION_MS = 30 * 24 * 60 * 60 * 1000
/** El modo administración se cierra solo tras 30 minutos sin uso. */
const DURACION_ADMIN_MS = 30 * 60 * 1000

// argon2id con parámetros recomendados por OWASP (19 MiB, 2 iteraciones).
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 }

export const hashPin = (pin: string) => hash(pin, ARGON)
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex')

export type Vars = { Variables: { rol: Rol; tokenHash: string } }

// ───────────── Límite de intentos ─────────────

/**
 * Un PIN de 4 a 8 números se adivina por fuerza bruta si no hay freno.
 * Por IP: 5 fallos seguidos bloquean 5 minutos y cada bloqueo nuevo duplica el tiempo (tope 2 h).
 * General: más de 30 fallos en 10 minutos (de cualquier IP) bloquean el ingreso 10 minutos.
 */
export class LimiteIntentos {
  private porIp = new Map<string, { fallos: number; bloqueos: number; hasta: number }>()
  private generales: number[] = []
  private bloqueoGeneralHasta = 0

  constructor(private readonly ahora: () => number = Date.now) {}

  /** Segundos de espera si está bloqueado, o 0. */
  espera(ip: string): number {
    const t = this.ahora()
    const general = this.bloqueoGeneralHasta - t
    const propio = (this.porIp.get(ip)?.hasta ?? 0) - t
    return Math.max(0, Math.ceil(Math.max(general, propio) / 1000))
  }

  fallo(ip: string) {
    const t = this.ahora()
    const e = this.porIp.get(ip) ?? { fallos: 0, bloqueos: 0, hasta: 0 }
    e.fallos++
    if (e.fallos >= 5) {
      e.bloqueos++
      e.fallos = 0
      e.hasta = t + Math.min(5 * 60_000 * 2 ** (e.bloqueos - 1), 2 * 60 * 60_000)
    }
    this.porIp.set(ip, e)
    this.generales = this.generales.filter((x) => x > t - 10 * 60_000)
    this.generales.push(t)
    if (this.generales.length > 30) {
      this.bloqueoGeneralHasta = t + 10 * 60_000
      this.generales = []
    }
    if (this.porIp.size > 10_000) this.porIp.clear()
  }

  exito(ip: string) {
    this.porIp.delete(ip)
  }
}

/** IP real del cliente: Traefik agrega la suya al final de X-Forwarded-For. */
export function ipCliente(c: Context): string {
  const xff = c.req.header('x-forwarded-for')
  if (xff) {
    const partes = xff.split(',').map((s) => s.trim()).filter(Boolean)
    const ultima = partes[partes.length - 1]
    if (ultima) return ultima
  }
  return c.req.header('x-real-ip') ?? 'local'
}

// ───────────── PIN y sesiones ─────────────

export function crearAcceso(db: Db, opciones: { cookieSegura: boolean }) {
  const limite = new LimiteIntentos()

  /** Devuelve el rol del PIN o null. Compara con los dos hashes siempre, para no filtrar por tiempo cuál coincide. */
  async function rolDelPin(pin: string): Promise<Rol | null> {
    const filas = await db.select({ role: pinesAcceso.role, pinHash: pinesAcceso.pinHash }).from(pinesAcceso)
    let encontrado: Rol | null = null
    for (const f of filas) {
      if (await verify(f.pinHash, pin)) encontrado = encontrado === 'admin' ? 'admin' : f.role
    }
    return encontrado
  }

  async function crearSesion(c: Context, rol: Rol) {
    const token = randomBytes(32).toString('base64url')
    const ahora = new Date()
    await db.insert(sesiones).values({
      tokenHash: sha256(token),
      adminUntil: rol === 'admin' ? new Date(ahora.getTime() + DURACION_ADMIN_MS) : null,
      expiresAt: new Date(ahora.getTime() + DURACION_SESION_MS),
      createdAt: ahora,
      lastUsedAt: ahora,
    })
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      secure: opciones.cookieSegura,
      sameSite: 'Strict',
      path: '/',
      maxAge: DURACION_SESION_MS / 1000,
    })
    // Limpieza oportunista de sesiones vencidas.
    await db.delete(sesiones).where(lt(sesiones.expiresAt, ahora))
  }

  /** Lee la sesión de la cookie, la extiende y deja el rol en el contexto. Sin sesión válida: 401. */
  const requiereSesion: MiddlewareHandler<Vars> = async (c, next) => {
    const token = getCookie(c, COOKIE)
    if (!token) return c.json({ error: 'Ingresá el PIN para continuar.' }, 401)
    const tokenHash = sha256(token)
    const ahora = new Date()
    const [s] = await db
      .select()
      .from(sesiones)
      .where(and(eq(sesiones.tokenHash, tokenHash), gt(sesiones.expiresAt, ahora)))
    if (!s) {
      deleteCookie(c, COOKIE, { path: '/' })
      return c.json({ error: 'La sesión venció. Ingresá el PIN de nuevo.' }, 401)
    }
    const esAdmin = s.adminUntil !== null && s.adminUntil > ahora
    await db
      .update(sesiones)
      .set({
        lastUsedAt: ahora,
        expiresAt: new Date(ahora.getTime() + DURACION_SESION_MS),
        adminUntil: esAdmin ? new Date(ahora.getTime() + DURACION_ADMIN_MS) : null,
      })
      .where(eq(sesiones.tokenHash, tokenHash))
    c.set('rol', esAdmin ? 'admin' : 'counter')
    c.set('tokenHash', tokenHash)
    await next()
  }

  const requiereAdmin: MiddlewareHandler<Vars> = async (c, next) => {
    if (c.get('rol') !== 'admin') return c.json({ error: 'Esta acción necesita el PIN de administración.' }, 403)
    await next()
  }

  /** Intento de PIN con límite. Devuelve el rol o una respuesta de error lista para enviar. */
  async function probarPin(c: Context, pin: unknown): Promise<{ rol: Rol } | { error: string; status: 400 | 401 | 429 }> {
    const ip = ipCliente(c)
    const espera = limite.espera(ip)
    if (espera > 0) {
      const minutos = Math.ceil(espera / 60)
      return { error: `Demasiados intentos. Esperá ${minutos} minuto${minutos === 1 ? '' : 's'} y probá de nuevo.`, status: 429 }
    }
    const rol = typeof pin === 'string' && /^\d{4,8}$/.test(pin) ? await rolDelPin(pin) : null
    if (!rol) {
      limite.fallo(ip)
      const bloqueo = limite.espera(ip)
      // Nunca se registra el PIN: solo el bloqueo, para detectar intentos de adivinarlo.
      if (bloqueo > 0) console.warn(`[acceso] ingreso bloqueado ${Math.ceil(bloqueo / 60)} min tras varios PIN incorrectos (ip ${ip})`)
      return { error: 'PIN incorrecto.', status: 401 }
    }
    limite.exito(ip)
    return { rol }
  }

  async function elevar(tokenHash: string) {
    await db
      .update(sesiones)
      .set({ adminUntil: new Date(Date.now() + DURACION_ADMIN_MS) })
      .where(eq(sesiones.tokenHash, tokenHash))
  }

  async function bajar(tokenHash: string) {
    await db.update(sesiones).set({ adminUntil: null }).where(eq(sesiones.tokenHash, tokenHash))
  }

  async function cerrar(c: Context, tokenHash: string) {
    await db.delete(sesiones).where(eq(sesiones.tokenHash, tokenHash))
    deleteCookie(c, COOKIE, { path: '/' })
  }

  /**
   * Cambia un PIN. Mostrador: se cierran las demás sesiones (todos vuelven a ingresar).
   * Administración: los demás dispositivos pierden el modo administración.
   */
  async function cambiarPin(rol: Rol, pin: string, tokenHashActual: string): Promise<string | null> {
    const otro = await db.select({ pinHash: pinesAcceso.pinHash }).from(pinesAcceso).where(ne(pinesAcceso.role, rol))
    for (const f of otro) {
      if (await verify(f.pinHash, pin)) return 'Ese PIN ya lo usa el otro acceso. Elegí uno distinto.'
    }
    const pinHash = await hashPin(pin)
    await db.transaction(async (tx) => {
      await tx
        .insert(pinesAcceso)
        .values({ role: rol, pinHash, updatedAt: new Date() })
        .onConflictDoUpdate({ target: pinesAcceso.role, set: { pinHash, updatedAt: new Date() } })
      if (rol === 'counter') await tx.delete(sesiones).where(ne(sesiones.tokenHash, tokenHashActual))
      else await tx.update(sesiones).set({ adminUntil: null }).where(ne(sesiones.tokenHash, tokenHashActual))
    })
    return null
  }

  return { requiereSesion, requiereAdmin, probarPin, crearSesion, elevar, bajar, cerrar, cambiarPin, limite }
}

/** Crea los PIN la primera vez, con los valores de las variables de entorno. */
export async function asegurarPines(db: Db, mostrador: string | undefined, admin: string | undefined) {
  const existentes = await db.select({ role: pinesAcceso.role }).from(pinesAcceso)
  const tiene = (r: Rol) => existentes.some((e) => e.role === r)
  for (const [rol, pin, variable] of [
    ['counter', mostrador, 'PIN_MOSTRADOR_INICIAL'],
    ['admin', admin, 'PIN_ADMIN_INICIAL'],
  ] as const) {
    if (tiene(rol)) continue
    if (!pin) throw new Error(`Primera puesta en marcha: falta la variable ${variable} para crear el PIN.`)
    await db.insert(pinesAcceso).values({ role: rol, pinHash: await hashPin(pin), updatedAt: new Date() }).onConflictDoNothing()
  }
  if (mostrador && admin && mostrador === admin) throw new Error('El PIN de mostrador y el de administración tienen que ser distintos.')
}

/**
 * Recuperar un PIN olvidado: si está la variable PIN_*_RESTABLECER, al arrancar se pisa ese PIN y se
 * cierran todas las sesiones. Se usa una vez desde el panel del servidor y después se borra la variable.
 */
export async function restablecerPines(db: Db, mostrador: string | undefined, admin: string | undefined): Promise<Rol[]> {
  const hechos: Rol[] = []
  for (const [rol, pin] of [
    ['counter', mostrador],
    ['admin', admin],
  ] as const) {
    if (!pin) continue
    const [otro] = await db.select({ pinHash: pinesAcceso.pinHash }).from(pinesAcceso).where(eq(pinesAcceso.role, rol === 'admin' ? 'counter' : 'admin'))
    if (otro && (await verify(otro.pinHash, pin))) throw new Error('El PIN a restablecer no puede ser igual al del otro rol.')
    const pinHash = await hashPin(pin)
    await db
      .insert(pinesAcceso)
      .values({ role: rol, pinHash, updatedAt: new Date() })
      .onConflictDoUpdate({ target: pinesAcceso.role, set: { pinHash, updatedAt: new Date() } })
    hechos.push(rol)
  }
  if (hechos.length) await db.delete(sesiones).where(ne(sesiones.tokenHash, ''))
  return hechos
}
