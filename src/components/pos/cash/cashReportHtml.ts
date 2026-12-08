import { Dec } from '@/domain/pricing/money'
import { PAYMENT_METHOD_LABELS, type CashSession } from '@/types/pos'
import { escapeHtml } from '@/utils/browser'
import { conSigno, fechaHoraAR, METHODS } from './cashUtils'

export type Money = (v: Dec | string) => string

/** Texto y tono de la diferencia del arqueo (contado − esperado). */
export function diferenciaInfo(difference: string | null, money: Money): { label: string; tone: 'ok' | 'over' | 'short' | 'none' } {
  if (difference === null) return { label: 'Sin arqueo', tone: 'none' }
  const d = new Dec(difference)
  if (d.isZero()) return { label: 'Cuadra justo', tone: 'ok' }
  if (d.isPositive()) return { label: `Sobran ${money(d)}`, tone: 'over' }
  return { label: `Faltan ${money(d.abs())}`, tone: 'short' }
}

export const diferenciaClase = {
  ok: 'text-brand-dark',
  over: 'text-amber-800',
  short: 'text-red-700',
  none: 'text-muted',
} as const

/** HTML independiente para imprimir el cierre (A4 o ticketera). */
/** `address` (opcional) va debajo del título: la dirección del comercio de Configuración → Datos del comprobante. */
export function cashReportHtml(session: CashSession, businessName: string, money: Money, address = ''): string {
  const s = session.summary
  const dif = diferenciaInfo(session.difference, money)
  const row = (label: string, value: string, cls = '') => `<tr class="${cls}"><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(value)}</td></tr>`
  return `<h1>${escapeHtml(businessName)} · Cierre de caja N.º ${session.number}</h1>
${address.trim() ? `<p class="muted">${escapeHtml(address.trim())}</p>
` : ''}<p class="muted">Apertura ${escapeHtml(fechaHoraAR(session.openedAt))}${session.closedAt ? ` · Cierre ${escapeHtml(fechaHoraAR(session.closedAt))}` : ''}</p>
<p class="price">${escapeHtml(money(s.total))}</p>
<p class="muted">${s.salesCount} ventas${s.voidedCount ? ` · ${s.voidedCount} anuladas` : ''}</p>
<table><thead><tr><th>Medio de pago</th><th class="num">Cobrado</th></tr></thead><tbody>
${METHODS.map((m) => row(PAYMENT_METHOD_LABELS[m], money(s.byMethod[m]))).join('')}
${row('Total', money(s.total), 'total')}
</tbody></table>
<table><thead><tr><th>Efectivo</th><th class="num">Importe</th></tr></thead><tbody>
${row('Fondo inicial', money(session.openingCash))}
${row('Efectivo cobrado', `+ ${money(s.byMethod.cash)}`)}
${row('Ingresos de efectivo', `+ ${money(s.movementsIn)}`)}
${row('Retiros y pagos', `− ${money(s.movementsOut)}`)}
${row('Efectivo esperado', money(s.expectedCash), 'total')}
${session.countedCash !== null ? row('Efectivo contado', money(session.countedCash)) : ''}
${row('Diferencia', dif.label)}
${s.profit !== undefined ? row('Ganancia', conSigno(money, s.profit)) : ''}
</tbody></table>
${session.movements.length ? `<table><thead><tr><th>Movimiento</th><th class="num">Importe</th></tr></thead><tbody>${session.movements.map((m) => row(`${fechaHoraAR(m.createdAt)} · ${m.reason}${m.voidedAt ? ` (ANULADO${m.voidReason ? `: ${m.voidReason}` : ''}, no suma)` : ''}`, `${m.kind === 'in' ? '+' : '−'} ${money(m.amount)}`)).join('')}</tbody></table>` : ''}
${session.note ? `<div class="box"><strong>Nota:</strong> ${escapeHtml(session.note)}</div>` : ''}`
}
