import Decimal from 'decimal.js'
import { Dec } from '@/domain/pricing/money'
import { IVA_CONDITION_LABELS } from '@/domain/pricing/options'
import type { CalculationRecord } from '@/types'
import { toCsv } from '@/utils/browser'

export type DateRange = 'all' | 'today' | '7d' | '30d'

export const DATE_RANGE_LABELS: Record<DateRange, string> = {
  all: 'Todas las fechas',
  today: 'Hoy',
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
}

export interface HistoryFilter {
  query: string
  typeId: string
  range: DateRange
}

function rangeStart(range: DateRange, now: Date): number | null {
  if (range === 'all') return null
  if (range === 'today') {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }
  const days = range === '7d' ? 7 : 30
  return now.getTime() - days * 86_400_000
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es')
    .trim()

/** Más nuevos primero, filtrados por nombre (sin importar tildes), tipo y fecha. */
export function filterHistory(records: CalculationRecord[], filter: HistoryFilter, now = new Date()): CalculationRecord[] {
  const q = normalize(filter.query)
  const start = rangeStart(filter.range, now)
  return records
    .filter((r) => {
      if (filter.typeId && r.productTypeId !== filter.typeId) return false
      if (start !== null && new Date(r.createdAt).getTime() < start) return false
      if (q && !normalize(r.productName).includes(q)) return false
      return true
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

/** Tipos presentes en el historial, con el nombre guardado en el registro más reciente. */
export function historyTypes(records: CalculationRecord[]): Array<{ id: string; name: string }> {
  const map = new Map<string, { name: string; at: string }>()
  for (const r of records) {
    const prev = map.get(r.productTypeId)
    if (!prev || r.createdAt > prev.at) map.set(r.productTypeId, { name: r.productTypeName, at: r.createdAt })
  }
  return [...map.entries()].map(([id, v]) => ({ id, name: v.name })).sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

// ───────────── CSV ─────────────

const pad = (n: number) => String(n).padStart(2, '0')

/** "08/12/2026 14:05": Excel lo reconoce como fecha. */
function csvDate(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Número con coma decimal y sin separador de miles, como lo lee Excel en castellano. */
function csvNumber(value: string | null, decimals?: number): string {
  if (value === null || value === '') return ''
  const d = new Dec(value)
  if (!d.isFinite()) return ''
  const text = decimals === undefined ? d.toFixed() : d.toFixed(decimals, Decimal.ROUND_HALF_UP)
  return text.replace('.', ',')
}

export function historyCsv(records: CalculationRecord[], decimals: number): string {
  const money = (v: string | null) => csvNumber(v, decimals)
  const pct = (v: string) => csvNumber(v)
  const header = [
    'Fecha',
    'Producto',
    'Tipo de producto',
    'Venta por',
    'Costo',
    'Descuento',
    'Descuento %',
    'Monto descuento',
    'Costo con descuento',
    'Condición de IVA',
    'IVA',
    'IVA %',
    'Monto IVA',
    'Costo con IVA',
    'Flete',
    'Flete %',
    'Monto flete',
    'Costo acumulado',
    'Ganancia',
    'Ganancia %',
    'Monto ganancia',
    'Precio final',
    'Precio redondeado',
    'Cantidad',
    'Total por cantidad',
    'Precios por presentación',
  ]
  const rows = records.map((r) => [
    csvDate(r.createdAt),
    r.productName,
    r.productTypeName,
    r.mode === 'weight' ? 'kg' : 'unidad',
    money(r.cost),
    r.discountName,
    pct(r.discountPercent),
    money(r.intermediate.discountAmount),
    money(r.intermediate.costAfterDiscount),
    IVA_CONDITION_LABELS[r.ivaCondition],
    r.ivaCondition === 'add' ? r.ivaName : '',
    pct(r.ivaPercent),
    money(r.intermediate.ivaAmount),
    money(r.intermediate.costWithIva),
    r.freightName,
    pct(r.freightPercent),
    money(r.intermediate.freightAmount),
    money(r.intermediate.accumulatedCost),
    r.profitName,
    pct(r.profitPercent),
    money(r.intermediate.profitAmount),
    money(r.finalPrice),
    money(r.roundedPrice),
    r.quantity === null ? '' : String(r.quantity),
    money(r.quantityTotal),
    r.presentations.map((p) => `${p.name}: ${money(p.price)}${p.roundedPrice ? ` (redondeado ${money(p.roundedPrice)})` : ''}`).join(' | '),
  ])
  return toCsv([header, ...rows])
}

export function csvFilename(now = new Date()): string {
  return `historial-calculos-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`
}
