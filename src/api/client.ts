import { ServiceError } from '@/services/store'

/** Eventos globales para que la interfaz reaccione a una sesión vencida o a un permiso faltante. */
export const AUTH_EXPIRED_EVENT = 'almasana:auth-expired'
export const ADMIN_REQUIRED_EVENT = 'almasana:admin-required'

export class NetworkError extends Error {
  constructor() {
    super('No hay conexión con el servidor. Revisá internet e intentá de nuevo.')
    this.name = 'NetworkError'
  }
}

/** Llama a la API del propio sitio con la cookie de sesión. Los errores 4xx llegan como ServiceError con el mensaje del servidor. */
export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new NetworkError()
  }
  const text = await res.text()
  let json: unknown = null
  try {
    json = text ? (JSON.parse(text) as unknown) : null
  } catch {
    // Respuesta que no es JSON: típicamente una página de error del proxy mientras la app se reinicia.
    if (res.ok) throw new ServiceError('El servidor respondió algo inesperado. Recargá la página.')
    throw new ServiceError(
      res.status >= 500 ? 'El servidor no está disponible en este momento. Probá de nuevo en unos segundos.' : 'No se pudo completar la acción.',
    )
  }
  if (res.ok) return json as T

  const message = (json as { error?: string } | null)?.error ?? 'Ocurrió un error en el servidor. Intentá de nuevo.'
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
  if (res.status === 403) window.dispatchEvent(new Event(ADMIN_REQUIRED_EVENT))
  if (res.status === 404) throw new ServiceError(message, 'NOT_FOUND')
  if (res.status === 409) throw new ServiceError(message, 'DUPLICATE')
  throw new ServiceError(message)
}
