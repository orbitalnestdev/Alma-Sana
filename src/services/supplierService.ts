import { Dec, parsePercentInput } from '@/domain/pricing/money'
import { computeProductPrice } from '@/domain/products/pricing'
import type { Repositories } from '@/repositories/types'
import type { ID, Product, Supplier } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { ServiceError, type AppStore } from './store'

export interface SupplierInput {
  id?: ID
  name: string
  cuit: string
  contactName: string
  phone: string
  email: string
  address: string
  notes: string
  active: boolean
}

export interface CostUpdateResult {
  /** Productos cuyo costo cambió. */
  updated: number
  /** De esos, cuántos no pudieron recalcular su precio (opción desactivada, etc.). */
  needsReview: number
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Deja solo los dígitos de un CUIT; vacío si no se cargó. */
export function cuitDigits(cuit: string): string {
  return cuit.replace(/\D/g, '')
}

/** Valida el dígito verificador de un CUIT/CUIL argentino de 11 dígitos. */
export function isValidCuit(cuit: string): boolean {
  const d = cuitDigits(cuit)
  if (d.length !== 11) return false
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = weights.reduce((acc, w, i) => acc + w * Number(d[i]), 0)
  const mod = 11 - (sum % 11)
  const check = mod === 11 ? 0 : mod === 10 ? 9 : mod
  return check === Number(d[10])
}

/** Formato visible 20-12345678-9. */
export function formatCuit(cuit: string): string {
  const d = cuitDigits(cuit)
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : cuit.trim()
}

/** Teléfono para enlace de WhatsApp (solo dígitos, con 54 si falta). Null si no parece un teléfono. */
export function whatsappNumber(phone: string): string | null {
  let d = phone.replace(/\D/g, '')
  if (d.length < 8) return null
  if (d.startsWith('0')) d = d.slice(1)
  if (!d.startsWith('54')) d = `54${d}`
  return d
}

export function createSupplierService(repos: Repositories, store: AppStore) {
  const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')

  async function refresh() {
    store.patch({ suppliers: await repos.suppliers.list() })
  }

  function find(id: ID): Supplier {
    const s = store.require().suppliers.find((x) => x.id === id)
    if (!s) throw new ServiceError('El proveedor ya no existe.', 'NOT_FOUND')
    return s
  }

  function productsOf(id: ID) {
    return store.require().products.filter((p) => p.supplierId === id)
  }

  async function save(input: SupplierInput): Promise<Supplier> {
    const data = store.require()
    const name = input.name.trim()
    if (!name) throw new ServiceError('Ingresá el nombre del proveedor.')
    const clash = data.suppliers.find((s) => s.id !== input.id && sameName(s.name, name))
    if (clash) throw new ServiceError(`Ya existe un proveedor llamado "${clash.name}".`, 'DUPLICATE')

    const cuit = input.cuit.trim()
    if (cuit) {
      if (!isValidCuit(cuit)) throw new ServiceError('El CUIT no es válido. Revisá los 11 números.')
      const cuitClash = data.suppliers.find((s) => s.id !== input.id && cuitDigits(s.cuit) === cuitDigits(cuit))
      if (cuitClash) throw new ServiceError(`El CUIT ya está cargado en "${cuitClash.name}".`, 'DUPLICATE')
    }
    const email = input.email.trim()
    if (email && !EMAIL.test(email)) throw new ServiceError('El correo no tiene un formato válido.')

    const existing = input.id ? data.suppliers.find((s) => s.id === input.id) : undefined
    if (input.id && !existing) throw new ServiceError('El proveedor ya no existe.', 'NOT_FOUND')

    const now = nowIso()
    const supplier: Supplier = {
      id: existing?.id ?? newId('sup'),
      name,
      cuit: cuit ? formatCuit(cuit) : '',
      contactName: input.contactName.trim(),
      phone: input.phone.trim(),
      email,
      address: input.address.trim(),
      notes: input.notes.trim(),
      active: input.active,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await repos.suppliers.save(supplier)
    await refresh()
    return supplier
  }

  async function setActive(id: ID, active: boolean) {
    await repos.suppliers.save({ ...find(id), active, updatedAt: nowIso() })
    await refresh()
  }

  async function remove(id: ID) {
    find(id)
    const used = productsOf(id)
    if (used.length > 0) {
      throw new ServiceError(
        `${used.length} producto(s) tienen este proveedor. Desactivalo en lugar de eliminarlo para conservar el dato.`,
        'IN_USE',
      )
    }
    await repos.suppliers.remove(id)
    await refresh()
  }

  /**
   * Aplica un aumento (o baja, con porcentaje negativo) al costo de todos los productos de un proveedor
   * y vuelve a fijar su precio de venta. Es lo que se usa cuando llega una lista nueva.
   */
  async function adjustCosts(id: ID, percentInput: string, options: { updatePrices: boolean }): Promise<CostUpdateResult> {
    find(id)
    // Acepta "10", "+10", "-5" y el signo menos tipográfico "−".
    const raw = percentInput.trim().replace(/^[−–]/, '-')
    const negative = raw.startsWith('-')
    const parsed = parsePercentInput(negative || raw.startsWith('+') ? raw.slice(1) : raw)
    if (!parsed.ok) throw new ServiceError(parsed.error)
    const percent = new Dec(parsed.value).times(negative ? -1 : 1)
    if (percent.isZero()) throw new ServiceError('Ingresá un porcentaje distinto de cero.')
    if (percent.lessThanOrEqualTo(-100)) throw new ServiceError('La baja no puede ser del 100% o más.')
    if (percent.greaterThan(1000)) throw new ServiceError('El aumento no puede superar el 1000%.')

    const factor = percent.dividedBy(100).plus(1)
    const data = store.require()
    const products = productsOf(id)
    if (products.length === 0) throw new ServiceError('Este proveedor no tiene productos asignados.')
    const now = nowIso()
    let needsReview = 0
    const changed: Product[] = []
    for (const product of products) {
      const cost = new Dec(product.cost).times(factor).toDecimalPlaces(2, Dec.ROUND_HALF_UP).toFixed()
      let next = { ...product, cost, updatedAt: now }
      if (options.updatePrices) {
        const status = computeProductPrice(next, data)
        if (status.kind === 'ok') next = { ...next, finalPrice: status.breakdown.finalPrice.toFixed(), priceUpdatedAt: now }
        else needsReview++
      }
      changed.push(next)
    }
    // Todo junto: si se corta a mitad de camino no queda un aumento aplicado a medias (y reintentar no lo duplica).
    await repos.products.saveMany(changed)
    store.patch({ products: await repos.products.list() })
    return { updated: products.length, needsReview }
  }

  return { save, setActive, remove, adjustCosts, productsOf }
}

export type SupplierService = ReturnType<typeof createSupplierService>
