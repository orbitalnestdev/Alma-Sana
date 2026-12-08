import { Dec, formatNumber, parseMoneyInput } from '@/domain/pricing/money'
import type { PaymentMethod, Sale, SaleItem } from '@/types/pos'

export const TZ = 'America/Argentina/Buenos_Aires'
export const METHODS: PaymentMethod[] = ['cash', 'transfer', 'card']

const timeFmt = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
const dateTimeFmt = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
const longDateFmt = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' })

/** "14:32" en hora de Argentina. */
export const horaAR = (iso: string) => timeFmt.format(new Date(iso))
/** "08/12 14:32" en hora de Argentina. */
export const fechaHoraAR = (iso: string) => dateTimeFmt.format(new Date(iso)).replace(',', '')
/** "martes 8 de diciembre". */
export const fechaLargaAR = (iso: string) => longDateFmt.format(new Date(iso))

/** "Té verde, Yerba +2". */
export function resumenProductos(items: SaleItem[], visibles = 2): string {
  if (items.length === 0) return 'Sin productos'
  const nombres = items.slice(0, visibles).map((i) => i.name)
  const resto = items.length - visibles
  return resto > 0 ? `${nombres.join(', ')} +${resto}` : nombres.join(', ')
}

/** Cantidad legible: sueltos en kg (o g si es menos de 1 kg), paquetes en unidades. */
export function cantidad(quantity: string, mode: SaleItem['mode']): string {
  const q = new Dec(quantity)
  if (mode === 'unit') return `${formatNumber(q, q.isInteger() ? 0 : 2)} u.`
  if (q.lessThan(1)) return `${formatNumber(q.times(1000), 0)} g`
  return `${formatNumber(q, 3).replace(/,?0+$/, '')} kg`
}

export type AmountResult = { ok: true; value: string } | { ok: false; error: string }

/** Lee un importe argentino ("1.234,50") y lo deja listo para la API (punto decimal, hasta 2 decimales). */
export function leerImporte(raw: string, { allowZero = true, vacio = 'Ingresá el importe.' } = {}): AmountResult {
  if (raw.trim() === '') return { ok: false, error: vacio }
  const r = parseMoneyInput(raw)
  if (!r.ok) return { ok: false, error: r.error.replace('El precio', 'El importe').replace('Ingresá el precio de costo.', vacio) }
  const d = new Dec(r.value)
  if (d.decimalPlaces() > 2) return { ok: false, error: 'Usá como máximo 2 decimales.' }
  if (!allowZero && d.isZero()) return { ok: false, error: 'El importe tiene que ser mayor a cero.' }
  if (d.greaterThanOrEqualTo('1e12')) return { ok: false, error: 'El importe es demasiado grande.' }
  return { ok: true, value: d.toFixed(2) }
}

/** Margen sobre lo vendido, en %, con un decimal ("23,4%"). null si no hubo ventas. */
export function margen(profit: string | undefined, total: string): string | null {
  if (profit === undefined) return null
  const t = new Dec(total)
  if (t.isZero()) return null
  return `${formatNumber(new Dec(profit).div(t).times(100), 1).replace('-', '−')}%`
}

export const esHoyAR = (iso: string, hoy: string) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso)) === hoy

/** Ventas válidas (no anuladas). */
export const completas = (sales: Sale[]) => sales.filter((s) => s.status === 'completed')

/** Importe con signo legible: "−$1.500,00" en lugar de "$-1.500,00" (ganancias negativas). */
export function conSigno(money: (v: string) => string, value: string): string {
  const d = new Dec(value)
  return d.isNegative() && !d.isZero() ? `−${money(d.abs().toFixed())}` : money(value)
}
