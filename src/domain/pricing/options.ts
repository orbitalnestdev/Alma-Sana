import type { CommercialOption, ID, IvaCondition, OptionGroup, Presentation } from '@/types'
import { Dec, formatPercent, parsePercentInput } from './money'

export const GROUP_LABELS: Record<OptionGroup, { singular: string; plural: string }> = {
  profit: { singular: 'ganancia', plural: 'Ganancias' },
  discount: { singular: 'descuento', plural: 'Descuentos' },
  tax: { singular: 'alícuota de IVA', plural: 'Impuestos e IVA' },
  freight: { singular: 'flete', plural: 'Fletes' },
}

export const IVA_CONDITION_LABELS: Record<IvaCondition, string> = {
  included: 'IVA incluido en el costo',
  add: 'IVA agregado',
  exempt: 'No lleva IVA',
}

// ───────────── Porcentaje escrito a mano en la calculadora ─────────────

const CUSTOM_PREFIX = 'custom:'
/** Tope de cada porcentaje, en Administración y al escribirlo en la calculadora. */
export const PERCENT_LIMITS: Record<OptionGroup, number> = {
  discount: 100,
  tax: 100,
  freight: 100,
  profit: 1000,
}

/** Id de una opción que no está en la lista: lleva adentro el texto que se escribió ("custom:12,5"). */
export const customOptionId = (text: string) => `${CUSTOM_PREFIX}${text}`
export const isCustomOption = (id: string) => id.startsWith(CUSTOM_PREFIX)
export const customOptionText = (id: string) => (isCustomOption(id) ? id.slice(CUSTOM_PREFIX.length) : '')

/** Interpreta el porcentaje escrito a mano: sirve para ese cálculo y no se guarda como opción. */
export function parseCustomOption(id: string, group: OptionGroup, typeId: ID): { ok: true; option: CommercialOption } | { ok: false; error: string } {
  const label = GROUP_LABELS[group].singular
  const text = customOptionText(id)
  if (text.trim() === '') return { ok: false, error: `Escribí el porcentaje de ${group === 'tax' ? 'IVA' : label}.` }
  const r = parsePercentInput(text)
  if (!r.ok) return { ok: false, error: r.error }
  if (new Dec(r.value).greaterThan(PERCENT_LIMITS[group])) return { ok: false, error: `El porcentaje de ${group === 'tax' ? 'IVA' : label} no puede superar el ${PERCENT_LIMITS[group]}%.` }
  const names: Record<OptionGroup, string> = { profit: 'Ganancia', discount: 'Descuento', tax: 'IVA', freight: 'Flete' }
  return {
    ok: true,
    option: { id, group, name: `${names[group]} ${formatPercent(r.value)}`, percent: r.value, productTypeIds: [typeId], defaultFor: [], active: true, createdAt: '', updatedAt: '' },
  }
}

/** Opciones utilizables: activas y asociadas al tipo de producto. */
export function availableOptions(options: CommercialOption[], group: OptionGroup, typeId: ID): CommercialOption[] {
  return options
    .filter((o) => o.group === group && o.active && o.productTypeIds.includes(typeId))
    .sort((a, b) => new Dec(a.percent).comparedTo(new Dec(b.percent)))
}

export function defaultOption(list: CommercialOption[], typeId: ID): CommercialOption | null {
  return list.find((o) => o.defaultFor.includes(typeId)) ?? (list.length === 1 ? (list[0] ?? null) : null)
}

const isPositive = (o: CommercialOption) => new Dec(o.percent).greaterThan(0)

export interface ResolvedOptions {
  /** Descuentos con porcentaje mayor a cero (los que se ofrecen al responder "Sí"). */
  discounts: CommercialOption[]
  taxes: CommercialOption[]
  /** Fletes con porcentaje mayor a cero. */
  freights: CommercialOption[]
  profits: CommercialOption[]
  presentations: Presentation[]
}

export function resolveOptions(options: CommercialOption[], presentations: Presentation[], typeId: ID): ResolvedOptions {
  return {
    discounts: availableOptions(options, 'discount', typeId).filter(isPositive),
    taxes: availableOptions(options, 'tax', typeId),
    freights: availableOptions(options, 'freight', typeId).filter(isPositive),
    profits: availableOptions(options, 'profit', typeId),
    presentations: presentations
      .filter((p) => p.active && p.productTypeId === typeId)
      .sort((a, b) => presentationGrams(a).comparedTo(presentationGrams(b))),
  }
}

function presentationGrams(p: Presentation) {
  return p.unit === 'kg' ? new Dec(p.quantity).times(1000) : new Dec(p.quantity)
}

export interface CommercialSelection {
  hasDiscount: 'yes' | 'no'
  discountOptionId: string
  ivaCondition: IvaCondition
  taxOptionId: string
  hasFreight: 'yes' | 'no'
  freightOptionId: string
  profitOptionId: string
}

/**
 * Selección inicial válida para un tipo de producto: respeta los predeterminados de
 * administración y, si hay una sola opción, la elige sola.
 */
export function defaultSelection(options: CommercialOption[], typeId: ID): CommercialSelection {
  const allDiscounts = availableOptions(options, 'discount', typeId)
  const allFreights = availableOptions(options, 'freight', typeId)
  const resolved = resolveOptions(options, [], typeId)

  const discountDefault = allDiscounts.find((o) => o.defaultFor.includes(typeId))
  const freightDefault = allFreights.find((o) => o.defaultFor.includes(typeId))
  const discountOn = discountDefault !== undefined && isPositive(discountDefault)
  const freightOn = freightDefault !== undefined && isPositive(freightDefault)

  return {
    hasDiscount: discountOn ? 'yes' : 'no',
    discountOptionId: discountOn ? discountDefault.id : (singleId(resolved.discounts) ?? ''),
    ivaCondition: 'add',
    taxOptionId: defaultOption(resolved.taxes, typeId)?.id ?? '',
    hasFreight: freightOn ? 'yes' : 'no',
    freightOptionId: freightOn ? freightDefault.id : (singleId(resolved.freights) ?? ''),
    profitOptionId: defaultOption(resolved.profits, typeId)?.id ?? '',
  }
}

function singleId(list: CommercialOption[]): string | null {
  return list.length === 1 ? (list[0]?.id ?? null) : null
}

/**
 * Corrige una selección cuando cambió la configuración: las opciones que ya no están
 * disponibles se reemplazan por el predeterminado válido. Devuelve los campos corregidos.
 */
export function reconcileSelection(
  current: CommercialSelection,
  options: CommercialOption[],
  typeId: ID,
): Partial<CommercialSelection> {
  const resolved = resolveOptions(options, [], typeId)
  const fallback = defaultSelection(options, typeId)
  const patch: Partial<CommercialSelection> = {}
  const has = (list: CommercialOption[], id: string) => isCustomOption(id) || list.some((o) => o.id === id)

  if (current.discountOptionId && !has(resolved.discounts, current.discountOptionId)) {
    patch.discountOptionId = fallback.hasDiscount === 'yes' ? fallback.discountOptionId : (singleId(resolved.discounts) ?? '')
  } else if (!current.discountOptionId && current.hasDiscount === 'yes') {
    const auto = singleId(resolved.discounts)
    if (auto) patch.discountOptionId = auto
  }
  if (current.taxOptionId && !has(resolved.taxes, current.taxOptionId)) patch.taxOptionId = fallback.taxOptionId
  else if (!current.taxOptionId && fallback.taxOptionId) patch.taxOptionId = fallback.taxOptionId
  if (current.freightOptionId && !has(resolved.freights, current.freightOptionId)) {
    patch.freightOptionId = fallback.hasFreight === 'yes' ? fallback.freightOptionId : (singleId(resolved.freights) ?? '')
  } else if (!current.freightOptionId && current.hasFreight === 'yes') {
    const auto = singleId(resolved.freights)
    if (auto) patch.freightOptionId = auto
  }
  if (current.profitOptionId && !has(resolved.profits, current.profitOptionId)) patch.profitOptionId = fallback.profitOptionId
  else if (!current.profitOptionId && fallback.profitOptionId) patch.profitOptionId = fallback.profitOptionId
  return patch
}
