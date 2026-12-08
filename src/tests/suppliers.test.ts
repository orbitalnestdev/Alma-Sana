import { describe, expect, it } from 'vitest'
import { SEED_IDS } from '@/domain/settings/seed'
import { createLocalRepositories, MemoryStorage } from '@/repositories/localStorage'
import { BACKUP_APP_ID } from '@/schemas/entities'
import { createServices, ServiceError } from '@/services'
import { formatCuit, isValidCuit, whatsappNumber } from '@/services/supplierService'

async function boot() {
  const services = createServices(createLocalRepositories(new MemoryStorage()))
  await services.load()
  return { services, data: () => services.store.require() }
}

const supplier = (name: string, extra: Partial<Parameters<Awaited<ReturnType<typeof boot>>['services']['suppliers']['save']>[0]> = {}) => ({
  name,
  cuit: '',
  contactName: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
  active: true,
  ...extra,
})

async function productFor(services: Awaited<ReturnType<typeof boot>>['services'], data: Awaited<ReturnType<typeof boot>>['data'], supplierId: string | null, cost = '1000') {
  const profit = data().options.find((o) => o.name === 'Ganancia paquetes')!
  const tax = data().options.find((o) => o.name === 'IVA 21%')!
  const freight = data().options.find((o) => o.name === 'Flete estándar')!
  return services.products.save({
    name: `Té ${Math.random()}`,
    sku: '',
    category: '',
    supplierId,
    productTypeId: SEED_IDS.paquetes,
    cost,
    ivaCondition: 'add',
    taxOptionId: tax.id,
    discountOptionId: null,
    freightOptionId: freight.id,
    profitOptionId: profit.id,
    active: true,
  })
}

describe('CUIT', () => {
  it('valida el dígito verificador y formatea', () => {
    expect(isValidCuit('20-12345678-6')).toBe(true)
    expect(isValidCuit('20123456786')).toBe(true)
    expect(isValidCuit('20-12345678-9')).toBe(false)
    expect(isValidCuit('123')).toBe(false)
    expect(formatCuit('20123456786')).toBe('20-12345678-6')
  })
  it('arma el número de WhatsApp argentino', () => {
    expect(whatsappNumber('011 4567-8901')).toBe('541145678901')
    expect(whatsappNumber('+54 9 11 4567 8901')).toBe('5491145678901')
    expect(whatsappNumber('12')).toBeNull()
  })
})

describe('Proveedores', () => {
  it('crea, impide duplicados por nombre y por CUIT', async () => {
    const { services, data } = await boot()
    await services.suppliers.save(supplier('Herbal Sur', { cuit: '20123456786' }))
    expect(data().suppliers).toHaveLength(1)
    expect(data().suppliers[0]!.cuit).toBe('20-12345678-6')
    await expect(services.suppliers.save(supplier(' herbal sur '))).rejects.toThrow(ServiceError)
    await expect(services.suppliers.save(supplier('Otro', { cuit: '20-12345678-6' }))).rejects.toThrow(/CUIT/)
    await expect(services.suppliers.save(supplier('Otro', { cuit: '20-12345678-9' }))).rejects.toThrow(/no es válido/)
    await expect(services.suppliers.save(supplier('Otro', { email: 'mal' }))).rejects.toThrow(/correo/)
  })

  it('no deja eliminar un proveedor con productos y sí desactivarlo', async () => {
    const { services, data } = await boot()
    const s = await services.suppliers.save(supplier('Herbal Sur'))
    await productFor(services, data, s.id)
    await expect(services.suppliers.remove(s.id)).rejects.toMatchObject({ code: 'IN_USE' })
    await services.suppliers.setActive(s.id, false)
    expect(data().suppliers[0]!.active).toBe(false)
  })

  it('no asigna un proveedor desactivado a un producto nuevo', async () => {
    const { services, data } = await boot()
    const s = await services.suppliers.save(supplier('Herbal Sur', { active: false }))
    await expect(productFor(services, data, s.id)).rejects.toThrow(/desactivado/)
  })

  it('aplica un aumento de lista a los costos y recalcula precios', async () => {
    const { services, data } = await boot()
    const s = await services.suppliers.save(supplier('Herbal Sur'))
    const other = await services.suppliers.save(supplier('Otro'))
    const p = await productFor(services, data, s.id, '1000')
    const q = await productFor(services, data, other.id, '1000')
    const result = await services.suppliers.adjustCosts(s.id, '10', { updatePrices: true })
    expect(result).toEqual({ updated: 1, needsReview: 0 })
    const after = data().products.find((x) => x.id === p.id)!
    expect(after.cost).toBe('1100')
    // 1100 × 1,21 × 1,15 × 1,5 = 2295,975
    expect(after.finalPrice).toBe('2295.975')
    expect(data().products.find((x) => x.id === q.id)!.cost).toBe('1000')
  })

  it('acepta bajas con porcentaje negativo y rechaza valores absurdos', async () => {
    const { services, data } = await boot()
    const s = await services.suppliers.save(supplier('Herbal Sur'))
    const p = await productFor(services, data, s.id, '1000')
    await services.suppliers.adjustCosts(s.id, '-5', { updatePrices: false })
    const after = data().products.find((x) => x.id === p.id)!
    expect(after.cost).toBe('950')
    expect(after.finalPrice).toBe(p.finalPrice)
    await expect(services.suppliers.adjustCosts(s.id, '0', { updatePrices: true })).rejects.toThrow()
    await expect(services.suppliers.adjustCosts(s.id, '-100', { updatePrices: true })).rejects.toThrow()
  })
})

describe('Copia de seguridad versión 1', () => {
  it('convierte los textos de proveedor en proveedores de la lista', async () => {
    const { services, data } = await boot()
    const current = services.backup.exportBackup()
    const base = { ...current.data.products[0], id: 'prd_a', name: 'Manzanilla', sku: '', category: '', productTypeId: SEED_IDS.sueltos, cost: '100', ivaCondition: 'exempt', taxOptionId: null, discountOptionId: null, freightOptionId: null, profitOptionId: null, finalPrice: null, priceUpdatedAt: null, active: true, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }
    const { suppliers: _omit, ...dataV1 } = current.data
    void _omit
    const v1 = {
      app: BACKUP_APP_ID,
      version: 1,
      exportedAt: '2026-01-02T00:00:00.000Z',
      data: {
        ...dataV1,
        products: [
          { ...base, id: 'prd_a', name: 'Manzanilla', supplier: 'Herbal Sur' },
          { ...base, id: 'prd_b', name: 'Tilo', supplier: ' herbal sur' },
          { ...base, id: 'prd_c', name: 'Boldo', supplier: '' },
        ],
      },
    }
    const parsed = services.backup.parseBackup(JSON.stringify(v1))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.summary.suppliers).toBe(1)
    await services.backup.restore(parsed.backup)
    const [s] = data().suppliers
    expect(s!.name).toBe('Herbal Sur')
    expect(data().products.filter((p) => p.supplierId === s!.id)).toHaveLength(2)
    expect(data().products.find((p) => p.id === 'prd_c')!.supplierId).toBeNull()
  })
})
