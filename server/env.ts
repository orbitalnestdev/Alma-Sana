import { z } from 'zod'

const pin = z
  .string()
  .regex(/^\d{4,8}$/, 'El PIN tiene que tener entre 4 y 8 números')
  .optional()

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'Falta DATABASE_URL'),
  /** Solo se usan la primera vez, para crear los PIN. Después se cambian desde la app. */
  PIN_MOSTRADOR_INICIAL: pin,
  PIN_ADMIN_INICIAL: pin,
  /** Carpeta con el frontend compilado. */
  STATIC_DIR: z.string().default('dist'),
  /**
   * Cookie solo por HTTPS. Por defecto sí en producción. Ponelo en "false" solo en un entorno de
   * pruebas servido por http (sin certificado); en producción con dominio y HTTPS dejalo en true.
   */
  COOKIE_SEGURA: z.enum(['true', 'false']).optional(),
})

export type Env = z.infer<typeof schema>

export const cookieSegura = (env: Env) => (env.COOKIE_SEGURA ? env.COOKIE_SEGURA === 'true' : env.NODE_ENV === 'production')

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Configuración inválida: ${detail}`)
  }
  return parsed.data
}
