/**
 * Entidades del dominio. Los importes y porcentajes se guardan como texto decimal
 * ("22357", "10.5") para no perder precisión al serializar: siempre se operan con Decimal.js.
 */

export type ID = string

/** Cadena decimal normalizada con punto como separador: "2198.69". */
export type DecimalString = string

export type SaleMode = 'weight' | 'unit'

export type ProductTypeIcon =
  | 'leaf'
  | 'package'
  | 'sprout'
  | 'flask'
  | 'coffee'
  | 'droplet'
  | 'box'
  | 'wheat'

export interface ProductType {
  id: ID
  name: string
  description: string
  mode: SaleMode
  /** 'kg' para venta por peso, 'unidad' para venta por unidad. */
  baseUnit: 'kg' | 'unidad'
  icon: ProductTypeIcon
  active: boolean
  createdAt: string
  updatedAt: string
}

/** Grupos de variables comerciales administrables. */
export type OptionGroup = 'profit' | 'discount' | 'tax' | 'freight'

export interface CommercialOption {
  id: ID
  group: OptionGroup
  name: string
  percent: DecimalString
  /** Tipos de producto en los que esta opción se puede usar. */
  productTypeIds: ID[]
  /** Tipos de producto para los que esta opción es la predeterminada (subconjunto de productTypeIds). */
  defaultFor: ID[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export type PresentationUnit = 'g' | 'kg' | 'unidad'

export interface Presentation {
  id: ID
  name: string
  quantity: DecimalString
  unit: PresentationUnit
  productTypeId: ID
  active: boolean
  createdAt: string
  updatedAt: string
}

/**
 * Condición fiscal del costo. "included" y "exempt" usan factor IVA 1,
 * pero son situaciones distintas y se guardan por separado.
 */
export type IvaCondition = 'included' | 'add' | 'exempt'

export interface Supplier {
  id: ID
  name: string
  /** CUIT con o sin guiones, tal como lo cargan. */
  cuit: string
  contactName: string
  phone: string
  email: string
  address: string
  notes: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Product {
  id: ID
  name: string
  sku: string
  category: string
  /** null = sin proveedor asignado. */
  supplierId: ID | null
  productTypeId: ID
  cost: DecimalString
  ivaCondition: IvaCondition
  /** Alícuota a agregar; solo aplica si ivaCondition === 'add'. */
  taxOptionId: ID | null
  /** null = sin descuento. */
  discountOptionId: ID | null
  /** null = sin flete. */
  freightOptionId: ID | null
  profitOptionId: ID | null
  /** Precio de venta guardado. Solo cambia cuando se actualiza explícitamente. */
  finalPrice: DecimalString | null
  priceUpdatedAt: string | null
  /** Foto del producto (id de la imagen en el servidor) o null. */
  imageId: ID | null
  /**
   * Stock actual: kg para tipos por peso, unidades para tipos por unidad. null = no controla stock.
   * Puede quedar negativo (se vendió más de lo cargado). Solo lo cambian ventas y movimientos de stock.
   */
  stock: DecimalString | null
  /** Aviso de stock bajo cuando stock <= stockMin. */
  stockMin: DecimalString | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface CalculationPresentationPrice {
  name: string
  quantity: DecimalString
  unit: PresentationUnit
  price: DecimalString
  roundedPrice: DecimalString | null
}

/** Copia independiente de un cálculo: no referencia configuraciones vivas para sus valores. */
export interface CalculationRecord {
  id: ID
  createdAt: string
  productId: ID | null
  productName: string
  productTypeId: ID
  productTypeName: string
  mode: SaleMode
  cost: DecimalString
  discountPercent: DecimalString
  discountName: string
  ivaCondition: IvaCondition
  ivaPercent: DecimalString
  ivaName: string
  freightPercent: DecimalString
  freightName: string
  profitPercent: DecimalString
  profitName: string
  /** Ids de las opciones usadas, solo para poder duplicar el cálculo. */
  optionIds: {
    discount: ID | null
    tax: ID | null
    freight: ID | null
    profit: ID | null
  }
  intermediate: {
    discountAmount: DecimalString
    costAfterDiscount: DecimalString
    ivaAmount: DecimalString
    costWithIva: DecimalString
    freightAmount: DecimalString
    accumulatedCost: DecimalString
    profitAmount: DecimalString
  }
  finalPrice: DecimalString
  roundedPrice: DecimalString | null
  quantity: number | null
  quantityTotal: DecimalString | null
  presentations: CalculationPresentationPrice[]
}

export type RoundingMode = 'up' | 'nearest'

export interface Settings {
  businessName: string
  logoDataUrl: string | null
  currency: 'ARS' | 'USD' | 'EUR'
  decimals: number
  defaultProductTypeId: ID | null
  defaultPresentationId: ID | null
  rounding: {
    enabled: boolean
    step: DecimalString
    mode: RoundingMode
  }
  /** Datos del local que van en el comprobante interno. Opcional: las configuraciones viejas no lo traen. */
  receipt?: ReceiptInfo
}

export interface ReceiptInfo {
  address: string
  phone: string
  taxId: string
  footer: string
}

export const EMPTY_RECEIPT_INFO: ReceiptInfo = { address: '', phone: '', taxId: '', footer: '' }

export interface AppData {
  productTypes: ProductType[]
  options: CommercialOption[]
  presentations: Presentation[]
  suppliers: Supplier[]
  products: Product[]
  history: CalculationRecord[]
  settings: Settings
}
