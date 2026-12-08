import type { CashMovementKind, CashSession, Sale, SaleInput, Stats, StockMovement } from '@/types/pos'
import { api } from './client'

/** Llamadas del punto de venta. Todo se decide en el servidor (precios, stock, totales). */
export const pos = {
  caja: () => api<CashSession | null>('GET', '/pos/caja'),
  abrirCaja: (openingCash: string) => api<CashSession>('POST', '/pos/caja/abrir', { openingCash }),
  movimiento: (kind: CashMovementKind, amount: string, reason: string) => api<CashSession>('POST', '/pos/caja/movimiento', { kind, amount, reason }),
  /** Anula un movimiento de efectivo de la caja abierta (administración). Devuelve la caja actualizada. */
  anularMovimiento: (id: string, reason: string) => api<CashSession>('POST', `/pos/caja/movimiento/${encodeURIComponent(id)}/anular`, { reason }),
  cerrarCaja: (countedCash: string, note: string) => api<CashSession>('POST', '/pos/caja/cerrar', { countedCash, note }),
  /** Cierres anteriores (administración). Fechas AAAA-MM-DD, inclusivas, hora de Argentina. */
  cajas: (desde: string, hasta: string) => api<CashSession[]>('GET', `/pos/cajas?desde=${desde}&hasta=${hasta}`),

  vender: (input: SaleInput) => api<Sale>('POST', '/pos/ventas', input),
  /** Una venta por id. Si nunca se guardó, falla con ServiceError 'NOT_FOUND'. */
  venta: (id: string) => api<Sale>('GET', `/pos/ventas/${encodeURIComponent(id)}`),
  ventas: (desde: string, hasta: string) => api<Sale[]>('GET', `/pos/ventas?desde=${desde}&hasta=${hasta}`),
  ventasDeCaja: (cajaId: string) => api<Sale[]>('GET', `/pos/ventas?cajaId=${encodeURIComponent(cajaId)}`),
  anular: (id: string, reason: string) => api<Sale>('POST', `/pos/ventas/${encodeURIComponent(id)}/anular`, { reason }),

  estadisticas: (desde: string, hasta: string) => api<Stats>('GET', `/pos/estadisticas?desde=${desde}&hasta=${hasta}`),

  /** 'in' suma, 'adjust' fija el valor contado, 'untrack' deja de controlar stock. Cantidades en kg o unidades. */
  moverStock: (productId: string, kind: 'in' | 'adjust' | 'untrack', quantity: string | null, reason: string) =>
    api<{ stock: string | null }>('POST', `/pos/stock/${encodeURIComponent(productId)}`, { kind, quantity, reason }),
  movimientosStock: (productId: string) => api<StockMovement[]>('GET', `/pos/stock/${encodeURIComponent(productId)}`),

  /** Sube una foto (data URL o base64). El servidor la achica a 800 px y 320 px en webp. */
  subirImagen: (data: string) => api<{ id: string }>('POST', '/imagenes', { data }),
}

/** URL de la foto de un producto. `thumb` (320 px, para grillas y listas) o `full` (800 px). */
export const imageUrl = (id: string, size: 'thumb' | 'full' = 'thumb') => `/api/imagenes/${encodeURIComponent(id)}/${size}`

/** Fecha AAAA-MM-DD en hora de Argentina. */
export const fechaAR = (d: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
