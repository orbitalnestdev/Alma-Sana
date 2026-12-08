import { z } from 'zod'
import { toMoneyInput } from '@/domain/pricing/calculator'
import { formatPercent, parseMoneyInput } from '@/domain/pricing/money'
import { availableOptions, defaultSelection, resolveOptions } from '@/domain/pricing/options'
import type { ProductInput } from '@/services/productService'
import type { AppData, CommercialOption, ID, IvaCondition, Product } from '@/types'
import { toQuantityInput } from './stock'

/** Minúsculas y sin acentos, para buscar "manzanilla" y encontrar "Manzanílla". */
export function normalizeText(s: string): string {
  return s
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

const required = (message: string) => z.string().refine((v) => v.trim().length > 0, message)

export const productEditorSchema = z
  .object({
    name: required('Ingresá el nombre del producto.').refine((v) => v.trim().length <= 120, 'Máximo 120 caracteres.'),
    sku: z.string().max(40, 'Máximo 40 caracteres.'),
    category: z.string().max(60, 'Máximo 60 caracteres.'),
    /** '' = sin proveedor. */
    supplierId: z.string(),
    productTypeId: z.string().min(1, 'Elegí el tipo de producto.'),
    cost: z.string().superRefine((value, ctx) => {
      if (value.trim() === '') {
        ctx.addIssue({ code: 'custom', message: 'Ingresá el precio de costo.' })
        return
      }
      const r = parseMoneyInput(value)
      if (!r.ok) ctx.addIssue({ code: 'custom', message: r.error })
    }),
    ivaCondition: z.enum(['included', 'add', 'exempt']),
    taxOptionId: z.string(),
    /** '' = sin descuento. */
    discountOptionId: z.string(),
    /** '' = sin flete. */
    freightOptionId: z.string(),
    profitOptionId: z.string().min(1, 'Elegí la ganancia.'),
    active: z.boolean(),
    /** Foto ya subida al servidor; null = sin foto. */
    imageId: z.string().nullable(),
    /** Controlar stock. Las cantidades se validan en el formulario porque dependen del tipo (kg o unidades). */
    trackStock: z.boolean(),
    /** Stock inicial (solo al crear, o al empezar a controlar un producto existente). */
    stock: z.string(),
    stockMin: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.ivaCondition === 'add' && !v.taxOptionId) {
      ctx.addIssue({ code: 'custom', path: ['taxOptionId'], message: 'Elegí la alícuota de IVA.' })
    }
  })

export type ProductEditorValues = z.infer<typeof productEditorSchema>

export const IVA_CHOICES: Array<{ value: IvaCondition; label: string; description: string }> = [
  { value: 'included', label: 'Ya incluye IVA', description: 'No se vuelve a sumar.' },
  { value: 'add', label: 'Hay que agregarlo', description: 'Se suma después del descuento.' },
  { value: 'exempt', label: 'No lleva IVA', description: 'Producto sin IVA.' },
]

/** Listas de opciones utilizables para un tipo (activas y asociadas al tipo). */
export function optionListsFor(options: CommercialOption[], typeId: ID) {
  const resolved = resolveOptions(options, [], typeId)
  return {
    discounts: resolved.discounts,
    taxes: resolved.taxes,
    freights: resolved.freights,
    profits: availableOptions(options, 'profit', typeId),
  }
}

/** "21% · IVA general" o solo "21%" si el nombre no agrega nada. */
export function optionLabel(o: CommercialOption): string {
  const pct = formatPercent(o.percent)
  const showName = !o.name.replace(/\s/g, '').includes(pct.replace(/\s/g, ''))
  return showName ? `${pct} · ${o.name}` : pct
}

/** Opciones comerciales por defecto para un tipo, conservando la condición de IVA elegida. */
export function commercialDefaults(data: Pick<AppData, 'options'>, typeId: ID) {
  const sel = defaultSelection(data.options, typeId)
  return {
    discountOptionId: sel.hasDiscount === 'yes' ? sel.discountOptionId : '',
    taxOptionId: sel.taxOptionId,
    freightOptionId: sel.hasFreight === 'yes' ? sel.freightOptionId : '',
    profitOptionId: sel.profitOptionId,
  }
}

export function firstActiveTypeId(data: AppData): string {
  const active = data.productTypes.filter((t) => t.active)
  return active.find((t) => t.id === data.settings.defaultProductTypeId)?.id ?? active[0]?.id ?? ''
}

export function blankProductValues(data: AppData, supplierId = ''): ProductEditorValues {
  const typeId = firstActiveTypeId(data)
  return {
    name: '',
    sku: '',
    category: '',
    supplierId,
    productTypeId: typeId,
    cost: '',
    ivaCondition: 'add',
    ...(typeId ? commercialDefaults(data, typeId) : { discountOptionId: '', taxOptionId: '', freightOptionId: '', profitOptionId: '' }),
    active: true,
    imageId: null,
    trackStock: false,
    stock: '',
    stockMin: '',
  }
}

/**
 * Valores del formulario a partir de un producto guardado. Si alguna condición ya no está
 * habilitada, se reemplaza por el valor por defecto y se avisa con `adjusted`.
 */
export function productToValues(product: Product, data: AppData): { values: ProductEditorValues; adjusted: string[] } {
  const lists = optionListsFor(data.options, product.productTypeId)
  const defaults = commercialDefaults(data, product.productTypeId)
  const adjusted: string[] = []
  const has = (list: CommercialOption[], id: string | null) => id !== null && list.some((o) => o.id === id)
  const isZero = (id: string | null) => {
    const o = id ? data.options.find((x) => x.id === id) : undefined
    return o !== undefined && o.active && Number(o.percent) === 0
  }

  let discountOptionId = ''
  if (product.discountOptionId && !isZero(product.discountOptionId)) {
    if (has(lists.discounts, product.discountOptionId)) discountOptionId = product.discountOptionId
    else {
      discountOptionId = defaults.discountOptionId
      adjusted.push('descuento')
    }
  }
  let freightOptionId = ''
  if (product.freightOptionId && !isZero(product.freightOptionId)) {
    if (has(lists.freights, product.freightOptionId)) freightOptionId = product.freightOptionId
    else {
      freightOptionId = defaults.freightOptionId
      adjusted.push('flete')
    }
  }
  let taxOptionId = defaults.taxOptionId
  if (product.ivaCondition === 'add') {
    if (has(lists.taxes, product.taxOptionId)) taxOptionId = product.taxOptionId ?? ''
    else adjusted.push('alícuota de IVA')
  }
  let profitOptionId = defaults.profitOptionId
  if (has(lists.profits, product.profitOptionId)) profitOptionId = product.profitOptionId ?? ''
  else adjusted.push('ganancia')

  return {
    values: {
      name: product.name,
      sku: product.sku,
      category: product.category,
      supplierId: product.supplierId ?? '',
      productTypeId: product.productTypeId,
      cost: toMoneyInput(product.cost),
      ivaCondition: product.ivaCondition,
      taxOptionId,
      discountOptionId,
      freightOptionId,
      profitOptionId,
      active: product.active,
      imageId: product.imageId,
      trackStock: product.stock !== null,
      stock: toQuantityInput(product.stock),
      stockMin: toQuantityInput(product.stockMin),
    },
    adjusted,
  }
}

export function valuesToInput(values: ProductEditorValues, id?: ID): ProductInput {
  return {
    id,
    name: values.name,
    sku: values.sku,
    category: values.category,
    supplierId: values.supplierId || null,
    productTypeId: values.productTypeId,
    cost: values.cost,
    ivaCondition: values.ivaCondition,
    taxOptionId: values.ivaCondition === 'add' ? values.taxOptionId || null : null,
    discountOptionId: values.discountOptionId || null,
    freightOptionId: values.freightOptionId || null,
    profitOptionId: values.profitOptionId || null,
    imageId: values.imageId,
    // El stock inicial solo se manda al crear: después lo cambian las ventas y los movimientos de stock.
    stock: !id && values.trackStock ? values.stock.trim() || null : null,
    stockMin: values.trackStock ? values.stockMin.trim() || null : null,
    active: values.active,
  }
}

/** Producto provisorio para calcular la vista previa con el mismo motor que usa el servicio. */
export function draftFromValues(values: ProductEditorValues, base?: Product): Product | null {
  const cost = parseMoneyInput(values.cost)
  if (!cost.ok || !values.productTypeId) return null
  const input = valuesToInput(values, base?.id)
  return {
    id: base?.id ?? 'borrador',
    name: input.name,
    sku: input.sku,
    category: input.category,
    supplierId: input.supplierId,
    productTypeId: input.productTypeId,
    cost: cost.value,
    ivaCondition: input.ivaCondition,
    taxOptionId: input.taxOptionId,
    discountOptionId: input.discountOptionId,
    freightOptionId: input.freightOptionId,
    profitOptionId: input.profitOptionId,
    finalPrice: base?.finalPrice ?? null,
    priceUpdatedAt: base?.priceUpdatedAt ?? null,
    imageId: values.imageId,
    stock: base?.stock ?? null,
    stockMin: base?.stockMin ?? null,
    active: input.active,
    createdAt: base?.createdAt ?? '',
    updatedAt: base?.updatedAt ?? '',
  }
}
