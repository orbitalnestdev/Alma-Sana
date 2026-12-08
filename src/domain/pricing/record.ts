import type { CalculationRecord, CommercialOption, IvaCondition, Presentation, ProductType, Settings } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { presentationPrice, priceForUnits, roundCommercial, type PricingBreakdown } from './engine'

export interface RecordContext {
  breakdown: PricingBreakdown
  productType: ProductType
  productId: string | null
  productName: string
  ivaCondition: IvaCondition
  discount: CommercialOption | null
  tax: CommercialOption | null
  freight: CommercialOption | null
  profit: CommercialOption | null
  presentations: Presentation[]
  quantity: number | null
  settings: Settings
}

/** Arma una copia autónoma del cálculo: porcentajes, nombres y resultados quedan congelados. */
export function buildCalculationRecord(ctx: RecordContext): CalculationRecord {
  const b = ctx.breakdown
  const round = (v: PricingBreakdown['finalPrice']) =>
    ctx.settings.rounding.enabled ? roundCommercial(v, ctx.settings.rounding.step, ctx.settings.rounding.mode).toFixed() : null

  const ivaName =
    ctx.ivaCondition === 'add' ? (ctx.tax?.name ?? 'IVA') : ctx.ivaCondition === 'included' ? 'IVA incluido en el costo' : 'No lleva IVA'
  const isUnit = ctx.productType.mode === 'unit'
  const quantity = isUnit && ctx.quantity && ctx.quantity > 0 ? ctx.quantity : null

  return {
    id: newId('calc'),
    createdAt: nowIso(),
    productId: ctx.productId,
    productName: ctx.productName.trim() || 'Sin nombre',
    productTypeId: ctx.productType.id,
    productTypeName: ctx.productType.name,
    mode: ctx.productType.mode,
    cost: b.cost.toFixed(),
    discountPercent: b.discountPercent.toFixed(),
    discountName: ctx.discount?.name ?? 'Sin descuento',
    ivaCondition: ctx.ivaCondition,
    ivaPercent: b.ivaPercent.toFixed(),
    ivaName,
    freightPercent: b.freightPercent.toFixed(),
    freightName: ctx.freight?.name ?? 'Sin flete',
    profitPercent: b.profitPercent.toFixed(),
    profitName: ctx.profit?.name ?? 'Ganancia',
    optionIds: {
      discount: ctx.discount?.id ?? null,
      tax: ctx.ivaCondition === 'add' ? (ctx.tax?.id ?? null) : null,
      freight: ctx.freight?.id ?? null,
      profit: ctx.profit?.id ?? null,
    },
    intermediate: {
      discountAmount: b.discountAmount.toFixed(),
      costAfterDiscount: b.costAfterDiscount.toFixed(),
      ivaAmount: b.ivaAmount.toFixed(),
      costWithIva: b.costWithIva.toFixed(),
      freightAmount: b.freightAmount.toFixed(),
      accumulatedCost: b.accumulatedCost.toFixed(),
      profitAmount: b.profitAmount.toFixed(),
    },
    finalPrice: b.finalPrice.toFixed(),
    roundedPrice: round(b.finalPrice),
    quantity,
    quantityTotal: quantity ? priceForUnits(b.finalPrice, quantity).toFixed() : null,
    presentations: ctx.presentations.flatMap((p) => {
      const price = presentationPrice(b.finalPrice, ctx.productType.mode, p.quantity, p.unit)
      return price ? [{ name: p.name, quantity: p.quantity, unit: p.unit, price: price.toFixed(), roundedPrice: round(price) }] : []
    }),
  }
}
