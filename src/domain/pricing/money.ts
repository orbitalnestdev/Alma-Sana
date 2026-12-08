import Decimal from 'decimal.js'

/** Instancia de Decimal con precisión holgada: los valores intermedios nunca se redondean. */
export const Dec = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP })
export type Dec = Decimal

export type ParseResult = { ok: true; value: string } | { ok: false; error: string }

const CURRENCY_SYMBOL: Record<string, string> = { ARS: '$', USD: 'US$', EUR: '€' }

export function currencySymbol(currency: string): string {
  return CURRENCY_SYMBOL[currency] ?? '$'
}

/**
 * Interpreta un importe escrito como en Argentina o con punto decimal:
 * "22.357" → 22357 · "2.198,69" → 2198.69 · "2198.69" → 2198.69 · "$ 1.500" → 1500.
 * Regla: si aparecen los dos separadores, el último es el decimal. Un único punto seguido
 * de exactamente tres dígitos se toma como separador de miles.
 */
export function parseMoneyInput(raw: string): ParseResult {
  const text = raw.replace(/\s/g, '').replace(/^(US\$|\$|€)/, '')
  if (text === '') return { ok: false, error: 'Ingresá el precio de costo.' }
  if (text.startsWith('-')) return { ok: false, error: 'El precio no puede ser negativo.' }
  if (!/^[\d.,]+$/.test(text)) return { ok: false, error: 'Usá solo números, punto o coma.' }

  const lastDot = text.lastIndexOf('.')
  const lastComma = text.lastIndexOf(',')
  let normalized: string

  if (lastDot >= 0 && lastComma >= 0) {
    const decimalSep = lastDot > lastComma ? '.' : ','
    const thousandsSep = decimalSep === '.' ? ',' : '.'
    const [intPart = '', decPart, ...rest] = text.split(decimalSep)
    if (rest.length > 0 || decPart === undefined) return { ok: false, error: 'El formato del número no es válido.' }
    if (decPart.includes(thousandsSep)) return { ok: false, error: 'El formato del número no es válido.' }
    if (!isGroupedInteger(intPart, thousandsSep)) return { ok: false, error: 'Los separadores de miles no son válidos.' }
    normalized = `${intPart.split(thousandsSep).join('')}.${decPart}`
  } else if (lastComma >= 0) {
    const parts = text.split(',')
    if (parts.length === 2) normalized = `${parts[0]}.${parts[1]}`
    else if (isGroupedInteger(text, ',')) normalized = parts.join('')
    else return { ok: false, error: 'El formato del número no es válido.' }
  } else if (lastDot >= 0) {
    const parts = text.split('.')
    if (parts.length > 2) {
      if (!isGroupedInteger(text, '.')) return { ok: false, error: 'Los separadores de miles no son válidos.' }
      normalized = parts.join('')
    } else {
      const [intPart = '', decPart = ''] = parts
      const looksLikeThousands = decPart.length === 3 && /^[1-9]\d{0,2}$/.test(intPart)
      normalized = looksLikeThousands ? `${intPart}${decPart}` : `${intPart}.${decPart}`
    }
  } else {
    normalized = text
  }

  if (normalized.startsWith('.')) normalized = `0${normalized}`
  if (normalized.endsWith('.')) normalized = normalized.slice(0, -1)
  if (!/^\d+(\.\d+)?$/.test(normalized)) return { ok: false, error: 'El formato del número no es válido.' }
  return { ok: true, value: new Dec(normalized).toFixed() }
}

function isGroupedInteger(text: string, sep: string): boolean {
  const groups = text.split(sep)
  if (groups.length === 1) return /^\d+$/.test(text)
  const [first = '', ...others] = groups
  return /^\d{1,3}$/.test(first) && others.every((g) => /^\d{3}$/.test(g))
}

/** Porcentajes: acepta coma o punto como decimal ("10,5" o "10.5"). */
export function parsePercentInput(raw: string): ParseResult {
  const text = raw.replace(/\s|%/g, '').replace(',', '.')
  if (text === '') return { ok: false, error: 'Ingresá un porcentaje.' }
  if (text.startsWith('-')) return { ok: false, error: 'El porcentaje no puede ser negativo.' }
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, error: 'Ingresá un número válido (por ejemplo 10,5).' }
  return { ok: true, value: new Dec(text).toFixed() }
}

/** Formatea con separador de miles "." y decimal ",", sin pasar por coma flotante. */
export function formatNumber(value: Decimal.Value, decimals = 2): string {
  const d = new Dec(value)
  if (!d.isFinite()) return '—'
  const fixed = d.abs().toFixed(decimals, Decimal.ROUND_HALF_UP)
  const [intPart = '0', decPart] = fixed.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const sign = d.isNegative() && !d.isZero() ? '-' : ''
  return `${sign}${grouped}${decPart ? `,${decPart}` : ''}`
}

export function formatMoney(value: Decimal.Value, decimals = 2, currency = 'ARS'): string {
  return `${currencySymbol(currency)}${formatNumber(value, decimals)}`
}

/** "10.5" → "10,5%" · "21" → "21%". */
export function formatPercent(value: Decimal.Value): string {
  const d = new Dec(value)
  return `${d.toFixed().replace('.', ',')}%`
}

/** Texto para inputs editables: "10.5" → "10,5". */
export function toInputDecimal(value: string): string {
  return value.replace('.', ',')
}
