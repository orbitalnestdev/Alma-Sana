import { serve } from '@hono/node-server'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { asegurarPines, restablecerPines } from './acceso'
import { crearApp } from './app'
import { crearDb, migrar } from './db/cliente'
import { sembrarSiHaceFalta } from './datos'
import { cookieSegura, readEnv } from './env'

const aqui = dirname(fileURLToPath(import.meta.url))

async function main() {
  const env = readEnv()
  const { db, pool } = crearDb(env.DATABASE_URL)

  // En producción las migraciones viajan junto al servidor compilado.
  const carpetaMigraciones = env.NODE_ENV === 'production' ? join(aqui, 'migraciones') : join(aqui, 'db', 'migraciones')
  await migrar(db, carpetaMigraciones)
  if (await sembrarSiHaceFalta(db)) console.log('[inicio] datos comerciales iniciales cargados')
  await asegurarPines(db, env.PIN_MOSTRADOR_INICIAL, env.PIN_ADMIN_INICIAL)
  const restablecidos = await restablecerPines(db, env.PIN_MOSTRADOR_RESTABLECER, env.PIN_ADMIN_RESTABLECER)
  if (restablecidos.length) {
    console.warn(`[inicio] PIN restablecido (${restablecidos.join(', ')}) y sesiones cerradas. Borrá la variable PIN_*_RESTABLECER para que no se vuelva a aplicar.`)
  }

  if (!cookieSegura(env) && env.NODE_ENV === 'production') console.warn('[inicio] ATENCIÓN: cookie sin Secure (COOKIE_SEGURA=false). Usalo solo en pruebas por http.')
  const { app } = crearApp({
    db,
    cookieSegura: cookieSegura(env),
    soporteWhatsapp: env.SOPORTE_WHATSAPP,
    staticDir: env.NODE_ENV === 'production' ? env.STATIC_DIR : undefined,
  })

  const server = serve({ fetch: app.fetch, port: env.PORT, hostname: '0.0.0.0' }, (info) => {
    console.log(`[inicio] Alma Sana escuchando en el puerto ${info.port}`)
  })

  const cerrar = () => {
    server.close()
    void pool.end().finally(() => process.exit(0))
  }
  process.on('SIGTERM', cerrar)
  process.on('SIGINT', cerrar)
}

main().catch((error: unknown) => {
  console.error('[inicio] no se pudo arrancar:', error instanceof Error ? error.message : error)
  process.exit(1)
})
