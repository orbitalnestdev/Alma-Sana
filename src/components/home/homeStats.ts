import { computeProductPrice } from '@/domain/products/pricing'
import { needsRestock } from '@/components/products/stock'
import type { AppData, CalculationRecord, Product, ProductType } from '@/types'

export interface TypeCount {
  id: string
  name: string
  type: ProductType | null
  count: number
}

export interface HomeStats {
  activeProducts: number
  byType: TypeCount[]
  outdated: number
  needsReview: number
  /** Productos activos sin stock o con stock bajo. */
  lowStock: number
  calculations: number
  latestCalculations: CalculationRecord[]
  recentProducts: Product[]
}

function byDateDesc<T>(get: (x: T) => string) {
  return (a: T, b: T) => get(b).localeCompare(get(a))
}

/** Resumen del inicio, calculado solo con los datos guardados (nada estimado). */
export function computeHomeStats(data: AppData): HomeStats {
  const active = data.products.filter((p) => p.active)

  let outdated = 0
  let needsReview = 0
  for (const p of active) {
    const status = computeProductPrice(p, data)
    if (status.kind === 'invalid') needsReview++
    else if (status.outdated) outdated++
  }

  const counts = new Map<string, number>()
  for (const p of active) counts.set(p.productTypeId, (counts.get(p.productTypeId) ?? 0) + 1)

  const byType: TypeCount[] = data.productTypes
    .filter((t) => t.active || (counts.get(t.id) ?? 0) > 0)
    .map((t) => ({ id: t.id, name: t.name, type: t, count: counts.get(t.id) ?? 0 }))
  const orphan = active.filter((p) => !data.productTypes.some((t) => t.id === p.productTypeId)).length
  if (orphan > 0) byType.push({ id: '__none', name: 'Sin tipo', type: null, count: orphan })
  byType.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))

  return {
    activeProducts: active.length,
    byType,
    outdated,
    needsReview,
    lowStock: active.filter(needsRestock).length,
    calculations: data.history.length,
    latestCalculations: [...data.history].sort(byDateDesc((r) => r.createdAt)).slice(0, 5),
    recentProducts: [...active].sort(byDateDesc((p) => p.updatedAt)).slice(0, 5),
  }
}
