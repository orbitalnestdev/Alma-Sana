/**
 * Cobro sin respuesta. Si al cobrar se corta la conexión, no sabemos si el servidor guardó la venta.
 * Se anota el intento (id, total y hora) en sessionStorage para preguntarle al servidor después
 * (al cambiar el ticket o al volver a Vender) y no cobrar dos veces lo mismo.
 */
export interface PendingSale {
  /** Id idempotente que mandó el cliente. */
  id: string
  /** Contenido del ticket (líneas y descuento) con el que se intentó cobrar. */
  key: string
  total: string
  at: string
}

const KEY = 'almasana:venta:pendiente'

export function loadPending(): PendingSale | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const o = JSON.parse(raw) as Record<string, unknown>
    if (typeof o.id !== 'string' || typeof o.key !== 'string' || typeof o.total !== 'string' || typeof o.at !== 'string') return null
    return { id: o.id, key: o.key, total: o.total, at: o.at }
  } catch {
    return null
  }
}

export function savePending(p: PendingSale | null) {
  try {
    if (p) sessionStorage.setItem(KEY, JSON.stringify(p))
    else sessionStorage.removeItem(KEY)
  } catch {
    /* sin almacenamiento: el aviso solo funciona mientras la pantalla siga abierta */
  }
}
