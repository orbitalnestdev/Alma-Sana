import type { AppData, CommercialOption, Presentation, ProductType, Settings } from '@/types'

/**
 * Datos comerciales iniciales, tomados de la planilla original.
 * Se cargan una sola vez: en la primera ejecución.
 */
export const SEED_IDS = {
  sueltos: 'pt_sueltos',
  paquetes: 'pt_paquetes',
} as const

export function createSeedData(now = new Date().toISOString(), newId: (prefix: string) => string): AppData {
  const { sueltos, paquetes } = SEED_IDS
  const stamp = { createdAt: now, updatedAt: now }

  const productTypes: ProductType[] = [
    {
      id: sueltos,
      name: 'Sueltos',
      description: 'Productos vendidos por peso. El costo se carga por kilogramo.',
      mode: 'weight',
      baseUnit: 'kg',
      icon: 'leaf',
      active: true,
      ...stamp,
    },
    {
      id: paquetes,
      name: 'Paquetes',
      description: 'Productos vendidos por unidad o paquete cerrado.',
      mode: 'unit',
      baseUnit: 'unidad',
      icon: 'package',
      active: true,
      ...stamp,
    },
  ]

  const opt = (o: Omit<CommercialOption, 'id' | 'createdAt' | 'updatedAt'>): CommercialOption => ({
    id: newId(`op_${o.group}`),
    ...o,
    ...stamp,
  })
  const both = [sueltos, paquetes]

  const options: CommercialOption[] = [
    opt({ group: 'profit', name: 'Ganancia sueltos', percent: '70', productTypeIds: [sueltos], defaultFor: [sueltos], active: true }),
    opt({ group: 'profit', name: 'Ganancia paquetes', percent: '50', productTypeIds: [paquetes], defaultFor: [paquetes], active: true }),
    opt({ group: 'discount', name: 'Sin descuento', percent: '0', productTypeIds: both, defaultFor: [sueltos], active: true }),
    opt({ group: 'discount', name: 'Descuento 20%', percent: '20', productTypeIds: both, defaultFor: [paquetes], active: true }),
    opt({ group: 'tax', name: 'IVA 21%', percent: '21', productTypeIds: both, defaultFor: both, active: true }),
    opt({ group: 'tax', name: 'IVA 10,5%', percent: '10.5', productTypeIds: both, defaultFor: [], active: true }),
    opt({ group: 'tax', name: 'IVA 27%', percent: '27', productTypeIds: both, defaultFor: [], active: true }),
    opt({ group: 'freight', name: 'Flete estándar', percent: '15', productTypeIds: both, defaultFor: both, active: true }),
    opt({ group: 'freight', name: 'Sin flete', percent: '0', productTypeIds: both, defaultFor: [], active: true }),
  ]

  const pres = (name: string, quantity: string, unit: Presentation['unit'], productTypeId: string): Presentation => ({
    id: newId('pr'),
    name,
    quantity,
    unit,
    productTypeId,
    active: true,
    ...stamp,
  })

  const presentations: Presentation[] = [
    pres('100 gramos', '100', 'g', sueltos),
    pres('250 gramos', '250', 'g', sueltos),
    pres('500 gramos', '500', 'g', sueltos),
    pres('1 kilogramo', '1', 'kg', sueltos),
    pres('1 unidad', '1', 'unidad', paquetes),
  ]

  const settings: Settings = {
    businessName: 'Alma Sana Holística',
    logoDataUrl: null,
    currency: 'ARS',
    decimals: 2,
    defaultProductTypeId: sueltos,
    defaultPresentationId: presentations[0]?.id ?? null,
    rounding: { enabled: false, step: '10', mode: 'up' },
  }

  return { productTypes, options, presentations, suppliers: [], products: [], history: [], settings }
}
