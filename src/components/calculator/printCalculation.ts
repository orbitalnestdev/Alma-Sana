import { formatMoney, formatPercent } from '@/domain/pricing/money'
import { IVA_CONDITION_LABELS } from '@/domain/pricing/options'
import type { CalculationRecord, Settings } from '@/types'
import { escapeHtml, formatDateTime } from '@/utils/browser'

/** HTML imprimible de un cálculo (calculadora o historial). */
export function calculationPrintHtml(r: CalculationRecord, settings: Settings): string {
  const m = (v: string) => formatMoney(v, settings.decimals, settings.currency)
  const e = escapeHtml
  const ivaRow =
    r.ivaCondition === 'add'
      ? `<tr><td>IVA (${formatPercent(r.ivaPercent)})</td><td class="num">+ ${m(r.intermediate.ivaAmount)}</td></tr>`
      : `<tr><td>${e(IVA_CONDITION_LABELS[r.ivaCondition])}</td><td class="num">${m('0')}</td></tr>`

  const presentations = r.presentations
    .map(
      (p) =>
        `<tr><td>${e(p.name)}</td><td class="num">${m(p.price)}</td>${
          r.roundedPrice !== null ? `<td class="num">${p.roundedPrice ? m(p.roundedPrice) : ''}</td>` : ''
        }</tr>`,
    )
    .join('')

  return `
  <h1>${e(r.productName)}</h1>
  <div class="muted">${e(settings.businessName)} · ${e(r.productTypeName)} · ${formatDateTime(r.createdAt)}</div>
  <div class="price">${m(r.finalPrice)}</div>
  <div class="muted">Precio de venta por ${r.mode === 'weight' ? 'kilogramo' : 'unidad'}${
    r.roundedPrice ? ` · Precio comercial: <strong>${m(r.roundedPrice)}</strong>` : ''
  }</div>
  ${
    r.quantity && r.quantityTotal
      ? `<div class="box">Total por ${r.quantity} ${r.quantity === 1 ? 'unidad' : 'unidades'}: <strong>${m(r.quantityTotal)}</strong></div>`
      : ''
  }
  ${
    presentations
      ? `<table><thead><tr><th>Presentación</th><th class="num">Precio</th>${
          r.roundedPrice !== null ? '<th class="num">Comercial</th>' : ''
        }</tr></thead><tbody>${presentations}</tbody></table>`
      : ''
  }
  <table>
    <thead><tr><th>Desglose</th><th class="num">Importe</th></tr></thead>
    <tbody>
      <tr><td>Precio de costo original</td><td class="num">${m(r.cost)}</td></tr>
      <tr><td>Descuento (${formatPercent(r.discountPercent)})</td><td class="num">− ${m(r.intermediate.discountAmount)}</td></tr>
      <tr><td>Costo con descuento</td><td class="num">${m(r.intermediate.costAfterDiscount)}</td></tr>
      ${ivaRow}
      <tr><td>Costo con IVA</td><td class="num">${m(r.intermediate.costWithIva)}</td></tr>
      <tr><td>Flete (${formatPercent(r.freightPercent)})</td><td class="num">+ ${m(r.intermediate.freightAmount)}</td></tr>
      <tr><td><strong>Costo total acumulado</strong></td><td class="num"><strong>${m(r.intermediate.accumulatedCost)}</strong></td></tr>
      <tr><td>Ganancia (${formatPercent(r.profitPercent)})</td><td class="num">+ ${m(r.intermediate.profitAmount)}</td></tr>
      <tr class="total"><td>Precio final</td><td class="num">${m(r.finalPrice)}</td></tr>
    </tbody>
  </table>`
}
