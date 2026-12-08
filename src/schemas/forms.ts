import { z } from 'zod'
import { parseMoneyInput, parsePercentInput } from '@/domain/pricing/money'

/** Esquemas de formularios. Los importes se validan con el mismo intérprete que usa el motor. */

const money = (requiredMessage: string) =>
  z.string().superRefine((value, ctx) => {
    if (value.trim() === '') {
      ctx.addIssue({ code: 'custom', message: requiredMessage })
      return
    }
    const r = parseMoneyInput(value)
    if (!r.ok) ctx.addIssue({ code: 'custom', message: r.error })
  })

const percent = (max: number) =>
  z.string().superRefine((value, ctx) => {
    const r = parsePercentInput(value)
    if (!r.ok) ctx.addIssue({ code: 'custom', message: r.error })
    else if (Number(r.value) > max) ctx.addIssue({ code: 'custom', message: `No puede superar el ${max}%.` })
  })

export const calculatorSchema = z.object({
  productTypeId: z.string().min(1, 'Elegí el tipo de producto.'),
  productId: z.string(),
  productName: z.string().max(120, 'Máximo 120 caracteres.'),
  cost: money('Ingresá el precio de costo.'),
  hasDiscount: z.enum(['yes', 'no']),
  discountOptionId: z.string(),
  ivaCondition: z.enum(['included', 'add', 'exempt']),
  taxOptionId: z.string(),
  hasFreight: z.enum(['yes', 'no']),
  freightOptionId: z.string(),
  profitOptionId: z.string().min(1, 'Elegí la ganancia.'),
})

export type CalculatorForm = z.infer<typeof calculatorSchema>

export const optionFormSchema = (max: number) =>
  z.object({
    name: z.string().trim().min(1, 'Ingresá un nombre descriptivo.').max(60, 'Máximo 60 caracteres.'),
    percent: percent(max),
    productTypeIds: z.array(z.string()).min(1, 'Elegí al menos un tipo de producto.'),
    defaultFor: z.array(z.string()),
    active: z.boolean(),
  })

export type OptionForm = z.infer<ReturnType<typeof optionFormSchema>>

export const productFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Ingresá el nombre del producto.').max(120, 'Máximo 120 caracteres.'),
    sku: z.string().max(40, 'Máximo 40 caracteres.'),
    category: z.string().max(60, 'Máximo 60 caracteres.'),
    supplier: z.string().max(80, 'Máximo 80 caracteres.'),
    productTypeId: z.string().min(1, 'Elegí el tipo de producto.'),
    cost: money('Ingresá el precio de costo.'),
    ivaCondition: z.enum(['included', 'add', 'exempt']),
    taxOptionId: z.string(),
    discountOptionId: z.string(),
    freightOptionId: z.string(),
    profitOptionId: z.string().min(1, 'Elegí la ganancia.'),
    active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.ivaCondition === 'add' && !v.taxOptionId) {
      ctx.addIssue({ code: 'custom', path: ['taxOptionId'], message: 'Elegí la alícuota de IVA.' })
    }
  })

export type ProductForm = z.infer<typeof productFormSchema>

export const productTypeFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresá un nombre.').max(40, 'Máximo 40 caracteres.'),
  description: z.string().max(160, 'Máximo 160 caracteres.'),
  mode: z.enum(['weight', 'unit']),
  icon: z.enum(['leaf', 'package', 'sprout', 'flask', 'coffee', 'droplet', 'box', 'wheat']),
  active: z.boolean(),
  copyFromId: z.string(),
})

export type ProductTypeForm = z.infer<typeof productTypeFormSchema>

export const presentationFormSchema = z.object({
  name: z.string().trim().min(1, 'Ingresá un nombre.').max(40, 'Máximo 40 caracteres.'),
  quantity: z.string().superRefine((value, ctx) => {
    const r = parsePercentInput(value)
    if (!r.ok || Number(r.value) <= 0) ctx.addIssue({ code: 'custom', message: 'Ingresá una cantidad mayor a cero.' })
  }),
  unit: z.enum(['g', 'kg', 'unidad']),
  productTypeId: z.string().min(1, 'Elegí el tipo de producto.'),
  active: z.boolean(),
})

export type PresentationForm = z.infer<typeof presentationFormSchema>
