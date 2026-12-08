import { z } from 'zod'

/** Esquemas de validación de entidades: se usan al restaurar copias de seguridad. */

const decimalString = z.string().regex(/^\d+(\.\d+)?$/, 'Número decimal inválido')
const isoDate = z.string().min(1)
const id = z.string().min(1)
const signedDecimal = z.string().regex(/^-?\d+(\.\d+)?$/, 'Número decimal inválido')

export const productTypeSchema = z.object({
  id,
  name: z.string().min(1),
  description: z.string(),
  mode: z.enum(['weight', 'unit']),
  baseUnit: z.enum(['kg', 'unidad']),
  icon: z.enum(['leaf', 'package', 'sprout', 'flask', 'coffee', 'droplet', 'box', 'wheat']),
  active: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

export const commercialOptionSchema = z.object({
  id,
  group: z.enum(['profit', 'discount', 'tax', 'freight']),
  name: z.string().min(1),
  percent: decimalString,
  productTypeIds: z.array(id),
  defaultFor: z.array(id),
  active: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

export const presentationSchema = z.object({
  id,
  name: z.string().min(1),
  quantity: decimalString,
  unit: z.enum(['g', 'kg', 'unidad']),
  productTypeId: id,
  active: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

export const supplierSchema = z.object({
  id,
  name: z.string().min(1),
  cuit: z.string(),
  contactName: z.string(),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  notes: z.string(),
  active: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

export const productSchema = z.object({
  id,
  name: z.string().min(1),
  sku: z.string(),
  category: z.string(),
  supplierId: id.nullable(),
  productTypeId: id,
  cost: decimalString,
  ivaCondition: z.enum(['included', 'add', 'exempt']),
  taxOptionId: id.nullable(),
  discountOptionId: id.nullable(),
  freightOptionId: id.nullable(),
  profitOptionId: id.nullable(),
  finalPrice: decimalString.nullable(),
  priceUpdatedAt: isoDate.nullable(),
  // Campos agregados con el punto de venta: opcionales al leer copias viejas.
  imageId: id.nullable().default(null),
  stock: signedDecimal.nullable().default(null),
  stockMin: decimalString.nullable().default(null),
  active: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})

export const calculationRecordSchema = z.object({
  id,
  createdAt: isoDate,
  productId: id.nullable(),
  productName: z.string(),
  productTypeId: id,
  productTypeName: z.string(),
  mode: z.enum(['weight', 'unit']),
  cost: decimalString,
  discountPercent: decimalString,
  discountName: z.string(),
  ivaCondition: z.enum(['included', 'add', 'exempt']),
  ivaPercent: decimalString,
  ivaName: z.string(),
  freightPercent: decimalString,
  freightName: z.string(),
  profitPercent: decimalString,
  profitName: z.string(),
  optionIds: z.object({
    discount: id.nullable(),
    tax: id.nullable(),
    freight: id.nullable(),
    profit: id.nullable(),
  }),
  intermediate: z.object({
    discountAmount: decimalString,
    costAfterDiscount: decimalString,
    ivaAmount: decimalString,
    costWithIva: decimalString,
    freightAmount: decimalString,
    accumulatedCost: decimalString,
    profitAmount: decimalString,
  }),
  finalPrice: decimalString,
  roundedPrice: decimalString.nullable(),
  quantity: z.number().int().positive().nullable(),
  quantityTotal: decimalString.nullable(),
  presentations: z.array(
    z.object({
      name: z.string(),
      quantity: decimalString,
      unit: z.enum(['g', 'kg', 'unidad']),
      price: decimalString,
      roundedPrice: decimalString.nullable(),
    }),
  ),
})

export const settingsSchema = z.object({
  businessName: z.string(),
  logoDataUrl: z.string().nullable(),
  currency: z.enum(['ARS', 'USD', 'EUR']),
  decimals: z.number().int().min(0).max(4),
  defaultProductTypeId: id.nullable(),
  defaultPresentationId: id.nullable(),
  rounding: z.object({
    enabled: z.boolean(),
    step: decimalString,
    mode: z.enum(['up', 'nearest']),
  }),
  receipt: z
    .object({
      address: z.string().max(120),
      phone: z.string().max(40),
      taxId: z.string().max(30),
      footer: z.string().max(160),
    })
    .optional(),
})

export const appDataSchema = z.object({
  productTypes: z.array(productTypeSchema),
  options: z.array(commercialOptionSchema),
  presentations: z.array(presentationSchema),
  suppliers: z.array(supplierSchema),
  products: z.array(productSchema),
  history: z.array(calculationRecordSchema),
  settings: settingsSchema,
})

export const BACKUP_APP_ID = 'almasana'
/** Nombre con el que se exportaban las copias antes de la marca Alma Sana: se siguen aceptando. */
const LEGACY_APP_ID = 'herbogestion'
export const BACKUP_VERSION = 2

export const backupSchema = z.object({
  app: z.enum([BACKUP_APP_ID, LEGACY_APP_ID]),
  version: z.literal(BACKUP_VERSION),
  exportedAt: isoDate,
  data: appDataSchema,
})

export type Backup = z.infer<typeof backupSchema>

/**
 * Copias de la versión 1: el proveedor era un texto libre dentro de cada producto
 * y no existía la lista de proveedores.
 */
const productV1Schema = productSchema.omit({ supplierId: true }).extend({ supplier: z.string() })
export const backupV1Schema = z.object({
  app: z.enum([BACKUP_APP_ID, LEGACY_APP_ID]),
  version: z.literal(1),
  exportedAt: isoDate,
  data: appDataSchema.omit({ suppliers: true, products: true }).extend({ products: z.array(productV1Schema) }),
})
export type BackupV1 = z.infer<typeof backupV1Schema>
