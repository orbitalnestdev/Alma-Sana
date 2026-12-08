import { parseMoneyInput } from '@/domain/pricing/money'
import { computeProductPrice } from '@/domain/products/pricing'
import type { Repositories } from '@/repositories/types'
import type { ID, IvaCondition, Product } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { ServiceError, type AppStore } from './store'

export interface ProductInput {
  id?: ID
  name: string
  sku: string
  category: string
  supplierId: ID | null
  productTypeId: ID
  cost: string
  ivaCondition: IvaCondition
  taxOptionId: ID | null
  discountOptionId: ID | null
  freightOptionId: ID | null
  profitOptionId: ID | null
  /** Foto. undefined = no cambiar. */
  imageId?: ID | null
  /** Stock inicial (solo al crear; después se cambia con movimientos de stock). Vacío = no controla stock. */
  stock?: string | null
  /** Stock mínimo para el aviso. Vacío = sin aviso. undefined = no cambiar. */
  stockMin?: string | null
  active: boolean
}

export function createProductService(repos: Repositories, store: AppStore) {
  async function refresh() {
    store.patch({ products: await repos.products.list() })
  }

  function find(id: ID): Product {
    const p = store.require().products.find((x) => x.id === id)
    if (!p) throw new ServiceError('El producto ya no existe.', 'NOT_FOUND')
    return p
  }

  /** Guarda el producto y fija su precio de venta con la configuración actual. */
  async function save(input: ProductInput): Promise<Product> {
    const data = store.require()
    const name = input.name.trim()
    if (!name) throw new ServiceError('Ingresá el nombre del producto.')
    const cost = parseMoneyInput(input.cost)
    if (!cost.ok) throw new ServiceError(cost.error)
    const type = data.productTypes.find((t) => t.id === input.productTypeId)
    if (!type) throw new ServiceError('Elegí un tipo de producto válido.')

    const nameClash = data.products.find(
      (p) => p.id !== input.id && p.name.trim().toLocaleLowerCase('es') === name.toLocaleLowerCase('es') && p.productTypeId === type.id,
    )
    if (nameClash) throw new ServiceError(`Ya existe un producto "${nameClash.name}" de tipo ${type.name}.`, 'DUPLICATE')
    const sku = input.sku.trim()
    if (sku) {
      const skuClash = data.products.find((p) => p.id !== input.id && p.sku.trim().toLowerCase() === sku.toLowerCase())
      if (skuClash) throw new ServiceError(`El SKU "${sku}" ya lo usa "${skuClash.name}".`, 'DUPLICATE')
    }

    const existing = input.id ? data.products.find((p) => p.id === input.id) : undefined
    if (input.id && !existing) throw new ServiceError('El producto ya no existe.', 'NOT_FOUND')

    const supplierId = input.supplierId || null
    if (supplierId) {
      const supplier = data.suppliers.find((s) => s.id === supplierId)
      if (!supplier) throw new ServiceError('El proveedor elegido ya no existe.')
      if (!supplier.active && existing?.supplierId !== supplierId) throw new ServiceError(`El proveedor "${supplier.name}" está desactivado.`)
    }

    const quantity = (raw: string | null | undefined, label: string): string | null => {
      if (raw === null || raw === undefined || raw.trim() === '') return null
      const r = parseMoneyInput(raw)
      if (!r.ok) throw new ServiceError(`${label}: ${r.error}`)
      return r.value
    }
    const stock = existing ? existing.stock : quantity(input.stock, 'Stock inicial')
    const stockMin = input.stockMin === undefined ? (existing?.stockMin ?? null) : quantity(input.stockMin, 'Stock mínimo')
    const imageId = input.imageId === undefined ? (existing?.imageId ?? null) : input.imageId

    const now = nowIso()
    const draft: Product = {
      id: existing?.id ?? newId('prd'),
      name,
      sku,
      category: input.category.trim(),
      supplierId,
      productTypeId: type.id,
      cost: cost.value,
      ivaCondition: input.ivaCondition,
      taxOptionId: input.ivaCondition === 'add' ? input.taxOptionId : null,
      discountOptionId: input.discountOptionId,
      freightOptionId: input.freightOptionId,
      profitOptionId: input.profitOptionId,
      finalPrice: null,
      priceUpdatedAt: null,
      imageId,
      stock,
      stockMin,
      active: input.active,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    const status = computeProductPrice(draft, data)
    if (status.kind === 'invalid') throw new ServiceError(status.reason)
    const product: Product = { ...draft, finalPrice: status.breakdown.finalPrice.toFixed(), priceUpdatedAt: now }
    await repos.products.save(product)
    await refresh()
    return product
  }

  async function duplicate(id: ID): Promise<Product> {
    const source = find(id)
    const data = store.require()
    let name = `${source.name} (copia)`
    let i = 2
    while (data.products.some((p) => p.name === name)) name = `${source.name} (copia ${i++})`
    const now = nowIso()
    const copy: Product = { ...source, id: newId('prd'), name, sku: '', createdAt: now, updatedAt: now }
    await repos.products.save(copy)
    await refresh()
    return copy
  }

  /** Cambia solo la foto (no recalcula el precio ni toca otros datos). */
  async function setImage(id: ID, imageId: ID | null) {
    await repos.products.save({ ...find(id), imageId, updatedAt: nowIso() })
    await refresh()
  }

  async function setActive(id: ID, active: boolean) {
    await repos.products.save({ ...find(id), active, updatedAt: nowIso() })
    await refresh()
  }

  async function remove(id: ID) {
    find(id)
    await repos.products.remove(id)
    await refresh()
  }

  /** Actualiza explícitamente el precio de venta guardado con la configuración vigente. */
  async function updatePrice(id: ID): Promise<Product> {
    const product = find(id)
    const status = computeProductPrice(product, store.require())
    if (status.kind === 'invalid') throw new ServiceError(status.reason)
    const now = nowIso()
    const updated = { ...product, finalPrice: status.breakdown.finalPrice.toFixed(), priceUpdatedAt: now, updatedAt: now }
    await repos.products.save(updated)
    await refresh()
    return updated
  }

  /** Actualiza todos los precios desactualizados. Devuelve cuántos se actualizaron y cuántos necesitan revisión. */
  async function updateAllPrices(): Promise<{ updated: number; needsReview: number }> {
    const data = store.require()
    let updated = 0
    let needsReview = 0
    const now = nowIso()
    const changed: Product[] = []
    for (const product of data.products) {
      const status = computeProductPrice(product, data)
      if (status.kind === 'invalid') {
        needsReview++
        continue
      }
      if (!status.outdated) continue
      changed.push({ ...product, finalPrice: status.breakdown.finalPrice.toFixed(), priceUpdatedAt: now, updatedAt: now })
      updated++
    }
    await repos.products.saveMany(changed)
    await refresh()
    return { updated, needsReview }
  }

  /** Vuelve a traer los productos del servidor (después de una venta cambia el stock). */
  return { save, duplicate, setActive, setImage, remove, updatePrice, updateAllPrices, reload: refresh }
}

export type ProductService = ReturnType<typeof createProductService>
