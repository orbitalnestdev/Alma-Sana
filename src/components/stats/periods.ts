import { fechaAR } from '@/api/pos'

export type PeriodKind = 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth' | 'custom'

export interface Period {
  kind: PeriodKind
  from: string
  to: string
}

export const PERIOD_LABELS: Record<PeriodKind, string> = {
  today: 'Hoy',
  yesterday: 'Ayer',
  week: 'Esta semana',
  month: 'Este mes',
  lastMonth: 'Mes anterior',
  custom: 'Personalizado',
}

export const PERIOD_KINDS = Object.keys(PERIOD_LABELS) as PeriodKind[]

// Las fechas se manejan como texto AAAA-MM-DD; la aritmética se hace en UTC para no depender del huso del equipo.
const toDate = (s: string) => new Date(`${s}T00:00:00Z`)
const toStr = (d: Date) => d.toISOString().slice(0, 10)

export const addDays = (s: string, n: number) => {
  const d = toDate(s)
  d.setUTCDate(d.getUTCDate() + n)
  return toStr(d)
}
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000)
const firstOfMonth = (s: string) => `${s.slice(0, 7)}-01`
const lastOfMonth = (s: string) => {
  const d = toDate(firstOfMonth(s))
  d.setUTCMonth(d.getUTCMonth() + 1)
  d.setUTCDate(0)
  return toStr(d)
}
const prevMonth = (s: string) => addDays(firstOfMonth(s), -1)
export const isValidDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDate(s).getTime()) && toStr(toDate(s)) === s

/** Rango de un período, en hora de Argentina. */
export function rangeFor(kind: Exclude<PeriodKind, 'custom'>, today = fechaAR()): Period {
  switch (kind) {
    case 'today':
      return { kind, from: today, to: today }
    case 'yesterday': {
      const y = addDays(today, -1)
      return { kind, from: y, to: y }
    }
    case 'week': {
      const dow = (toDate(today).getUTCDay() + 6) % 7 // lunes = 0
      return { kind, from: addDays(today, -dow), to: today }
    }
    case 'month':
      return { kind, from: firstOfMonth(today), to: today }
    case 'lastMonth': {
      const p = prevMonth(today)
      return { kind, from: firstOfMonth(p), to: lastOfMonth(p) }
    }
  }
}

/** Período anterior equivalente, para comparar. */
export function previousOf(p: Period): { from: string; to: string; label: string } {
  switch (p.kind) {
    case 'today':
      return { from: addDays(p.from, -1), to: addDays(p.to, -1), label: 'ayer' }
    case 'yesterday':
      return { from: addDays(p.from, -1), to: addDays(p.to, -1), label: 'anteayer' }
    case 'week':
      return { from: addDays(p.from, -7), to: addDays(p.to, -7), label: 'la semana pasada' }
    case 'month': {
      const pm = prevMonth(p.from)
      const from = firstOfMonth(pm)
      const day = Math.min(Number(p.to.slice(8, 10)), Number(lastOfMonth(pm).slice(8, 10)))
      return { from, to: `${pm.slice(0, 8)}${String(day).padStart(2, '0')}`, label: 'el mes pasado' }
    }
    case 'lastMonth': {
      const pm = prevMonth(p.from)
      return { from: firstOfMonth(pm), to: lastOfMonth(pm), label: 'el mes previo' }
    }
    case 'custom': {
      const len = daysBetween(p.from, p.to) + 1
      return { from: addDays(p.from, -len), to: addDays(p.from, -1), label: 'el período anterior' }
    }
  }
}

const dayFmt = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long' })
const dayYearFmt = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const weekdayFmt = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })
const shortFmt = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })

/** "lunes 7 de diciembre" o "Del 1 al 8 de diciembre de 2026". */
export function rangeLabel(from: string, to: string): string {
  if (from === to) return weekdayFmt.format(toDate(from))
  const sameYear = from.slice(0, 4) === to.slice(0, 4)
  const sameMonth = from.slice(0, 7) === to.slice(0, 7)
  if (sameMonth) return `Del ${Number(from.slice(8))} al ${dayYearFmt.format(toDate(to))}`
  return `Del ${sameYear ? dayFmt.format(toDate(from)) : dayYearFmt.format(toDate(from))} al ${dayYearFmt.format(toDate(to))}`
}
/** "lun 7 dic" para el gráfico. */
export const shortDay = (s: string) => shortFmt.format(toDate(s)).replace(/\./g, '')
export const dayNumber = (s: string) => String(Number(s.slice(8, 10)))
export const dayLong = (s: string) => weekdayFmt.format(toDate(s))

const KEY = 'almasana:estadisticas:periodo'

export function loadPeriod(): Period {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<Period>
      if (p.kind === 'custom' && p.from && p.to && isValidDate(p.from) && isValidDate(p.to) && p.from <= p.to) return { kind: 'custom', from: p.from, to: p.to }
      if (p.kind && p.kind !== 'custom' && PERIOD_KINDS.includes(p.kind)) return rangeFor(p.kind)
    }
  } catch {
    /* almacenamiento no disponible */
  }
  return rangeFor('today')
}

export function savePeriod(p: Period) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* sin almacenamiento: no se recuerda, no pasa nada */
  }
}
